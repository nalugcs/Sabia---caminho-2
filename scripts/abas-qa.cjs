const assert = require("node:assert/strict");
(async () => {
  const b = await require("playwright")[process.argv[2] || "chromium"].launch();
  try {
    const ctx = await b.newContext({ serviceWorkers: "block" });
    ctx.setDefaultTimeout(5000);
    await ctx.route("**/*", (r) =>
      r.fulfill({ path: "dist-livre/index.html", contentType: "text/html" }),
    );
    const url = "http://localhost/";
    const a = await ctx.newPage(),
      c = await ctx.newPage();
    await a.goto(url);
    const inicial = { "0-0": 100, "nivel0-0": 2, "vez0-0": 1 };
    await a.evaluate(
      (x) => (localStorage["sabia:ensaio:1"] = JSON.stringify(x)),
      inicial,
    );
    const ler = () =>
      a.evaluate(() => JSON.parse(localStorage["sabia:ensaio:1"] || "{}"));
    const clicar = (p, name) => p.getByRole("button", { name }).first().click();
    const responder = async (p) => {
      await p.getByRole("textbox").fill("Could you repeat that?");
      await clicar(p, /Comparar com/);
    };
    const abrir = async (p) => {
      await p.goto(url);
      await clicar(p, /Revisar agora · Inglês/);
      await responder(p);
    };
    await Promise.all([abrir(a), abrir(c)]);
    await Promise.all([a, c].map((p) => clicar(p, /Sim · revisar em 7 dias/)));
    await Promise.all(
      [a, c].map((p) => p.getByText("Recomeçar com alternativas").waitFor()),
    );
    assert.equal(
      (await a.getByText(/agenda mudou em outra/).count()) +
        (await c.getByText(/agenda mudou em outra/).count()),
      1,
    );
    const novo = await ler();
    assert.equal(novo["vez0-0"], 0);
    assert(novo["0-0"] > Date.now() + 6 * 86400000);
    await clicar(a, /Recomeçar com alternativas/);
    await clicar(a, /Could you say that again/);
    await clicar(a, /Mudar de cena/);
    await responder(a);
    await clicar(a, /Sim · manter/);
    await a.getByText(/Próxima prática desta cena/).waitFor();
    assert.deepEqual(await ler(), novo);
    await a.evaluate(
      (x) => (localStorage["sabia:ensaio:1"] = JSON.stringify(x)),
      inicial,
    );
    await abrir(a);
    await c.evaluate(() => localStorage.removeItem("sabia:ensaio:1"));
    await clicar(a, /Ainda não/);
    await a.getByText(/agenda mudou em outra/).waitFor();
    assert.deepEqual(await ler(), {});
    console.log("OK duas abas, prática extra e exclusão", process.argv[2]);
  } finally {
    await b.close();
  }
})();
