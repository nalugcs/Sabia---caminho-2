import { simularLimiteQA } from "@/lib/db";
import { praticaGuiada } from "./guiado";
// Camada de provedores de IA: Gemini → Groq → resposta local.

import { Semaphoro, PrazoExcedido, comTimeout } from "./semaphore";
import { db } from "@/lib/db";

export type ProvedorId = "google" | "groq" | "local";

export interface RespostaIA {
  texto: string;
  provedor: ProvedorId;
  latencyMs: number;
}

const semaforo = new Semaphoro(2);
class FalhaHTTP extends Error {
  constructor(readonly status: number) {
    super("HTTP " + status);
  }
}
class ConteudoInvalido extends Error {}

async function registrarIncidente(
  type: string,
  provider: string,
  detail: string,
) {
  try {
    await db.incidentLog.create({
      data: { type, provider, detail: detail.slice(0, 500) },
    });
  } catch {
    // log de incidente nunca derruba o fluxo do aluno
  }
}

// ---------- Provedor 1: Google Gemini (via REST, se GOOGLE_API_KEY existir) ----------
async function chamarGoogle(
  prompt: string,
  temperatura: number,
  signal: AbortSignal,
): Promise<string> {
  const key = process.env.GOOGLE_API_KEY;
  if (!key) throw new Error("GOOGLE_API_KEY ausente");
  const model = process.env.GOOGLE_MODEL || "gemini-2.5-flash";
  const resp = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: "POST",
      signal,
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: temperatura, maxOutputTokens: 1400 },
      }),
    },
  );
  if (!resp.ok) {
    void resp.body?.cancel().catch(() => {});
    throw new FalhaHTTP(resp.status);
  }
  const json = await resp.json();
  const candidato = json?.candidates?.[0];
  if (candidato?.finishReason && candidato.finishReason !== "STOP")
    throw new ConteudoInvalido();
  const partes = candidato?.content?.parts;
  const texto = Array.isArray(partes)
    ? partes
        .filter((p) => !p?.thought && typeof p?.text === "string")
        .map((p) => p.text)
        .join("")
    : "";
  if (!texto.trim()) throw new ConteudoInvalido();
  return texto;
}

// ---------- Provedor 2: Groq via API REST ----------
async function chamarGroq(
  prompt: string,
  temperatura: number,
  signal: AbortSignal,
): Promise<string> {
  const key = process.env.GROQ_API_KEY;
  if (!key) throw new Error("GROQ_API_KEY ausente");
  const resp = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    signal,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${key}`,
    },
    body: JSON.stringify({
      model: process.env.GROQ_MODEL || "openai/gpt-oss-120b",
      messages: [{ role: "user", content: prompt }],
      temperature: temperatura,
      max_completion_tokens: 1400,
    }),
  });
  if (!resp.ok) {
    void resp.body?.cancel().catch(() => {});
    throw new FalhaHTTP(resp.status);
  }
  const json = await resp.json();
  const escolha = json?.choices?.[0];
  if (escolha?.finish_reason && escolha.finish_reason !== "stop")
    throw new ConteudoInvalido();
  const texto = escolha?.message?.content;
  if (typeof texto !== "string" || !texto.trim()) throw new ConteudoInvalido();
  return texto;
}

// ---------- Provedor 3: fallback local determinístico ----------
export const fallbackLocal = praticaGuiada;

// ---------- Orquestração com degradação controlada ----------
export interface OpcoesGeracao {
  temperatura?: number;
  prazoProvedorMs?: number;
  esperaFilaMs?: number;
}

async function solicitar(
  fn: (signal: AbortSignal) => Promise<string>,
  prazo: number,
) {
  return comTimeout(async (signal) => {
    for (let tentativa = 0; ; tentativa++) {
      signal.throwIfAborted();
      try {
        const texto = await fn(signal);
        if (!texto.replace(/\[NOTA\s*:[^\]]*\]/gi, "").trim())
          throw new ConteudoInvalido();
        return texto;
      } catch (erro) {
        // Apenas indisponibilidade explícita e temporária justifica reenvio.
        if (
          tentativa >= 2 ||
          !(erro instanceof FalhaHTTP) ||
          ![500, 502, 503, 504].includes(erro.status)
        )
          throw erro;
        await new Promise<void>((resolve) =>
          setTimeout(resolve, tentativa === 0 ? 250 : 750),
        );
      }
    }
  }, prazo);
}

export async function gerarTexto(
  prompt: string,
  opts: OpcoesGeracao = {},
): Promise<RespostaIA> {
  const inicio = Date.now();
  const local = (): RespostaIA => ({
    texto: fallbackLocal(prompt),
    provedor: "local",
    latencyMs: Date.now() - inicio,
  });
  if (!process.env.GOOGLE_API_KEY && !process.env.GROQ_API_KEY) return local();
  const liberar = await semaforo.acquire(opts.esperaFilaMs ?? 1500);
  if (!liberar) {
    await registrarIncidente("TIMEOUT", "local", "Fila de provedores ocupada");
    return local();
  }
  try {
    for (const provedor of ["google", "groq"] as const) {
      const google = provedor === "google";
      if (!(google ? process.env.GOOGLE_API_KEY : process.env.GROQ_API_KEY))
        continue;
      const chamar = google ? chamarGoogle : chamarGroq;
      try {
        if (google && simularLimiteQA()) throw new FalhaHTTP(429);
        const texto = await solicitar(
          (signal) => chamar(prompt, opts.temperatura ?? 0.7, signal),
          opts.prazoProvedorMs ?? 12000,
        );
        return { texto, provedor, latencyMs: Date.now() - inicio };
      } catch (e) {
        const expirou = e instanceof PrazoExcedido;
        const detalhe = expirou
          ? "Prazo excedido"
          : e instanceof FalhaHTTP
            ? "HTTP " + e.status
            : e instanceof ConteudoInvalido || e instanceof SyntaxError
              ? "Resposta inválida ou incompleta"
              : "Falha na comunicação";
        await registrarIncidente(
          expirou ? "TIMEOUT" : "PROVIDER_FALLBACK",
          provedor,
          detalhe,
        );
      }
    }
    return local();
  } finally {
    liberar();
  }
}
