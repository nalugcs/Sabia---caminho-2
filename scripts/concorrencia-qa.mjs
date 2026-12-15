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
  const alunos = await Promise.all(
    Array.from({ length: 9 }, async (_, i) => {
      const language = ["Inglês", "Francês", "Espanhol"][i % 3];
      const mode = ["conversa", "jogo", "completar"][Math.floor(i / 3)];
      const { code } = await api("registro", {
        firstName: "Simulado",
        lastName: "Teste",
        age: 25,
        language,
        selfLevel: 2,
        tceAccepted: true,
      });
      return { code, mode, language };
    }),
  );
  const abrir = ({ code, mode }) =>
    api("licao/iniciar", { code, mode, lessonNumber: 1 });
  const inicio = performance.now();
  const grupos = await Promise.all(
    alunos.map((a) => Promise.all([abrir(a), abrir(a), abrir(a)])),
  );
  const ids = new Set(grupos.flat().map((r) => r.sessionId));
  console.log(
    "27 aberturas de 9 alunos",
    ids.size,
    "sessões",
    Math.round(performance.now() - inicio),
    "ms",
  );
  assert.equal(ids.size, 9);
  const itens = new Set();
  for (const [i, grupo] of grupos.entries()) {
    assert.equal(grupo.filter((r) => !r.retomada).length, 1);
    for (const r of grupo) {
      assert.equal(r.sessionId, grupo[0].sessionId);
      assert.equal(r.modo, alunos[i].mode);
      assert.equal(r.mensagens.length, r.modo === "conversa" ? 1 : 0);
      assert.equal(
        r.exercicios.length,
        r.modo === "conversa" ? 0 : r.modo === "jogo" ? 10 : 8,
      );
      assert.deepEqual(
        r.exercicios.map((e) => e.id),
        grupo[0].exercicios.map((e) => e.id),
      );
      assert.deepEqual(r.mensagens, grupo[0].mensagens);
    }
    for (const item of [...grupo[0].mensagens, ...grupo[0].exercicios]) {
      assert(!itens.has(item.id));
      itens.add(item.id);
    }
  }
  await Promise.all(
    alunos.slice(0, 3).map(async (a, i) => {
      const sessionId = grupos[i][0].sessionId;
      const content = "Resposta individual " + i;
      await api("licao/mensagem", { sessionId, content });
      const retomada = await abrir(a);
      assert.deepEqual(
        retomada.mensagens
          .filter((m) => m.role === "ALUNO")
          .map((m) => m.content),
        [content],
      );
      await api("licao/encerrar", { sessionId });
      await api("trilha/avancar", { code: a.code, lessonNumber: 1 });
      const revisao = await abrir(a);
      assert(revisao.revisao);
      assert.notEqual(revisao.sessionId, sessionId);
    }),
  );
  await Promise.all(
    alunos.map(async (a, i) => {
      const estado = await api("sessao/recuperar", { code: a.code });
      assert.equal(estado.concluidas, i < 3 ? 1 : 0);
      assert.equal(estado.participante.idioma, a.language);
    }),
  );
  const db = pg.getPgClient("postgres", "127.0.0.1");
  await db.connect();
  try {
    const ativos = await db.query(
      'SELECT "participantId", count(*) AS total FROM "LessonSession" WHERE status = $1 GROUP BY "participantId"',
      ["EM_ANDAMENTO"],
    );
    assert.equal(ativos.rowCount, 9);
    assert(ativos.rows.every((r) => Number(r.total) === 1));
    assert.equal((await db.query('SELECT * FROM "Exercise"')).rowCount, 54);
    const { code } = await api("registro", {
      firstName: "Simulado",
      lastName: "Teste",
      age: 26,
      selfLevel: 3,
      language: "Francês",
      tceAccepted: true,
    });
    const misto = await Promise.all(
      ["jogo", "conversa", "completar"].map((mode) => abrir({ code, mode })),
    );
    assert(
      misto.every(
        (r) => r.sessionId === misto[0].sessionId && r.modo === misto[0].modo,
      ),
    );
    assert.equal(misto.filter((r) => !r.retomada).length, 1);
    // Simula no banco efêmero uma abertura duplicada e abandonada da versão anterior.
    await db.query(
      `INSERT INTO "LessonSession" ("id","participantId","lessonNumber","mode","startedAt")
      SELECT 'legada',id,1,'conversa', now() - interval '1 day' FROM "Participant" WHERE code=$1`,
      [code],
    );
    const tela = await api("sessao/recuperar", { code });
    const sessao = await abrir({ code, mode: "conversa" });
    assert.equal(tela.licoes[0].emAndamento.sessionId, misto[0].sessionId);
    assert.equal(sessao.sessionId, misto[0].sessionId);
    console.log("OK retomada de histórico legado");

    console.log(
      "OK conferência SQL, 54 questões e escolha simultânea de modos",
    );
  } finally {
    await db.end();
  }
  console.log("OK sessões completas, histórico, revisão e avanço isolados");
} finally {
  proc?.kill();
  await pg.stop();
}
