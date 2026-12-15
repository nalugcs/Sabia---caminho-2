const assert = require("node:assert/strict");
(async () => {
  const b = await require("playwright")[process.argv[2] || "chromium"].launch();
  try {
    const p = await b.newPage({
      viewport: { width: 320, height: 568 },
      reducedMotion: "reduce",
    });
    p.setDefaultTimeout(3000);
    const chave = "sabia:ensaio:1";
    await p.clock.install({ time: new Date("2026-01-01T12:00:00Z") });
    await p.goto(
      require("node:url").pathToFileURL("lancamento/Sabia.html").href,
    );
    const agenda = await p.evaluate((k) => {
      const dados = {};
      for (let i = 0; i < 9; i++)
        dados[Math.floor(i / 3) + "-" + (i % 3)] = Date.now() - 9000 + i;
      localStorage.setItem(k, JSON.stringify(dados));
      return dados;
    }, chave);
    const abrir = async () => {
      await p.reload();
      await p.getByText("Ensaiar com a Pia", { exact: true }).click();
    };
    const d = p.locator("dialog[open]");
    const clicar = (nome) =>
      d.getByRole("button", { name: nome }).first().click();
    const locais = new Set();
    for (let r = 0; r < 2; r++) {
      await abrir();
      for (let i = 0; i < 9; i++) {
        await clicar(
          new RegExp(
            (i ? "Próxima revisão" : "Revisar agora") +
              " · " +
              ["Inglês", "Espanhol", "Francês"][Math.floor(i / 3)],
          ),
        );
        await d.locator("input").waitFor();
        locais.add(await d.locator("h2").innerText());
        assert.equal(await d.locator("button.bg-white").count(), 0);
        assert(await d.evaluate((e) => e.scrollWidth <= e.clientWidth));
        await d.locator("input").fill("RESPOSTA PRIVADA");
        await clicar(/Comparar com/);
        if (process.argv.includes("--extra")) {
          const botao = (nome) =>
            d.getByRole("button", { name: nome }).first().click();
          const campo = d.getByRole("textbox");
          await botao(/Editar minha resposta/);
          assert((await campo.inputValue()).length > 0);
          await campo.fill("RESPOSTA REFORMULADA");
          await botao(/Comparar com/);
          await d.getByText("RESPOSTA REFORMULADA").waitFor();
          await botao(/Continuar a conversa/);
          assert.equal(await campo.inputValue(), "");
          await botao("Pedir dica");
          await d.getByText("Como começar?").click();
          const ponta = d.locator("details[open] span[lang]");
          assert((await ponta.innerText()).endsWith("…"));
          assert(await d.evaluate((e) => e.scrollWidth <= e.clientWidth));
          await campo.fill("RESPOSTA EXTRA");
          await botao(/Comparar com/);
          assert.equal(await d.getByText(/Continuar a conversa/).count(), 0);
          await d.getByText(/até o fim/).waitFor();
        }
        await clicar(r ? /Sim · revisar em 3 dias/ : /Sim · revisar em 24 h/);
        await d.getByText(/Próxima prática desta cena/).waitFor();
        const raw = await p.evaluate((k) => localStorage.getItem(k), chave);
        assert(!raw.includes("RESPOSTA"));
        assert(
          JSON.parse(raw)[Object.keys(agenda)[i]] >
            (await p.evaluate(() => Date.now())),
        );
      }
      assert.equal(await d.getByText(/Próxima revisão/).count(), 0);
      await p.clock.fastForward(86410000);
    }
    assert.equal(locais.size, 6);
    console.log("OK 18 revisões, fila multilíngue, recarga e avanço de tempo");
  } finally {
    await b.close();
  }
})();
