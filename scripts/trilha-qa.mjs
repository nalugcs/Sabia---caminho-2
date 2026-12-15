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
  proc = spawn("node", [".next/standalone/server.js"], {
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
  const codigos = [];
  for (const language of ["Inglês", "Espanhol", "Francês"]) {
    // O servidor aceita 20 avanços por minuto na mesma origem.
    if (language === "Francês") await new Promise((r) => setTimeout(r, 61000));
    const { code } = await api("registro", {
      firstName: "Simulado",
      lastName: "Teste",
      age: 25,
      language,
      selfLevel: 2,
      tceAccepted: true,
    });
    assert.equal(code.length, 16);
    codigos.push(code);
    await api("sessao/recuperar", { code });
    for (let lessonNumber = 1; lessonNumber <= 10; lessonNumber++) {
      const { sessionId, provedor } = await api("licao/iniciar", {
        code,
        lessonNumber,
        mode: "conversa",
      });
      assert.equal(provedor, "local");
      await api("licao/mensagem", {
        sessionId,
        content: "Olá, quero aprender.",
      });
      const fim = await api("licao/encerrar", { sessionId });
      assert.equal(fim.score, null);
      assert.equal(fim.metricas.notaMedia, null);
      assert.equal(fim.metricas.interacoes, 1);
      assert.match(fim.feedbackFinal, /sem avaliação/);
      await api("questionario/micro", {
        sessionId,
        ml1: 3,
        ml2: 3,
        ml3: 3,
        ml4: 3,
        tempoMin: 1,
      });
      await api("trilha/avancar", { code, lessonNumber });
    }
    const answers = { code, dg1: 3, dg2: 5 };
    for (const k of ["ut", "cf", "df", "re", "ct"])
      for (let j = 1; j <= 4; j++) answers[k + j] = 3;
    await api("questionario/final", answers);
    await api("questionario/final", answers);
    console.log(language, "10 lições + questionário OK");
  }
  const pesquisa = async (rota) => {
    const resp = await fetch("http://127.0.0.1:3329/api/pesquisa/" + rota, {
      headers: { "x-researcher-pin": env.RESEARCHER_PIN },
    });
    assert.equal(resp.status, 200);
    assert.match(resp.headers.get("cache-control") ?? "", /no-store/);
    const data = await resp.text();
    for (const code of codigos) assert(!data.includes(code));
    return data;
  };
  const dados = JSON.parse(await pesquisa("dados"));
  assert.equal(dados.resumo.totalLicoes, 30);
  assert.equal(dados.resumo.finalizados, 3);
  assert(dados.metricasPorLicao.every((m) => m.mediaNota === null));
  for (const tipo of ["metricas", "micro", "final"]) {
    const csv = await pesquisa("export?tipo=" + tipo);
    assert.equal(csv.split("\n").length, tipo === "final" ? 4 : 31);
    for (const p of dados.participantes) {
      assert.equal(p.mediaNotas, null);
      assert.match(p.codigo, /^P-[a-f0-9]{16}$/);
      assert(csv.includes(p.codigo));
    }
  }
  console.log("Painel e três exportações OK");
} finally {
  proc?.kill();
  await pg.stop();
}
