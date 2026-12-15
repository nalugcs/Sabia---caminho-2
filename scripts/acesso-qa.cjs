const assert = require("node:assert/strict");
const engine = require("playwright")[process.argv[2] || "chromium"];
(async () => {
  const b = await engine.launch();
  try {
    const p = await b.newPage({
      viewport: { width: 320, height: 568 },
      reducedMotion: "reduce",
    });
    await p.goto(
      require("node:url").pathToFileURL("lancamento/Sabia.html").href,
    );
    await p.addScriptTag({ path: require.resolve("axe-core/axe.min.js") });
    const key = (k) =>
      p.keyboard.press(
        k === "Tab" && engine.name() === "webkit" ? "Alt+Tab" : k,
      );
    const d = p.locator("dialog[open]");
    let falhas = 0;
    async function verificar(nome) {
      const dados = await p.evaluate(async () => {
        const alvo =
          document.querySelector("dialog[open]") || document.documentElement;
        const tag = document.activeElement.tagName;
        const r = await window.axe.run(document, {
          runOnly: {
            type: "tag",
            values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
          },
        });
        return [
          tag,
          alvo.scrollWidth - alvo.clientWidth,
          r.violations.map((v) => [
            v.id,
            v.nodes.map((n) => n.html.slice(0, 95)),
          ]),
        ];
      });
      if (!["Início", "Menu", "Voz"].includes(nome))
        assert.equal(dados[0], "H2", nome);
      console.log(nome, JSON.stringify(dados));
      falhas += dados[2].length + Number(dados[1] > 0);
    }
    async function ativar(nome) {
      for (let i = 0; i < 25; i++) {
        if (
          await p.evaluate(
            (n) =>
              document.activeElement.tagName === "BUTTON" &&
              document.activeElement.textContent.includes(n),
            nome,
          )
        ) {
          await key("Enter");
          return;
        }
        await key("Tab");
      }
      throw Error(nome);
    }
    await verificar("Início");
    await ativar("Ensaiar com a Pia");
    await verificar("Menu");
    await ativar("Na estação");
    await verificar("Cena");
    const opts = await d.locator("button.bg-white").allTextContents();
    await ativar(opts[0]);
    await verificar("Correção");
    await ativar(opts[1]);
    await verificar("Acerto");
    await ativar("Mudar de cena");
    await verificar("Transferência");
    await ativar("Falar");
    await verificar("Voz");
    await ativar("Escrever");
    for (let i = 0; i < 20 && !(await d.locator("input:focus").count()); i++)
      await key("Tab");
    await p.keyboard.type("Can you repeat that?");
    await key("Enter");
    await verificar("Comparação");
    await ativar("Sim · revisar");
    await verificar("Fim");
    await key("Tab");
    await key("Escape");
    assert.equal(
      await p.locator("button:focus").textContent({ timeout: 1500 }),
      "Ensaiar com a Pia",
    );
    assert.equal(falhas, 0);
  } finally {
    await b.close();
  }
})();
