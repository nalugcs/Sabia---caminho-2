import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { TRILHA_LICOES, QUESTOES_POR_MODO } from "@/lib/pesquisa";
import { iniciarLicaoSchema, mensagemDeErro } from "@/lib/schemas";
import { permitir, ipDe } from "@/lib/security";
import { gerarTexto } from "@/lib/ai/providers";
import { promptAberturaConversa } from "@/lib/ai/prompts";
import { extrairNotaOculta } from "@/lib/ai/parse";
import { gerarLoteExercicios } from "@/lib/ai/exercicios";
import {
  construirPerfilParticipante,
  obterContextoAula,
} from "@/lib/ai/personalizacao";
import { formatarMensagem, formatarExercicio } from "@/lib/formatar";

// Inicia (ou retoma) uma atividade de uma lição.
// Modos de exercício (completar/jogo): gera o lote de questões com gabarito no servidor.
// Conversa: abertura natural da professora-IA. Revisão de lições concluídas permitida.
export async function POST(req: Request) {
  try {
    if (!permitir(`${new URL(req.url).pathname}:${ipDe(req)}`, 60)) {
      return NextResponse.json(
        { erro: "Muitas aberturas em seguida. Aguarde um minuto." },
        { status: 429 },
      );
    }
    const analise = iniciarLicaoSchema.safeParse(await req.json());
    if (!analise.success) {
      return NextResponse.json(
        { erro: mensagemDeErro(analise) },
        { status: 400 },
      );
    }
    const { code, lessonNumber, mode } = analise.data;

    const p = await db.participant.findUnique({ where: { code } });
    if (!p)
      return NextResponse.json(
        { erro: "Participante não encontrado." },
        { status: 404 },
      );

    const progresso = p.lessonProgress; // lições concluídas (avançadas)

    const busca = {
      where: { participantId: p.id, lessonNumber, status: "EM_ANDAMENTO" },
      orderBy: [
        { interactionCount: "desc" as const },
        { startedAt: "desc" as const },
        { id: "asc" as const },
      ],
      include: {
        messages: { orderBy: { createdAt: "asc" as const } },
        exercises: { orderBy: { ordem: "asc" as const } },
      },
    };
    const emAndamento = await db.lessonSession.findFirst(busca);
    if (!emAndamento && lessonNumber > progresso + 1) {
      return NextResponse.json(
        { erro: "Esta lição ainda está bloqueada — siga a trilha na ordem." },
        { status: 400 },
      );
    }
    if (lessonNumber > TRILHA_LICOES) {
      return NextResponse.json({ erro: "Lição inválida." }, { status: 400 });
    }

    const lesson = await db.lesson.findUnique({
      where: {
        language_number: { language: p.language, number: lessonNumber },
      },
    });
    if (!lesson)
      return NextResponse.json(
        { erro: "Lição não encontrada no catálogo." },
        { status: 404 },
      );

    const licaoFmt = {
      numero: lessonNumber,
      nivel: lesson.level,
      tema: lesson.theme,
      objetivo: lesson.objective,
      conteudo: JSON.parse(lesson.content) as string[],
    };

    function resposta(s: NonNullable<typeof emAndamento>, retomada: boolean) {
      return NextResponse.json({
        retomada,
        revisao: s.isReview,
        sessionId: s.id,
        modo: s.mode,
        licao: licaoFmt,
        mensagens: s.messages.map(formatarMensagem),
        exercicios: s.exercises.map(formatarExercicio),
        provedor: s.provider,
      });
    }
    if (emAndamento) return resposta(emAndamento, true);

    // Gerar fora da transação para não bloquear o aluno durante chamadas externas.
    const perfil = await construirPerfilParticipante(p.id);
    const ctx = await obterContextoAula(
      p.language,
      lessonNumber,
      mode,
      perfil,
      p.selfLevel,
    );
    if (!ctx)
      return NextResponse.json(
        { erro: "Lição não encontrada no catálogo." },
        { status: 404 },
      );
    const abertura =
      mode === "conversa"
        ? await gerarTexto(promptAberturaConversa(ctx))
        : null;
    const lote = abertura
      ? null
      : await gerarLoteExercicios(ctx, QUESTOES_POR_MODO[mode] ?? 8, mode);
    const mensagem = abertura ? extrairNotaOculta(abertura.texto) : null;
    const resultado = await db.$transaction(async (tx) => {
      // Todas as instâncias da API disputam a mesma linha, apenas para este aluno.
      // Incremento zero obtém a trava da linha no esquema configurado pelo Prisma.
      const atual = await tx.participant.update({
        where: { id: p.id },
        data: { lessonProgress: { increment: 0 } },
        select: { lessonProgress: true },
      });
      const existente = await tx.lessonSession.findFirst(busca);
      if (existente) return { sessao: existente, retomada: true };
      const sessao = await tx.lessonSession.create({
        data: {
          participantId: p.id,
          lessonNumber,
          mode,
          isReview: lessonNumber <= atual.lessonProgress,
          provider: abertura?.provedor ?? lote?.provedor,
          messages:
            abertura && mensagem
              ? {
                  create: {
                    role: "PROFESSORA",
                    content: mensagem.exibicao,
                    nota: null, // A abertura não avalia uma resposta do aluno.
                    provider: abertura.provedor,
                    latencyMs: abertura.latencyMs,
                  },
                }
              : undefined,
          exercises: lote
            ? {
                createMany: {
                  data: lote.exercicios.map((ex, i) => ({
                    ordem: i + 1,
                    tipo: ex.tipo,
                    dificuldade: ex.dificuldade,
                    enunciado: ex.enunciado,
                    alternativas:
                      ex.alternativas || ex.palavras
                        ? JSON.stringify(ex.alternativas ?? ex.palavras)
                        : null,
                    pares: ex.pares ? JSON.stringify(ex.pares) : null,
                    gabarito: ex.gabarito,
                    tolerancias: ex.tolerancias?.length
                      ? JSON.stringify(ex.tolerancias)
                      : null,
                    dica: ex.dica,
                    explicacao: ex.explicacao,
                  })),
                },
              }
            : undefined,
        },
        include: busca.include,
      });
      return { sessao, retomada: false };
    });
    return resposta(resultado.sessao, resultado.retomada);
  } catch (e) {
    console.error("[licao/iniciar]", e);
    return NextResponse.json(
      { erro: "Erro ao iniciar a lição." },
      { status: 500 },
    );
  }
}
