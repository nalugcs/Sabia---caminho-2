const assert = require("node:assert/strict"),
  { pathToFileURL } = require("node:url"),
  fs = require("node:fs");
(async () => {
  for (const engine of ["chromium", "webkit"]) {
    const b = await require("playwright")[engine].launch();
    try {
      const p = await b.newPage({ viewport: { width: 320, height: 700 } });
      p.setDefaultTimeout(4000);
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      p.on("request", (r) => {
        if (/^https?:/.test(r.url())) errors.push(r.url());
      });
      p.on("dialog", (d) => d.accept());
      await p.goto(pathToFileURL("producao/Piloto.html").href);
      const text = () => p.locator("#report").innerText(),
        set = (k, v) => p.locator("#" + k).selectOption(v),
        click = (k) => p.locator("#" + k).click();
      async function score(items) {
        for (const [i, x] of items.entries())
          for (const [j, k] of ["o", "a", "v"].entries())
            await set(k + i, x[j]);
        await click("save");
      }
      await click("save");
      assert.match(await p.innerText("#msg"), /Confira/);
      await score(["DNN", "ISN", "ASN"]);
      assert.match(await text(), /1 de 3 \(33%\)/);
      await set("visit", { index: 2 });
      assert.equal(await p.innerText("#series"), "Série C");
      await p.fill("#hours", "336");
      await score(["ISN", "T-N", "ISS"]);
      assert.match(await text(), /2 de 2 \(100%\)/);
      assert.match(await text(), /Início · 0 de 1. Dia 14 · 1 de 1/);
      assert.equal((await text()).match(/Sem pares válidos/g).length, 2);
      await set("visit", { index: 1 });
      await p.fill("#hours", "400");
      await score(["ISN", "ISN", "ISN"]);
      assert.match(await p.innerText("#msg"), /Confira/);
      await set("who", "");
      await set("mode", { index: 1 });
      await score(["P-N", "T-N", "DNN"]);
      assert.match(await text(), /1 de 2 presentes/);
      assert.match(await text(), /1 de 5 \(20%\)/);
      await set("visit", { index: 2 });
      await click("absent");
      assert.match(await text(), /Ausências · 1. Pendentes · 0/);
      const original = await text();
      assert(
        await p.evaluate(() => document.documentElement.scrollWidth <= 320),
      );
      const download = p.waitForEvent("download");
      await click("download");
      const buffer = fs.readFileSync(await (await download).path());
      const send = async (buffer) =>
        p.setInputFiles("#file", {
          name: "teste.json",
          mimeType: "application/json",
          buffer,
        });
      const bad = JSON.parse(buffer);
      bad.data.push(bad.data[0]);
      await send(Buffer.from(JSON.stringify(bad)));
      await p.getByText(/Cópia inválida/).waitFor();
      assert.equal(await text(), original);
      await click("remove");
      assert.notEqual(await text(), original);
      await send(buffer);
      await p.getByText(/Cópia carregada/).waitFor();
      assert.equal(await text(), original);
      assert.equal(await p.evaluate(() => localStorage.length), 0);
      assert.deepEqual(errors, []);
      console.log(
        engine,
        "OK piloto, pares, exclusões, cópia, ausência e 320px",
      );
    } finally {
      await b.close();
    }
  }
})();
