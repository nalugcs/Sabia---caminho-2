import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { sessionIdSchema, mensagemDeErro } from "@/lib/schemas";
import { gerarTexto } from "@/lib/ai/providers";
import { promptDicaConversa } from "@/lib/ai/prompts";
import { extrairNotaOculta } from "@/lib/ai/parse";
import { construirPerfilParticipante, obterContextoAula } from "@/lib/ai/personalizacao";
import { formatarMensagem } from "@/lib/formatar";

// Dica pedagógica: ajuda sem entregar a resposta (métrica "dicas usadas").
// Conversa: dica da IA no chat. Exercícios: a dica da própria questão (sem IA).
export async function POST(req: Request) {
  try {
    const analise = sessionIdSchema.safeParse(await req.json());
    if (!analise.success) {
      return NextResponse.json({ erro: mensagemDeErro(analise) }, { status: 400 });
    }
    const sessionId = analise.data.sessionId;

    const session = await db.lessonSession.findUnique({
      where: { id: sessionId },
      include: { participant: true },
    });
    if (!session) return NextResponse.json({ erro: "Sessão não encontrada." }, { status: 404 });
    if (session.status !== "EM_ANDAMENTO") {
      return NextResponse.json({ erro: "Esta atividade já foi encerrada." }, { status: 409 });
    }

    // Modo exercício: dica determinística da questão atual (a primeira não respondida)
    if (session.mode !== "conversa" && session.mode !== "escrita") {
      const pendente = await db.exercise.findFirst({
        where: { sessionId, respondidoEm: null },
        orderBy: { ordem: "asc" },
      });
      if (!pendente) return NextResponse.json({ erro: "Não há questões pendentes." }, { status: 400 });
      await db.lessonSession.update({
        where: { id: sessionId },
        data: { hintsUsed: { increment: 1 } },
      });
      return NextResponse.json({ dica: pendente.dica || "Releia o enunciado e o vocabulário da lição." });
    }

    // Conversa: dica da IA
    const perfil = await construirPerfilParticipante(session.participantId);
    const ctx = await obterContextoAula(
      session.participant.language,
      session.lessonNumber,
      session.mode,
      perfil,
      session.participant.selfLevel
    );
    if (!ctx) return NextResponse.json({ erro: "Lição não encontrada." }, { status: 404 });

    const recentes = await db.chatMessage.findMany({
      where: { sessionId },
      orderBy: { createdAt: "desc" },
      select: { role: true, content: true },
      take: 6,
    });
    const { texto, provedor, latencyMs } = await gerarTexto(promptDicaConversa(ctx, recentes.reverse()));
    const { exibicao } = extrairNotaOculta(texto);

    const msg = await db.$transaction(async tx => {
      const ativa = await tx.lessonSession.updateMany({
        where: { id: sessionId, status: "EM_ANDAMENTO", interactionCount: session.interactionCount },
        data: { hintsUsed: { increment: 1 } },
      });
      if (!ativa.count) return null;
      return tx.chatMessage.create({
        data: { sessionId, role: "PROFESSORA", content: exibicao, nota: null, provider: provedor, latencyMs },
      });
    });
    if (!msg) return NextResponse.json({erro:"A atividade mudou. Retome a lição antes de pedir outra dica."},{status:409});
    return NextResponse.json({ mensagem: formatarMensagem(msg), provedor });
  } catch {
    console.error("[licao/dica] Falha na operação");
    return NextResponse.json({ erro: "Erro ao pedir dica." }, { status: 500 });
  }
}
