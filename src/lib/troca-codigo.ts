import { createHash, randomBytes } from "node:crypto";
import type { PrismaClient } from "@prisma/client";
import { gerarCodigoParticipante } from "./pesquisa";

function digest(code: string) {
  return createHash("sha256").update(code).digest("hex");
}

function legado(code: string) {
  return /^SAB-[A-Z0-9]{1,11}$/.test(code);
}

// Operação interna sem rota HTTP. Exige identificação prévia pelo responsável.
// Entregar o valor retornado no canal privado aprovado, sem registrar o código.
export async function prepararTroca(db: PrismaClient, participantId: string) {
  const novo = gerarCodigoParticipante();
  return db.$transaction(async tx => {
    const p = await tx.participant.findUnique({ where: { id: participantId } });
    if (!p || p.status !== "ATIVO" || !legado(p.code)) throw Error("Troca indisponível");
    if (await tx.participant.findUnique({ where: { code: novo } })) throw Error("Repita a emissão");
    const agora = Date.now();
    await tx.accessInvitation.deleteMany({ where: { expiresAt: { lte: new Date(agora) } } });
    // A PK impede que uma emissão simultânea substitua um convite em trânsito.
    await tx.accessInvitation.create({ data: {
      participantId, digest: digest(novo), receipt: randomBytes(24).toString("hex"),
      expiresAt: new Date(agora + 24 * 60 * 60 * 1000),
    } });
    return novo;
  }, { isolationLevel: "Serializable" });
}

export async function conferirTroca(db: PrismaClient, code: string) {
  const convite = await db.accessInvitation.findUnique({
    where: { digest: digest(code) },
    include: { participant: { select: { code: true, status: true, language: true, lessonProgress: true } } },
  });
  if (!convite || convite.expiresAt.getTime() <= Date.now()) return null;
  const p = convite.participant;
  if (p.status !== "ATIVO" || !legado(p.code)) return null;
  return { idioma: p.language, concluidas: p.lessonProgress, comprovante: convite.receipt };
}

export async function confirmarTroca(db: PrismaClient, code: string, comprovante: string) {
  // A confirmação só é possível com o comprovante da consulta anterior. A
  // mesma transação consome o convite e substitui o código sem recriar a conta.
  await db.$transaction(async tx => {
    const convite = await tx.accessInvitation.findUnique({
      where: { digest: digest(code) },
      select: { participant: { select: { id: true, code: true } } },
    });
    if (!convite || !legado(convite.participant.code)) return;
    const { count } = await tx.accessInvitation.deleteMany({
      where: { digest: digest(code), receipt: comprovante, expiresAt: { gt: new Date() } },
    });
    if (count === 0) return;
    await tx.participant.update({
      where: { id: convite.participant.id, code: convite.participant.code, status: "ATIVO" },
      data: { code },
    });
  });
}
