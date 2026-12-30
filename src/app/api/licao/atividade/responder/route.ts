import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { responderSchema, mensagemDeErro } from "@/lib/schemas";
import { permitir } from "@/lib/security";
import { gerarTexto } from "@/lib/ai/providers";
import { promptAvaliarDigitada } from "@/lib/ai/prompts";
import { parseVeredito } from "@/lib/ai/parse";
import {
  construirPerfilParticipante,
  obterContextoAula,
} from "@/lib/ai/personalizacao";
import {
  respostaDigitadaCorreta,
  respostaSelecaoCorreta,
  respostaOrdenacaoCorreta,
  respostaAssociacaoCorreta,
} from "@/lib/avaliacao";
import { formatarExercicio } from "@/lib/formatar";

// Responde UM exercício de uma atividade. Avaliação determinística no
// servidor (o gabarito nunca sai antes); respostas digitadas sem casamento
// exato podem ir à IA (veredito estrito) — fallback nunca mente o resultado.
export async function POST(req: Request) {
  try {
    if (!(await permitir(req, "licao/atividade/responder", 90))) {
      return NextResponse.json(
        { erro: "Muitas respostas em seguida. Aguarde um pouco." },
        { status: 429 },
      );
    }
    const analise = responderSchema.safeParse(await req.json());
    if (!analise.success) {
      return NextResponse.json(
        { erro: mensagemDeErro(analise) },
        { status: 400 },
      );
    }
    const { exerciseId, resposta } = analise.data;

    const ex = await db.exercise.findUnique({
      where: { id: exerciseId },
      include: { session: { include: { participant: true } } },
    });
    if (!ex)
      return NextResponse.json(
        { erro: "Exercício não encontrado." },
        { status: 404 },
      );
    if (ex.session.status !== "EM_ANDAMENTO") {
      return NextResponse.json(
        { erro: "Esta atividade já foi encerrada." },
        { status: 409 },
      );
    }
    if (ex.respondidoEm) {
      return NextResponse.json(
        { erro: "Esta questão já foi respondida." },
        { status: 409 },
      );
    }

    // Uma resposta incompleta não consome a tentativa.
    const invalida = NextResponse.json(
      { erro: "Complete os itens da questão antes de confirmar." },
      { status: 400 },
    );
    if (ex.tipo === "ordenar") {
      const palavras: string[] = JSON.parse(ex.alternativas ?? "[]");
      if (
        !Array.isArray(resposta) ||
        !resposta.every((p) => typeof p === "string") ||
        JSON.stringify([...resposta].sort()) !== JSON.stringify(palavras.sort())
      )
        return invalida;
    } else if (ex.tipo === "associar") {
      const pares: [string, string][] = JSON.parse(ex.pares ?? "[]");
      if (
        !Array.isArray(resposta) ||
        !resposta.every((p) => typeof p === "object") ||
        resposta.length !== pares.length
      )
        return invalida;
      const links = resposta as { esq: string; dir: string }[];
      if (
        new Set(links.map((p) => p.esq)).size !== pares.length ||
        new Set(links.map((p) => p.dir)).size !== pares.length ||
        !pares.every(
          ([a, b]) =>
            links.some((p) => p.esq === a) && links.some((p) => p.dir === b),
        )
      )
        return invalida;
    } else if (
      typeof resposta !== "string" ||
      (ex.tipo === "multipla" &&
        !JSON.parse(ex.alternativas ?? "[]").includes(resposta))
    )
      return invalida;

    let correta: boolean;
    let nota: number;
    let explicacao: string = ex.explicacao || "";

    const tolerancias: string[] = ex.tolerancias
      ? JSON.parse(ex.tolerancias)
      : [];

    if (ex.tipo === "multipla") {
      correta = respostaSelecaoCorreta(resposta as string, ex.gabarito);
      nota = correta ? 10 : 0;
    } else if (ex.tipo === "ordenar") {
      correta = respostaOrdenacaoCorreta(resposta as string[], ex.gabarito);
      nota = correta ? 10 : 0;
    } else if (ex.tipo === "associar") {
      // gabarito normalizado: [{esq,dir}]; defende-se do formato legado [[esq,dir]]
      const gabaritoPares = (JSON.parse(ex.gabarito) as unknown[]).map((p) =>
        Array.isArray(p)
          ? { esq: String(p[0]), dir: String(p[1]) }
          : (p as { esq: string; dir: string }),
      );
      correta = respostaAssociacaoCorreta(
        resposta as { esq: string; dir: string }[],
        gabaritoPares,
      );
      nota = correta ? 10 : 0;
    } else {
      // digitada: 1) casamento exato/tolerâncias (determinístico)
      correta = respostaDigitadaCorreta(
        resposta as string,
        ex.gabarito,
        tolerancias,
      );
      nota = correta ? 10 : 0;
      // 2) sem casamento exato → veredito da IA (variações linguisticamente corretas)
      if (!correta) {
        const perfil = await construirPerfilParticipante(
          ex.session.participantId,
        );
        const ctx = await obterContextoAula(
          ex.session.participant.language,
          ex.session.lessonNumber,
          ex.session.mode,
          perfil,
          ex.session.participant.selfLevel,
        );
        if (ctx) {
          const { texto } = await gerarTexto(
            promptAvaliarDigitada(ctx, {
              enunciado: ex.enunciado,
              gabarito: ex.gabarito,
              tolerancias,
              resposta: resposta as string,
            }),
            { temperatura: 0.2 },
          );
          const veredito = parseVeredito(texto);
          if (veredito.correta !== null) {
            correta = veredito.correta;
            nota = correta ? 10 : 0;
            if (veredito.explicacao) explicacao = veredito.explicacao;
          }
          // IA indisponível/formato inválido → mantém INCORRETO (nunca "empata" o gabarito)
        }
      }
    }

    // Trava a sessão antes de alterar a questão. O placar acompanha a mesma transação.
    const resultado = await db.$transaction(async (tx) => {
      const aberta = await tx.lessonSession.updateMany({
        where: { id: ex.sessionId, status: "EM_ANDAMENTO" },
        data: { interactionCount: { increment: 0 } },
      });
      if (!aberta.count) return null;
      const gravacao = await tx.exercise.updateMany({
        where: { id: exerciseId, respondidoEm: null },
        data: {
          respostaAluno: JSON.stringify(resposta),
          correta,
          nota,
          explicacao: explicacao || ex.explicacao,
          respondidoEm: new Date(),
        },
      });
      if (!gravacao.count) return null;
      const atualizado = await tx.exercise.findUniqueOrThrow({
        where: { id: exerciseId },
      });
      const totalLote = await tx.exercise.count({
        where: { sessionId: ex.sessionId },
      });
      const sessao = await tx.lessonSession.update({
        where: { id: ex.sessionId },
        data: {
          interactionCount: { increment: 1 },
          exercisesTotal: { increment: 1 },
          exercisesCorrect: { increment: correta ? 1 : 0 },
        },
      });
      return {
        atualizado,
        totalLote,
        respondidas: sessao.exercisesTotal,
        acertos: sessao.exercisesCorrect,
      };
    });
    if (!resultado)
      return NextResponse.json(
        { erro: "Questão já respondida ou atividade encerrada." },
        { status: 409 },
      );
    const { atualizado, totalLote, respondidas, acertos } = resultado;

    return NextResponse.json({
      exercicio: formatarExercicio(atualizado),
      correta,
      nota,
      gabarito: ex.tipo === "associar" ? JSON.parse(ex.gabarito) : ex.gabarito,
      explicacao: explicacao || ex.explicacao,
      progresso: { respondidas, total: totalLote, acertos },
      concluida: respondidas >= totalLote,
    });
  } catch {
    console.error("[licao/atividade/responder] Falha na operação");
    return NextResponse.json(
      { erro: "Erro ao registrar a resposta." },
      { status: 500 },
    );
  }
}
