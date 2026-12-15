const { chromium } = require("playwright");
const { spawn } = require("node:child_process");
const assert = require("node:assert/strict");

(async () => {
  const server = spawn(process.execPath, [".next/standalone/server.js"], {
    env: {
      PATH: process.env.PATH,
      HOSTNAME: "127.0.0.1",
      PORT: "3341",
      GOOGLE_API_KEY: "",
      GROQ_API_KEY: "",
      DATABASE_URL: "postgresql://127.0.0.1:1/test",
    },
    stdio: "inherit",
  });
  let browser;
  try {
    for (let i = 0; i < 100; i++) {
      if (server.exitCode !== null)
        throw Error("Falha ao iniciar servidor de teste");
      if (
        await fetch("http://127.0.0.1:3341/api").then(
          (r) => r.ok,
          () => false,
        )
      )
        break;
      await new Promise((r) => setTimeout(r, 100));
    }
    browser = await chromium.launch();
    const p = await browser.newPage({ viewport: { width: 320, height: 568 } });
    p.setDefaultTimeout(3000);
    await p.goto("http://127.0.0.1:3341/");
    await p.getByText("Ensaiar com a Pia").waitFor();
    await p.addScriptTag({ path: require.resolve("axe-core/axe.min.js") });
    let falhas = 0;
    for (const nome of [
      "",
      "Já tenho um código",
      "Voltar ao início",
      "Participar da pesquisa",
      "Continuar cadastro",
    ]) {
      if (nome === "Continuar cadastro") await p.getByRole("checkbox").click();
      if (nome) await p.getByText(nome, { exact: false }).first().click();
      const dados = await p.evaluate(async () => {
        const r = await window.axe.run(document, {
          runOnly: {
            type: "tag",
            values: [
              "wcag2a",
              "wcag2aa",
              "wcag21a",
              "wcag21aa",
              "wcag22aa",
              "best-practice",
            ],
          },
        });
        return [
          document.activeElement.tagName,
          document.documentElement.scrollWidth - innerWidth,
          r.violations.map((v) => [
            v.id,
            v.nodes.map((n) => n.html.slice(0, 90)),
          ]),
        ];
      });
      if (nome === "Voltar ao início")
        await p.getByRole("button", { name: "Fechar aviso" }).click();
      console.log(nome, JSON.stringify(dados));
      if (nome) assert.equal(dados[0], "H1");
      if (nome === "Já tenho um código") {
        await p.route("**/api/sessao/recuperar", (r) =>
          r.fulfill({
            status: 503,
            json: { erro: "Serviço temporariamente indisponível" },
          }),
        );
        const campo = p.getByLabel("Código de participante");
        await campo.fill("sab-abcd");
        await campo.press("Enter");
        await p
          .getByText("Serviço temporariamente indisponível")
          .first()
          .waitFor();
        assert.equal(await campo.inputValue(), "SAB-ABCD");
        assert.equal(await p.getByText("Código não encontrado").count(), 0);
      }
      falhas += dados[2].length + Number(dados[1] > 0);
    }
    assert.equal(falhas, 0);
    const code = "SAB-ABCDEFGHJKLM";
    await p.route("**/api/registro", (r) => r.fulfill({ json: { code } }));
    await p.fill("#nome", "Aluno");
    await p.fill("#sobrenome", "Teste");
    await p.fill("#idade", "24");
    await p.click("#nivel");
    await p.getByRole("option").first().click();
    await p.getByRole("radio").first().click();
    await p.getByText("Criar meu código").click();
    await p.getByText(code, { exact: true }).waitFor();
    assert.equal(
      await p.getByRole("button", { name: /Compartilhar/ }).count(),
      0,
    );
    await p.evaluate(() =>
      Object.defineProperty(navigator, "clipboard", {
        value: {
          writeText: async (text) => {
            if (!window.autorizar) throw Error();
            window.copia = text;
          },
        },
      }),
    );
    const copy = p.getByRole("button", { name: "Copiar código" });
    await copy.click();
    await p.getByText(/Cópia bloqueada/).waitFor();
    assert.equal(await p.getByText(/Copiado!/).count(), 0);
    await p.evaluate(() => (window.autorizar = true));
    await copy.click();
    await p.getByText(/Copiado!/).waitFor();
    assert.equal(await p.evaluate(() => window.copia), code);
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    console.log("OK cópia recusada e autorizada, sem compartilhamento");
  } finally {
    server.kill();
    await browser?.close();
  }
})();
