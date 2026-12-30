import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { TRILHA_LICOES } from "@/lib/pesquisa";
import { questionarioFinalSchema, mensagemDeErro } from "@/lib/schemas";

// Questionário completo de percepção (20 itens Likert + avaliação global + abertas),
// aplicado ao encerrar a trilha de 10 lições.
export async function POST(req: Request) {
  try {
    const analise = questionarioFinalSchema.safeParse(await req.json());
    if (!analise.success) {
      return NextResponse.json({ erro: mensagemDeErro(analise) }, { status: 400 });
    }
    const { code, qa1, qa2, qa3, ...camposQuestionario } = analise.data;

    const p = await db.participant.findUnique({ where: { code } });
    if (!p) return NextResponse.json({ erro: "Participante não encontrado." }, { status: 404 });

    // Repetições da mesma lição não contam como novos avanços.
    if (p.lessonProgress < TRILHA_LICOES) {
      return NextResponse.json(
        { erro: "Conclua as 10 lições da trilha antes do questionário final." },
        { status: 400 }
      );
    }

    const respostas = { ...camposQuestionario, qa1: qa1 || null, qa2: qa2 || null, qa3: qa3 || null };
    const aceito = await db.$transaction(async (tx) => {
      // Só o envio que inserir o registro pode concluir a participação.
      const dados = { participantId: p.id, ...respostas };
      const { count } = await tx.finalQuestionnaire.createMany({
        data: dados,
        skipDuplicates: true,
      });
      if (!count) {
        const repeticao = await tx.finalQuestionnaire.findUnique({
          where: dados,
          select: { id: true },
        });
        return Boolean(repeticao);
      }
      const agora = new Date();
      await tx.participant.update({
        where: { id: p.id },
        data: { status: "FINALIZADO", finishedAt: p.finishedAt ?? agora, lastActiveAt: agora },
      });
      return true;
    });
    if (!aceito) {
      return NextResponse.json(
        { erro: "O questionário final já tem respostas diferentes. Mantivemos o primeiro envio. Para corrigir, fale com a pesquisadora." },
        { status: 409 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch {
    console.error("[questionario/final] Falha na operação");
    return NextResponse.json({ erro: "Erro ao registrar o questionário." }, { status: 500 });
  }
}
