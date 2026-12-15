import { afterEach, expect, mock, test } from "bun:test";

const logs: string[] = [];
mock.module("@/lib/db", () => ({
  db: {
    incidentLog: {
      create: async (obj: unknown) => {
        logs.push(JSON.stringify(obj));
        return {};
      },
    },
  },
}));
const { gerarTexto } = await import("../src/lib/ai/providers");
const originalFetch = globalThis.fetch;

afterEach(() => {
  logs.length = 0;
  globalThis.fetch = originalFetch;
  delete process.env.GOOGLE_API_KEY;
  delete process.env.GROQ_API_KEY;
});

test("Gemini is the primary provider", async () => {
  process.env.GOOGLE_API_KEY = "google-test";
  process.env.GROQ_API_KEY = "groq-test";
  const calls: string[] = [];
  globalThis.fetch = mock(async (url, options) => {
    calls.push(String(url));
    expect(new Headers(options?.headers).get("x-goog-api-key")).toBe(
      "google-test",
    );
    return Response.json({
      candidates: [{ content: { parts: [{ text: "Olá!" }] } }],
    });
  }) as unknown as typeof fetch;
  const response = await gerarTexto("teste");
  expect(response.provedor).toBe("google");
  expect(response.texto).toBe("Olá!");
  expect(calls).toHaveLength(1);
});

test("Groq is used when Gemini is not configured", async () => {
  process.env.GROQ_API_KEY = "groq-test";
  globalThis.fetch = mock(async (url, options) => {
    expect(String(url)).toBe("https://api.groq.com/openai/v1/chat/completions");
    expect(new Headers(options?.headers).get("Authorization")).toBe(
      "Bearer groq-test",
    );
    return Response.json({ choices: [{ message: { content: "Bonjour!" } }] });
  }) as unknown as typeof fetch;
  const response = await gerarTexto("teste");
  expect(response.provedor).toBe("groq");
  expect(response.texto).toBe("Bonjour!");
});

test("Groq takes over after Gemini fails", async () => {
  process.env.GOOGLE_API_KEY = "google-test";
  process.env.GROQ_API_KEY = "groq-test";
  let googleCalls = 0;
  globalThis.fetch = mock(async (url) => {
    if (String(url).includes("googleapis.com")) {
      googleCalls++;
      return new Response("unavailable", { status: 503 });
    }
    return Response.json({
      choices: [{ message: { content: "Resposta reserva" } }],
    });
  }) as unknown as typeof fetch;
  const response = await gerarTexto("teste");
  expect(response.provedor).toBe("groq");
  expect(response.texto).toBe("Resposta reserva");
  expect(googleCalls).toBe(3);
}, 10000);

import { Semaphoro } from "../src/lib/ai/semaphore";
import { extrairNotaOculta } from "../src/lib/ai/parse";

test("401 e 429 passam à prática guiada sem reenvio nem exposição de detalhes", async () => {
  process.env.GOOGLE_API_KEY = "teste";
  process.env.GROQ_API_KEY = "teste";
  let chamadas = 0;
  globalThis.fetch = mock(
    async () =>
      new Response("conteudo-privado", {
        status: ++chamadas === 1 ? 401 : 429,
      }),
  ) as unknown as typeof fetch;
  const r = await gerarTexto("teste");
  expect(chamadas).toBe(2);
  expect(r.provedor).toBe("local");
  expect(extrairNotaOculta(r.texto).nota).toBeNull();
  expect(logs).toHaveLength(2);
  expect(logs.join()).not.toContain("conteudo-privado");
});
test("a chamada vencida é cancelada e a reserva recebe novo sinal", async () => {
  process.env.GOOGLE_API_KEY = "teste";
  process.env.GROQ_API_KEY = "teste";
  let cancelada = false;
  globalThis.fetch = mock(async (url, opts) => {
    if (String(url).includes("googleapis"))
      return new Promise((_, reject) =>
        opts.signal.addEventListener("abort", () => {
          cancelada = true;
          reject(Error("privado"));
        }),
      );
    if (opts.signal.aborted) throw Error();
    return Response.json({
      choices: [{ finish_reason: "stop", message: { content: "Hola" } }],
    });
  }) as unknown as typeof fetch;
  const r = await gerarTexto("teste", { prazoProvedorMs: 30 });
  expect(cancelada).toBe(true);
  expect(r.provedor).toBe("groq");
  expect(logs.join()).toContain("TIMEOUT");
});
test("respostas truncadas e nota sem conteúdo não aparecem ao aluno", async () => {
  process.env.GOOGLE_API_KEY = "teste";
  process.env.GROQ_API_KEY = "teste";
  for (const resposta of [
    {
      finishReason: "MAX_TOKENS",
      content: { parts: [{ text: "incompleta" }] },
    },
    { content: { parts: [{ text: "[NOTA: 9]" }] } },
    { content: { parts: [{ thought: true, text: "interno" }] } },
  ]) {
    globalThis.fetch = mock(async (url) =>
      Response.json(
        String(url).includes("googleapis")
          ? { candidates: [resposta] }
          : {
              choices: [
                { finish_reason: "length", message: { content: "incompleta" } },
              ],
            },
      ),
    ) as unknown as typeof fetch;
    expect((await gerarTexto("teste")).provedor).toBe("local");
  }
});
test("reserva não recebe conteúdo privado no log de falha", async () => {
  process.env.GOOGLE_API_KEY = "teste";
  globalThis.fetch = mock(async () => {
    throw Error("resposta-individual");
  }) as unknown as typeof fetch;
  expect((await gerarTexto("teste")).provedor).toBe("local");
  expect(logs.join()).not.toContain("resposta-individual");
});
test("fila expirada não bloqueia o aluno seguinte nem duplica vagas", async () => {
  const fila = new Semaphoro(1, 1);
  const liberar = await fila.acquire(10);
  const esperando = fila.acquire(15);
  expect(await fila.acquire(10)).toBeNull();
  expect(await esperando).toBeNull();
  liberar!();
  liberar!();
  const outra = await fila.acquire(10);
  expect(outra).toBeFunction();
  expect(await fila.acquire(10)).toBeNull();
  outra!();
});
test("apenas notas entre zero e dez com denominador válido entram na média", () => {
  for (const nota of ["12", "99", "9/", "100", "8/20"])
    expect(extrairNotaOculta("Mensagem\n[NOTA: " + nota + "]").nota).toBeNull();
  expect(extrairNotaOculta("Mensagem\n[NOTA: 8,5/10]").nota).toBe(8.5);
  expect(extrairNotaOculta("Mensagem\n[NOTA: 0]").nota).toBe(0);
});
