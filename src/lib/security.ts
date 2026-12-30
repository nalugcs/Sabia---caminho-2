// Segurança da aplicação de pesquisa — Fase A (docs/security/SECURITY.md § 2).
// PIN timing-safe e controle de tentativas no PostgreSQL.

import { isIP } from "node:net";
import { db } from "./db";
import { createHash, timingSafeEqual } from "crypto";

// ---------- PIN timing-safe ----------

/**
 * Compara o PIN informado com o esperado em tempo constante (sha256 + timingSafeEqual).
 * Hash intermediário garante buffers do mesmo tamanho (32 bytes) em qualquer entrada.
 */
export function pinCorreto(informado: string, esperado: string): boolean {
  if (!esperado || !informado) return false;
  if (informado.length > 128 || esperado.length > 128) return false;
  const a = createHash("sha256").update(informado, "utf8").digest();
  const b = createHash("sha256").update(esperado, "utf8").digest();
  return timingSafeEqual(a, b);
}

// Só habilitar em proxies que sobrescrevem o cabeçalho recebido do cliente.
export function ipDe(
  req: Request,
  confiar = process.env.VERCEL === "1" || process.env.SABIA_PROXY_CONFIAVEL === "1",
): string {
  if (!confiar) return "local";
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "";
  if (isIP(ip) === 4) return ip;
  if (isIP(ip) === 6 && !ip.includes("%")) return new URL(`http://[${ip}]`).hostname;
  return "local";
}

// Escopo fixado pela rota, independente da grafia da URL. O painel e a
// exportação compartilham a mesma janela de tentativas de PIN.
export async function permitir(req: Request, escopo: string, max: number): Promise<boolean> {
  const chave = createHash("sha256").update(escopo + ":" + ipDe(req)).digest("hex");
  // Um comando por tentativa. O PostgreSQL arbitra a concorrência e fornece
  // o relógio. Expiradas deixam de valer mesmo sem novas requisições.
  const [janela] = await db.$queryRaw<{ attempts: number }[]>`
    WITH janela AS (
      INSERT INTO "AttemptWindow" AS atual ("key", "attempts", "expiresAt")
      VALUES (${chave}, 1, statement_timestamp() + interval '1 minute')
      ON CONFLICT ("key") DO UPDATE SET
        "attempts" = CASE WHEN atual."expiresAt" <= statement_timestamp()
                          THEN 1 ELSE atual."attempts" + 1 END,
        "expiresAt" = CASE WHEN atual."expiresAt" <= statement_timestamp()
                           THEN EXCLUDED."expiresAt" ELSE atual."expiresAt" END
      WHERE atual."attempts" < ${max} OR atual."expiresAt" <= statement_timestamp()
      RETURNING "attempts"
    ), limpeza AS (
      DELETE FROM "AttemptWindow" WHERE "key" IN (
        SELECT "key" FROM "AttemptWindow"
        WHERE EXISTS (SELECT 1 FROM janela)
          AND "expiresAt" <= statement_timestamp() AND "key" <> ${chave}
        ORDER BY "expiresAt" LIMIT 32 FOR UPDATE SKIP LOCKED
      )
    )
    SELECT "attempts" FROM janela
  `;
  return !!janela;
}
