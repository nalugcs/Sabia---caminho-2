import { tmpdir } from "node:os";
import { join } from "node:path";
import Postgres from "embedded-postgres";
import { spawn, execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import assert from "node:assert/strict";
const password = randomBytes(24).toString("hex");
const pg = new Postgres({
  databaseDir: join(tmpdir(), "sabia-qa-" + randomBytes(8).toString("hex")),
  user: "postgres",
  password,
  port: 55399,
  persistent: false,
  autoRehydrateSymlinks: true,
  onLog: () => {},
});
const url = "postgresql://postgres:" + password + "@127.0.0.1:55399/postgres";
const env = {
  GOOGLE_API_KEY: "",
  GROQ_API_KEY: "",
  PATH: process.env.PATH,
  HOME: process.env.HOME,
  DATABASE_URL: url,
  DIRECT_URL: url,
  HOSTNAME: "127.0.0.1",
  PORT: "3329",
  RESEARCHER_PIN: randomBytes(20).toString("hex"),
};
let proc;
try {
  await pg.initialise();
  await pg.start();
  for (const [file, ...args] of [
    ["node_modules/.bin/prisma", "migrate", "deploy"],
    ["bun", "prisma/seed.ts"],
  ])
    execFileSync(file, args, { env, stdio: "inherit" });
  env.GOOGLE_API_KEY = "qa";
  env.GROQ_API_KEY = "qa";
  function simular() {
    let n = 0;
    globalThis.fetch = async (url) => {
      const host = new URL(url).hostname;
      if (host === "generativelanguage.googleapis.com") {
        n++;
        if (n === 3) return new Response("privado", { status: 401 });
        const text = [
          "",
          "Hello!\n[NOTA: 10]",
          "Try this.\n[NOTA: 10]",
          "",
          "incompleta",
          "Great.\n[NOTA: 99]",
          "fim",
        ][n];
        return Response.json({
          candidates: [
            {
              finishReason: n === 4 ? "MAX_TOKENS" : "STOP",
              content: { parts: [{ text }] },
            },
          ],
        });
      }
      if (host === "api.groq.com")
        return n === 3
          ? Response.json({
              choices: [
                {
                  message: { content: "Good!\n[NOTA: 6]" },
                  finish_reason: "stop",
                },
              ],
            })
          : new Response("privado", { status: 429 });
      throw Error("Rede desativada");
    };
    require("./.next/standalone/server.js");
  }
  proc = spawn("node", ["-e", "(" + simular.toString() + ")()"], {
    env,
    stdio: ["ignore", "ignore", "inherit"],
  });
  await new Promise((r) => setTimeout(r, 2000));
  async function api(path, data) {
    assert.equal(proc.exitCode, null);
    const res = await fetch("http://127.0.0.1:3329/api/" + path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const json = await res.json();
    assert(res.ok, path + " " + res.status + " " + json.erro);
    return json;
  }

  const { code } = await api("registro", {
    firstName: "Simulado",
    lastName: "Teste",
    age: 25,
    language: "Inglês",
    selfLevel: 2,
    tceAccepted: true,
  });
  const { sessionId, provedor } = await api("licao/iniciar", {
    code,
    lessonNumber: 1,
    mode: "conversa",
  });
  assert.equal(provedor, "google");
  await api("licao/dica", { sessionId });
  for (const content of ["Hi there", "I like music", "Goodbye"])
    await api("licao/mensagem", { sessionId, content });
  const fim = await api("licao/encerrar", { sessionId });
  const db = pg.getPgClient("postgres", "127.0.0.1");
  await db.connect();
  try {
    const { rows } = await db.query(
      'SELECT provider,nota,content FROM "ChatMessage" WHERE "sessionId"=$1 AND role=$2 ORDER BY "createdAt"',
      [sessionId, "PROFESSORA"],
    );
    assert.deepEqual(
      rows.map((r) => r.provider),
      ["google", "google", "groq", "local", "google"],
    );
    assert.deepEqual(
      rows.map((r) => r.nota),
      [null, null, 6, null, null],
    );
    assert(!rows.some((r) => /NOTA:|privado|^incompleta/.test(r.content)));
    assert(
      !JSON.stringify(
        (await db.query('SELECT * FROM "IncidentLog"')).rows,
      ).includes("privado"),
    );
  } finally {
    await db.end();
  }
  assert.equal(fim.dicas, 1);
  assert.equal(fim.score, 6);
  assert.equal(fim.metricas.notaMedia, 6);
  assert.equal(fim.metricas.interacoes, 3);
  console.log("Alternância e avaliação verificadas");
} finally {
  proc?.kill();
  await pg.stop();
}
