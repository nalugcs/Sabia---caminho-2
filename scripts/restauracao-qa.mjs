import { tmpdir } from "node:os";
import { join } from "node:path";
import Postgres from "embedded-postgres";
import { spawn, execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import assert from "node:assert/strict";
import {
  mkdtempSync,
  rmSync,
  cpSync,
  chmodSync,
  readFileSync,
  readdirSync,
  existsSync,
  writeFileSync,
} from "node:fs";
import { createHash } from "node:crypto";
import { once } from "node:events";
const raiz = mkdtempSync(join(tmpdir(), "sabia-restauracao-"));
const origem = join(raiz, "origem"),
  copia = join(raiz, "copia"),
  destino = join(raiz, "destino");
function assinatura(pasta) {
  const h = createHash("sha256");
  function ler(p) {
    for (const item of readdirSync(join(pasta, p), {
      withFileTypes: true,
    }).sort((a, b) => a.name.localeCompare(b.name))) {
      const nome = join(p, item.name);
      if (item.isDirectory()) ler(nome);
      else {
        assert(item.isFile());
        const bytes = readFileSync(join(pasta, nome));
        h.update(JSON.stringify([nome, bytes.length])).update(bytes);
      }
    }
  }
  ler("");
  return h.digest("hex");
}
const password = randomBytes(24).toString("hex");
function banco(databaseDir, port) {
  return new Postgres({
    databaseDir,
    user: "postgres",
    password,
    port,
    persistent: true,
    autoRehydrateSymlinks: true,
    onLog: (msg) => {
      if (/FATAL|PANIC/.test(msg)) console.error(msg);
    },
  });
}
const pg = banco(origem, 55481),
  novo = banco(destino, 55482);
const url = "postgresql://postgres:" + password + "@127.0.0.1:55481/postgres";
const env = {
  GOOGLE_API_KEY: "",
  GROQ_API_KEY: "",
  PATH: process.env.PATH,
  HOME: process.env.HOME,
  DATABASE_URL: url,
  DIRECT_URL: url,
  HOSTNAME: "127.0.0.1",
  PORT: "3381",
  RESEARCHER_PIN: randomBytes(20).toString("hex"),
};
let proc;
let concluido = false,
  origemAtiva = false,
  destinoAtivo = false;
process.on("exit", () => {
  if (!concluido) process.exitCode = 1;
});

try {
  await pg.initialise();
  await pg.start();
  origemAtiva = true;
  for (const [file, ...args] of [
    ["node_modules/.bin/prisma", "migrate", "deploy"],
    ["bun", "prisma/seed.ts"],
  ])
    execFileSync(file, args, { env, stdio: "inherit" });
  async function iniciar() {
    proc = spawn("node", [".next/standalone/server.js"], {
      env,
      stdio: ["ignore", "ignore", "inherit"],
    });
    await new Promise((r) => setTimeout(r, 2000));
    assert.equal(proc.exitCode, null);
  }
  await iniciar();
  async function api(path, data) {
    assert.equal(proc.exitCode, null);
    const res = await fetch("http://127.0.0.1:3381/api/" + path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const json = await res.json();
    assert(res.ok, path + " " + res.status + " " + json.erro);
    return json;
  }
  const codigos = [];
  for (const language of ["Inglês"]) {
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
    const resp = await fetch("http://127.0.0.1:3381/api/pesquisa/" + rota, {
      headers: { "x-researcher-pin": env.RESEARCHER_PIN },
    });
    assert.equal(resp.status, 200);
    assert.match(resp.headers.get("cache-control") ?? "", /no-store/);
    const data = await resp.text();
    for (const code of codigos) assert(!data.includes(code));
    return data;
  };

  async function inscricao(language, mode) {
    const { code } = await api("registro", {
      firstName: "Pessoa",
      lastName: "Fictícia",
      age: 28,
      selfLevel: 2,
      tceAccepted: true,
      language,
    });
    codigos.push(code);
    const dados = { code, lessonNumber: 1, mode };
    const inicio = await api("licao/iniciar", dados);
    assert.equal(inicio.provedor, "local");
    return { dados, inicio };
  }
  const conversa = await inscricao("Francês", "conversa");
  const jogo = await inscricao("Espanhol", "jogo");
  const sessionId = conversa.inicio.sessionId;
  await api("licao/mensagem", {
    sessionId,
    content: "Bonjour, je suis à São Paulo.",
  });
  const aluno = await api("licao/iniciar", conversa.dados);
  const sql = pg.getPgClient("postgres", "127.0.0.1");
  await sql.connect();
  const { rows } = await sql.query(
    'SELECT id,tipo,gabarito FROM "Exercise" WHERE "sessionId"=$1 ORDER BY ordem',
    [jogo.inicio.sessionId],
  );
  await sql.end();
  assert.equal(rows.length, 10);
  function responder(i) {
    const { id, tipo, gabarito } = rows[i];
    return api("licao/atividade/responder", {
      exerciseId: id,
      resposta:
        tipo === "associar"
          ? JSON.parse(gabarito)
          : tipo === "ordenar"
            ? gabarito.split(" ")
            : gabarito,
    });
  }
  for (let i = 0; i < 4; i++) assert((await responder(i)).correta);
  async function painel() {
    const dados = JSON.parse(await pesquisa("dados"));
    assert.equal(dados.resumo.totalLicoes, 10);
    assert.equal(dados.resumo.finalizados, 1);
    assert.equal(dados.resumo.totalParticipantes, 3);
    const arquivos = [];
    for (const tipo of ["metricas", "micro", "final"]) {
      const csv = await pesquisa("export?tipo=" + tipo);
      assert.equal(csv.split("\n").length, tipo === "final" ? 2 : 11);
      arquivos.push(csv);
    }
    return { dados, arquivos };
  }
  const antes = await painel();
  await parar();
  await pg.stop();
  origemAtiva = false;
  assert(!existsSync(join(origem, "postmaster.pid")));
  const hash = assinatura(origem);
  cpSync(origem, copia, { recursive: true, preserveTimestamps: true });
  chmodSync(copia, 0o700);
  assert.equal(assinatura(copia), hash);
  cpSync(copia, destino, { recursive: true, preserveTimestamps: true });
  chmodSync(destino, 0o700);
  assert.equal(assinatura(destino), hash);
  const versao = join(destino, "PG_VERSION");
  const original = readFileSync(versao);
  writeFileSync(versao, "incompleto");
  assert.notEqual(assinatura(destino), hash);
  writeFileSync(versao, original);
  assert.equal(assinatura(destino), hash);
  console.log(
    "OK cópia física, detecção de alteração e recuperação da integridade",
  );
  await novo.start();
  destinoAtivo = true;
  env.DATABASE_URL = env.DIRECT_URL = url.replace(":55481/", ":55482/");
  await iniciar();
  assert.deepEqual(await painel(), antes);
  console.log("OK painel e três CSVs idênticos após restauração");
  const fim = await api("sessao/recuperar", { code: codigos[0] });
  assert(fim.questionarioFinalRespondido);
  assert.equal(fim.concluidas, 10);
  const retorno = await api("licao/iniciar", conversa.dados);
  assert(retorno.retomada);
  assert.equal(retorno.sessionId, sessionId);
  assert.deepEqual(retorno.mensagens, aluno.mensagens);
  await api("licao/mensagem", { sessionId, content: "Et vous ?" });
  assert.equal(
    (await api("licao/encerrar", { sessionId })).metricas.interacoes,
    2,
  );
  const atividade = await api("licao/iniciar", jogo.dados);
  assert(atividade.retomada);
  assert.equal(atividade.sessionId, jogo.inicio.sessionId);
  assert.deepEqual(
    atividade.exercicios.map((e) => e.respondida),
    rows.map((_, i) => i < 4),
  );
  for (let i = 4; i < 10; i++) assert((await responder(i)).correta);
  const resultado = await api("licao/encerrar", {
    sessionId: atividade.sessionId,
  });
  assert.equal(resultado.metricas.percentual, 100);
  assert.equal(resultado.incompletas, 0);
  assert.equal(assinatura(copia), hash);
  console.log(
    "OK questionário, conversa e jogo retomados em outro cluster, cópia preservada",
  );
} finally {
  await parar();
  if (origemAtiva) await pg.stop();
  if (destinoAtivo) await novo.stop();
  rmSync(raiz, { recursive: true, force: true });
}
concluido = true;
console.log("RESTAURAÇÃO VERIFICADA");
async function parar() {
  if (proc && proc.exitCode === null && proc.signalCode === null) {
    const fim = once(proc, "exit");
    proc.kill();
    await fim;
  }
}
