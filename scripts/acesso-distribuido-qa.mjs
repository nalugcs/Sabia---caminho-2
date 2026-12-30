// Somente na cópia descartável criada por verificar.py. Sem variáveis da aplicação real.
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { spawn, execFileSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as esperar } from "node:timers/promises";
import Postgres from "embedded-postgres";
import { chromium } from "playwright";

for (const pasta of [".", "prisma", ".next/standalone"]) {
  assert(!readdirSync(pasta).some(n => n.startsWith(".env")), "Use uma cópia isolada, sem arquivos de ambiente");
}
const senha = randomBytes(24).toString("hex");
const banco = new Postgres({
  databaseDir: join(tmpdir(), "sabia-acesso-" + randomBytes(8).toString("hex")),
  user: "postgres", password: senha, port: 55476,
  persistent: false, autoRehydrateSymlinks: true, onLog: () => {},
});
const url = "postgresql://postgres:" + senha + "@127.0.0.1:55476/postgres";
const env = {
  PATH: process.env.PATH, HOME: process.env.HOME, DATABASE_URL: url, DIRECT_URL: url,
  HOSTNAME: "127.0.0.1", RESEARCHER_PIN: randomBytes(24).toString("hex"),
  GOOGLE_API_KEY: "", GROQ_API_KEY: "", SABIA_PROXY_CONFIAVEL: "1",
};
const processos = [];
const sites = ["http://127.0.0.1:3386", "http://127.0.0.1:3387"];
async function subir(site) {
  const proc = spawn(process.execPath, [".next/standalone/server.js"], {
    env: { ...env, PORT: new URL(site).port }, stdio: "ignore",
  });
  processos.push(proc);
  for (let i = 0; i < 100; i++) {
    await esperar(100);
    assert.equal(proc.exitCode, null);
    if (await fetch(site + "/api").then(r => r.ok, () => false)) return;
  }
  throw Error("O servidor local não ficou pronto");
}
let db, navegador;
try {
  await banco.initialise();
  await banco.start();
  execFileSync("node_modules/.bin/prisma", ["migrate", "deploy"], { env, stdio: "ignore" });
  db = banco.getPgClient();
  await db.connect();
  await Promise.all(sites.map(subir));
  const painel = (i, headers) => fetch(sites[i % 2] + "/api/pesquisa/dados", { headers });
  const casos = await Promise.all(Array.from({ length: 16 }, (_, i) => painel(i)));
  assert.equal(casos.filter(r => r.status === 401).length, 10);
  assert.equal(casos.filter(r => r.status === 429).length, 6);
  for (const i of [0, 1]) assert.equal((await painel(i)).status, 429);
  assert.equal((await fetch(sites[0] + "/api/pesquisa/export")).status, 429);
  assert.equal((await painel(0, { "x-forwarded-for": "192.0.2.10" })).status, 401);
  await db.query('UPDATE "AttemptWindow" SET "expiresAt"=now() - interval \'1 second\'');
  assert.equal((await painel(1)).status, 401);
  const janelas = await db.query('SELECT "key", "attempts" FROM "AttemptWindow"');
  assert.equal(janelas.rowCount, 1);
  assert.equal(janelas.rows[0].attempts, 1);
  assert.match(janelas.rows[0].key, /^[a-f0-9]{64}$/);
  console.log("Limite atômico compartilhado entre os dois servidores");

  const antigo = "SAB-TEST";
  await db.query(`INSERT INTO "Participant"
    (id,code,"firstName","lastName",age,"selfLevel",language,"tceAcceptedAt","lessonProgress")
    VALUES ('ficticio',$1,'Aluna','Simulada',28,2,'Francês',now(),2)`, [antigo]);
  await db.query(`INSERT INTO "LessonSession" (id,"participantId","lessonNumber",mode)
    VALUES ('atividade','ficticio',3,'jogo')`);
  const resumo = async () => {
    const r = await painel(0, { "x-researcher-pin": env.RESEARCHER_PIN });
    assert.equal(r.status, 200);
    return (await r.json()).participantes[0];
  };
  const antes = await resumo();
  const retomar = (i, code, comprovante) => fetch(sites[i] + "/api/sessao/recuperar", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": "192.0.2." + (i + 1) },
    body: JSON.stringify({ code, comprovante }),
  });
  // A emissão ocorre no processo de operação com um cliente Prisma sem logs.
  const emitir = () => execFileSync("bun", ["-e", `
    import { prepararTroca } from "./src/lib/troca-codigo";
    import { PrismaClient } from "@prisma/client";
    const db = new PrismaClient();
    try { process.stdout.write(await prepararTroca(db, "ficticio")); }
    finally { await db.$disconnect(); }
  `], { env, stdio: ["ignore", "pipe", "ignore"], encoding: "utf8" });
  const expirado = emitir();
  assert.throws(emitir);
  await db.query('UPDATE "AccessInvitation" SET "expiresAt"=now() - interval \'1 second\'');
  assert.equal((await retomar(0, expirado)).status, 404);
  const novo = emitir();
  assert(novo.length === 16 && novo !== expirado);
  assert.equal((await retomar(0, novo, "0".repeat(48))).status, 404);
  const previa = await retomar(0, novo);
  assert.match(previa.headers.get("cache-control"), /no-store/);
  const dados = await previa.json();
  assert.deepEqual(Object.keys(dados), ["troca"]);
  assert.deepEqual(Object.keys(dados.troca).sort(), ["comprovante", "concluidas", "idioma"]);
  assert.equal(dados.troca.concluidas, 2);
  assert.equal((await retomar(0, antigo)).status, 200);

  navegador = await chromium.launch();
  const page = await navegador.newPage({
    viewport: { width: 320, height: 660 }, reducedMotion: "reduce",
  });
  page.setDefaultTimeout(6000);
  await page.goto(sites[1]);
  const botao = name => page.getByRole("button", { name, exact: true });
  await botao("Já tenho um código").click();
  async function abrir() {
    await page.getByLabel("Código de participante").fill(novo);
    await page.keyboard.press("Enter");
    await page.getByRole("heading", { name: "Esta é a sua trilha?" }).waitFor();
    assert.equal(await page.evaluate(() => document.activeElement.tagName), "H1");
    assert.equal(await page.evaluate(() => localStorage.getItem("sabia_codigo")), null);
  }
  await abrir();
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 680 });
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
  await page.setViewportSize({ width: 320, height: 680 });
  await page.addScriptTag({ path: "node_modules/axe-core/axe.min.js" });
  const violacoes = await page.evaluate(async () => (await window.axe.run(document, {
    runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] },
  })).violations.map(v => v.id));
  assert.deepEqual(violacoes, []);
  await page.evaluate(() => document.documentElement.style.fontSize = "200%");
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.evaluate(() => document.documentElement.style.fontSize = "");
  await botao("Voltar").click();
  assert.equal((await retomar(0, antigo)).status, 200);
  await abrir();
  await page.route("**/api/sessao/recuperar", r => r.abort(), { times: 1 });
  await botao("Confirmar troca e entrar").click();
  await page.getByRole("alert").filter({ hasText: "Não conseguimos" }).waitFor();
  assert.equal((await retomar(0, antigo)).status, 200);
  await botao("Confirmar troca e entrar").click();
  await page.getByText("Sua trilha", { exact: true }).waitFor();
  assert(await page.evaluate(c => localStorage.getItem("sabia_codigo") === c, novo));
  assert.equal((await retomar(0, antigo)).status, 404);
  assert.equal((await retomar(1, antigo)).status, 404);
  const repetida = await retomar(0, novo, dados.troca.comprovante);
  assert.equal(repetida.status, 200);
  const estado = await repetida.json();
  assert.equal(estado.concluidas, 2);
  assert.equal(estado.licoes[2].emAndamento.sessionId, "atividade");
  assert.deepEqual(await resumo(), antes);
  assert.equal((await db.query('SELECT 1 FROM "AccessInvitation"')).rowCount, 0);
  assert.throws(emitir);
  console.log("Troca confirmada no segundo aparelho simulado, acesso anterior encerrado e progresso preservado");
} finally {
  await navegador?.close();
  for (const proc of processos) proc.kill();
  await db?.end();
  await banco.stop();
}
