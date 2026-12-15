const { spawn } = require("node:child_process");
const { once } = require("node:events");
const assert = require("node:assert/strict");
const engine = require("playwright")[process.argv[2] || "chromium"];
const url = "http://127.0.0.1:3346/";
async function iniciar() {
  const s = spawn(process.execPath, [".next/standalone/server.js"], {
    env: {
      PATH: process.env.PATH,
      PORT: "3346",
      HOSTNAME: "127.0.0.1",
      DATABASE_URL: "postgresql://127.0.0.1:1/test",
      GOOGLE_API_KEY: "",
      GROQ_API_KEY: "",
    },
    stdio: "inherit",
  });
  for (let i = 0; i < 100; i++) {
    if (s.exitCode !== null) throw Error("Servidor local indisponível");
    if (
      await fetch(url).then(
        (r) => r.ok,
        () => false,
      )
    )
      return s;
    await new Promise((r) => setTimeout(r, 100));
  }
  s.kill();
  throw Error("Tempo esgotado");
}
(async () => {
  let server = await iniciar(),
    b;
  try {
    b = await engine.launch();
    const ctx = await b.newContext({ viewport: { width: 375, height: 812 } });
    ctx.setDefaultTimeout(8000);
    let p = await ctx.newPage();
    p.on("console", (m) => {
      if (m.type() === "error") console.log(m.text().slice(0, 120));
    });
    await p.goto(url);
    await p.getByText(/Ensaio disponível offline/).waitFor();
    await p.waitForFunction(() => !!navigator.serviceWorker.controller);
    await p.getByRole("link", { name: /Abrir desafios/ }).click();
    await p.getByRole("button", { name: /Abrir desafio/ }).waitFor();
    await p.getByText("Disponível offline", { exact: true }).waitFor();
    await p.getByText(/Voltar à pesquisa/).click();
    await p.getByText("Participar da pesquisa", { exact: true }).waitFor();
    await p.evaluate(() => {
      localStorage.setItem(
        "sabia:ensaio:1",
        JSON.stringify({ "2-0": Date.now() - 1000 }),
      );
      localStorage.setItem("sabia_codigo", "SAB-TEST");
    });
    await p.close();
    server.kill();
    await once(server, "exit");
    p = await ctx.newPage();
    await p.goto(url);
    await p.getByText(/Tentar abrir o Sabiá online/).waitFor();
    const clicar = (nome) =>
      p.getByRole("button", { name: nome }).first().click();
    await clicar("Ensaiar com a Pia");
    await p
      .locator("dialog[open]")
      .getByRole("button", { name: /Revisar agora · Francês/ })
      .click();
    await p.getByRole("textbox").fill("Pardon, vous pouvez répéter ?");
    await clicar("Comparar com um exemplo");
    await clicar(/Sim · revisar/);
    await p.getByText(/Próxima prática desta cena/).waitFor();
    await p.keyboard.press("Escape");
    const dados = await p.evaluate(async () => {
      const keys = await caches.keys();
      const urls = [];
      for (const k of keys)
        for (const req of await (await caches.open(k)).keys())
          urls.push(req.url);
      return {
        urls,
        code: localStorage.sabia_codigo,
        agenda: JSON.parse(localStorage["sabia:ensaio:1"]),
        api: await fetch("/api/sessao/recuperar", { method: "POST" }).then(
          () => true,
          () => false,
        ),
      };
    });
    assert.deepEqual(dados.urls, [url + "ensaio.html"]);
    assert.equal(dados.code, "SAB-TEST");
    assert(dados.agenda["2-0"] > Date.now());
    assert(!dados.api);
    await p.evaluate(() => localStorage.removeItem("sabia_codigo"));
    server = await iniciar();
    await p.getByText(/Tentar abrir o Sabiá online/).click();
    await p.getByText("Participar da pesquisa", { exact: true }).waitFor();
    console.log(
      "OK servidor desligado, revisão em francês, cache restrito, retorno online",
      engine.name(),
    );
  } finally {
    server.kill();
    await b?.close();
  }
})();
