import { chromium } from "playwright";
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
  const db = pg.getPgClient();
  await db.connect();
  const browser = await chromium.launch();
  try {
    for (const language of ["Inglês", "Espanhol", "Francês"]) {
      for (const mode of ["completar", "jogo"]) {
        const { code } = await api("registro", {
          firstName: "Teste",
          lastName: "Local",
          age: 27,
          language,
          selfLevel: 2,
          tceAccepted: true,
        });
        const data = { code, lessonNumber: 1, mode };
        const { sessionId, exercicios, provedor } = await api(
          "licao/iniciar",
          data,
        );
        assert.equal(provedor, "local");
        assert.equal(exercicios.length, mode === "jogo" ? 10 : 8);
        assert(exercicios.every((e) => !e.gabarito && !e.explicacao));
        const { rows } = await db.query(
          'SELECT "id","gabarito" FROM "Exercise" WHERE "sessionId"=$1 ORDER BY ordem',
          [sessionId],
        );
        assert.equal(rows.length, exercicios.length);
        const path = "licao/atividade/responder";
        const err = async (rota, body, status) => {
          const r = await fetch("http://127.0.0.1:3329/api/" + rota, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          });
          assert.equal(r.status, status, rota);
        };
        await err("licao/encerrar", { sessionId }, 400);
        if (language === "Inglês") {
          const page = await browser.newPage({
            viewport: { width: 360, height: 780 },
            reducedMotion: "reduce",
          });
          const failures = [];
          page.setDefaultTimeout(5000);
          page.on("pageerror", (e) => failures.push(e.message));
          await page.addInitScript(
            (c) => localStorage.setItem("sabia_codigo", c),
            code,
          );
          await page.goto("http://127.0.0.1:3329/");
          const button = (name) =>
            page.getByRole("button", { name, exact: true }).first();
          const click = (name) => button(name).click();
          try {
            await click("Continuar atividade");
            for (const [i, e] of exercicios.entries()) {
              await page
                .getByText("Questão " + (i + 1) + " de " + exercicios.length, {
                  exact: true,
                })
                .waitFor();
              if (i === 1) {
                await page.reload();
                await click("Continuar atividade");
              }
              const g = rows[i].gabarito;
              const confirm = button("Confirmar resposta");
              await confirm.waitFor();
              assert(await confirm.isDisabled());
              if (e.tipo === "multipla")
                await click(i === 0 ? e.alternativas.find((a) => a !== g) : g);
              if (e.tipo === "digitada")
                await page
                  .getByLabel("Sua resposta", { exact: true })
                  .fill(i === 7 ? "não sei" : g);
              if (e.tipo === "ordenar") {
                for (const [j, t] of g.split(" ").entries()) {
                  await click("Adicionar " + t);
                  if (j === 0) assert(await confirm.isDisabled());
                }
              }
              if (e.tipo === "associar") {
                const pares = JSON.parse(g);
                for (const [j, par] of pares.entries()) {
                  await click(par.esq);
                  await click(
                    i === 9 ? pares[(j + 1) % pares.length].dir : par.dir,
                  );
                  if (j === 0) assert(await confirm.isDisabled());
                }
              }
              await confirm.click();
              await page
                .getByText(
                  /Confira a resposta esperada|Muito bem! Resposta correta/,
                )
                .first()
                .waitFor();
              assert(
                await page.evaluate(
                  () => document.documentElement.scrollWidth <= innerWidth,
                ),
                "overflow " + e.tipo,
              );
              await click(
                i + 1 === exercicios.length
                  ? "Ver resultado"
                  : "Próxima questão",
              );
            }
            await page.getByText(/Revisar com a Pia/).click();
            await page.getByLabel("Resposta de revisão").fill(rows[0].gabarito);
            await click("Comparar");
            await page.getByText(/Você lembrou/).waitFor();
            await click("Já lembrei");
            const summary = page.waitForResponse((r) =>
              r.url().endsWith("/api/licao/encerrar"),
            );
            await click("Ver resumo da atividade");
            const r = await (await summary).json();
            assert.equal(r.metricas.acertos, mode === "jogo" ? 7 : 6);
            assert.equal(r.metricas.percentual, mode === "jogo" ? 70 : 75);
            assert.equal(failures.length, 0);
          } catch (e) {
            console.log((await page.locator("body").innerText()).slice(-480));
            throw e;
          } finally {
            await page.close();
          }
        } else {
          let acertos = 0;
          for (const [i, e] of exercicios.entries()) {
            const g = rows[i].gabarito;
            const resposta =
              e.tipo === "associar"
                ? JSON.parse(g)
                : e.tipo === "ordenar"
                  ? g.split(" ")
                  : g;
            const body = { exerciseId: e.id, resposta };
            if (Array.isArray(resposta))
              await err(path, { ...body, resposta: resposta.slice(0, 1) }, 400);
            const r = await api(path, body);
            assert(r.correta, e.tipo);
            assert.equal(r.progresso.acertos, ++acertos);
            if (!i) {
              await err(path, body, 409);
              const retorno = await api("licao/iniciar", data);
              assert(retorno.retomada && retorno.exercicios[0].respondida);
              assert(!retorno.exercicios[1].gabarito);
            }
          }
          const fim = await api("licao/encerrar", { sessionId });
          assert.equal(fim.metricas.percentual, 100);
          assert.equal(fim.incompletas, 0);
        }
        console.log(language, mode, exercicios.length, "OK");
      }
    }
  } finally {
    await browser.close();
    await db.end();
  }
} finally {
  proc?.kill();
  await pg.stop();
}
