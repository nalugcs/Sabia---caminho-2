// Executar apenas no build descartável do verificador, com duas abas no mesmo perfil.
import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as esperar } from "node:timers/promises";
import Postgres from "embedded-postgres";
import { chromium } from "playwright";

for (const pasta of [".", ".next/standalone"]) {
  assert(!readdirSync(pasta).some((n) => n.startsWith(".env") && n !== ".env.example"));
}
const segredo = () => randomBytes(20).toString("hex");
const password = segredo();
const pg = new Postgres({
  databaseDir: join(tmpdir(), "sabia-qa-" + segredo()),
  user: "postgres", password, port: 55457, persistent: false,
  autoRehydrateSymlinks: true, onLog: () => {},
});
const url = "postgresql://postgres:" + password + "@127.0.0.1:55457/postgres";
const env = {
  PATH: process.env.PATH, HOME: process.env.HOME, HOSTNAME: "127.0.0.1", PORT: "3357",
  DATABASE_URL: url, DIRECT_URL: url, RESEARCHER_PIN: segredo(),
  GOOGLE_API_KEY: "", GROQ_API_KEY: "",
};
const origem = "http://127.0.0.1:3357";
let servidor, db, navegador;
try {
  await pg.initialise();
  await pg.start();
  execFileSync("node_modules/.bin/prisma", ["migrate", "deploy"], { env });
  db = pg.getPgClient();
  await db.connect();
  await db.query(`
    INSERT INTO "Participant"
    (id, code, "firstName", "lastName", age, "selfLevel", language, "tceAcceptedAt", "lessonProgress")
    VALUES ('a','SAB-123456789ABC','Teste','Um',25,2,'Inglês',now(),10),
           ('b','SAB-123456789ABD','Teste','Dois',25,2,'Inglês',now(),9);
    INSERT INTO "LessonSession" (id, "participantId", "lessonNumber", mode, status)
    VALUES ('s1','a',1,'conversa','ENCERRADA'), ('s2','b',2,'conversa','EM_ANDAMENTO');
  `);
  servidor = spawn("node", [".next/standalone/server.js"], { env, stdio: "ignore" });
  for (let i = 0; i < 100; i++) {
    assert.equal(servidor.exitCode, null);
    if (await fetch(origem + "/api").then((r) => r.ok, () => false)) break;
    await esperar(100);
  }
  navegador = await chromium.launch();
  const perfil = await navegador.newContext();
  const abas = await Promise.all([perfil.newPage(), perfil.newPage()]);
  await Promise.all(abas.map((aba) => aba.goto(origem + "/api")));
  assert.equal(servidor.exitCode, null);

  const enviar = (aba, tipo, dados) => aba.evaluate(async ({ tipo, dados }) => {
    const r = await fetch("/api/questionario/" + tipo, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(dados),
    });
    return { status: r.status, corpo: await r.json() };
  }, { tipo, dados });
  const micro = { sessionId: "s1", ml1: 1, ml2: 2, ml3: 3, ml4: 4, tempoMin: 0 };
  const final = { code: "SAB-123456789ABC", dg1: 5, dg2: 0, qa1: "texto A" };
  for (const grupo of ["ut", "cf", "df", "re", "ct"]) {
    for (let i = 1; i <= 4; i++) final[grupo + i] = 3;
  }
  assert.equal((await enviar(abas[0], "micro", { ...micro, sessionId: "s2" })).status, 409);
  assert.equal((await enviar(abas[0], "final", { ...final, code: "SAB-123456789ABD" })).status, 400);
  const estado = async () => (await db.query(`
    SELECT to_jsonb(p) AS participante, to_jsonb(m) AS micro, to_jsonb(f) AS final
    FROM "Participant" p
    LEFT JOIN "MicroQuestionnaire" m ON p.id=m."participantId"
    LEFT JOIN "FinalQuestionnaire" f ON p.id=f."participantId" ORDER BY p.id
  `)).rows;

  for (const [tipo, opcoes] of [
    ["micro", [micro, { ...micro, tempoMin: null }]],
    ["final", [final, { ...final, qa1: "texto B" }]],
  ]) {
    const disputar = (par) => Promise.all(abas.map((aba, i) => enviar(aba, tipo, par[i])));
    const disputa = await disputar(opcoes);
    assert.deepEqual(disputa.map((r) => r.status).sort(), [200, 409], tipo);
    const vencedor = opcoes[disputa.findIndex((r) => r.status === 200)];
    const conflito = disputa.find((r) => r.status === 409).corpo;
    assert.deepEqual(Object.keys(conflito), ["erro"]);
    assert.match(conflito.erro, /pesquisadora/);
    const inicial = await estado();
    assert.equal(inicial.length, 2);
    assert.equal(inicial[1][tipo], null);
    if (tipo === "final") {
      assert.equal(inicial[0].participante.status, "FINALIZADO");
      assert(inicial[0].participante.finishedAt);
    }
    const equivalente = tipo === "micro"
      ? { ...vencedor, tempoMin: vencedor.tempoMin ?? undefined }
      : { ...vencedor, qa1: "  " + vencedor.qa1 + " ", qa2: "", dg3: "" };
    for (const r of await disputar([vencedor, equivalente])) {
      assert.deepEqual(r, { status: 200, corpo: { ok: true } });
    }
    const alterado = tipo === "micro" ? { ml2: 4 } : { ut1: 5 };
    assert.equal((await enviar(abas[0], tipo, { ...vencedor, ...alterado })).status, 409);
    assert.deepEqual(await estado(), inicial);

    const csv = await fetch(origem + "/api/pesquisa/export?tipo=" + tipo, {
      headers: { "x-researcher-pin": env.RESEARCHER_PIN },
    });
    assert.equal(csv.status, 200);
    // Dados sintéticos sem vírgulas ou quebras de linha.
    const linhas = (await csv.text()).trim().split("\n");
    assert.equal(linhas.length, 2);
    const coluna = tipo === "micro" ? "tempo_min" : "qa1";
    const indice = linhas[0].split(",").indexOf('"' + coluna + '"');
    const valor = tipo === "micro" ? vencedor.tempoMin ?? "" : vencedor.qa1;
    assert.equal(linhas[1].split(",")[indice], '"' + valor + '"');
    console.log(tipo, "OK: concorrência em duas abas, reenvio, persistência e CSV");
  }

  // O segundo participante agora está apto. As duas abas enviam os mesmos dados.
  await db.query(`
    UPDATE "LessonSession" SET status='ENCERRADA' WHERE id='s2';
    UPDATE "Participant" SET "lessonProgress"=10 WHERE id='b';
  `);
  for (const [tipo, dados] of [
    ["micro", { ...micro, sessionId: "s2" }],
    ["final", { ...final, code: "SAB-123456789ABD" }],
  ]) {
    const dupla = await Promise.all(abas.map((aba) => enviar(aba, tipo, dados)));
    assert.deepEqual(dupla.map((r) => r.status), [200, 200]);
    const salvo = await estado();
    assert.equal(salvo.length, 2);
    assert(salvo[1][tipo]);
  }
  console.log("Envios iniciais idênticos em duas abas OK");
} finally {
  servidor?.kill();
  await navegador?.close();
  await db?.end();
  await pg.stop();
}
