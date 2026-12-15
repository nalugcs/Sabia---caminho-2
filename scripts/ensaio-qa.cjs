const engine = require("playwright")[process.argv[2] || "chromium"],
  assert = require("assert");
(async () => {
  const b = await engine.launch();
  try {
    const p = await b.newPage({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      reducedMotion: "reduce",
    });
    p.setDefaultTimeout(5000);
    p.on("pageerror", (e) => console.error(e));
    const go = () =>
      p.goto(require("node:url").pathToFileURL("lancamento/Sabia.html").href);
    let requests = 0;
    await p.route(/^https?:/, (r) => {
      requests++;
      return r.abort();
    });
    await go();
    const click = (t) =>
      (t === "Ensaiar com a Pia" ? p : d)
        .getByText(t, { exact: true })
        .first()
        .click();
    const d = p.locator("dialog[open]");
    await click("Ensaiar com a Pia");
    await p.evaluate(() => document.fonts.ready);
    for (const [j, lang] of ["Inglês", "Espanhol", "Francês"].entries()) {
      await click(lang);
      for (let i = 0; i < 3; i++) {
        await d
          .locator("button")
          .filter({ hasText: ["Na estação", "Na cafeteria", "No trabalho"][i] })
          .click();
        await d
          .getByRole("button", { name: "Pia, mostrar ou esconder dica" })
          .click();
        await click("Voltar");
        await click("Pedir dica");
        await click("Voltar");
        const options = d.locator("button.bg-white");
        await options.nth(i % 2).click();
        await options.nth(1 - (i % 2)).click();
        await click("Mudar de cena →");
        await d.locator("input").fill("Sorry, could you say that again?");
        await click("Comparar com um exemplo");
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
        await click(
          i ? "Ainda não · revisar em 10 min" : "Sim · revisar em 24 h",
        );
        await click("Todas as cenas");
        assert((await d.locator("small").count()) === i + 1);
      }
    }
    await p.keyboard.press("Escape");
    assert.equal(requests, 0);
    await p.setViewportSize({ width: 320, height: 640 });
    await go();
    await click("Ensaiar com a Pia");
    assert((await d.locator("small").count()) === 3);
    assert(await d.evaluate((e) => e.scrollWidth <= e.clientWidth));
    await click("Limpar revisões");
    assert((await d.locator("small").count()) === 0);
    console.log(
      "OK 9 cenas, pistas, revisão, limpeza, 320px, sem requisições externas",
    );
  } finally {
    await b.close();
  }
})();
