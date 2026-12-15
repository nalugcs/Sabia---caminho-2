const http = require("node:http"),
  fs = require("node:fs"),
  assert = require("node:assert/strict");
const engine = require("playwright")[process.argv[2] || "chromium"];
(async () => {
  const b = await engine.launch();
  try {
    for (const prefix of ["/", "/idiomas/"]) {
      const acessos = [];
      const arquivos = [
        "index.html",
        "manifest.webmanifest",
        "sw.js",
        ...[180, 192, 512].map((n) => "icons/icon-" + n + ".png"),
      ];
      const server = http.createServer((req, res) => {
        const nome = req.url.slice(prefix.length) || "index.html";
        acessos.push(req.method + " " + req.url);
        if (!req.url.startsWith(prefix) || !arquivos.includes(nome)) {
          res.writeHead(404);
          res.end();
          return;
        }
        res.setHeader(
          "Content-Type",
          {
            html: "text/html",
            js: "application/javascript",
            webmanifest: "application/manifest+json",
            png: "image/png",
          }[nome.split(".").pop()],
        );
        res.end(fs.readFileSync("dist-livre/" + nome));
      });
      await new Promise((r) => server.listen(0, "127.0.0.1", r));
      const url = "http://127.0.0.1:" + server.address().port + prefix;
      const ctx = await b.newContext({
        viewport: { width: 360, height: 800 },
        reducedMotion: "reduce",
      });
      const erros = [];
      ctx.on("request", (req) => {
        if (!req.url().startsWith(url) || req.method() !== "GET")
          erros.push(req.url());
      });
      ctx.setDefaultTimeout(5000);
      try {
        let p = await ctx.newPage();
        await p.goto(url);
        await p.getByText("Disponível offline", { exact: true }).waitFor();
        await p.waitForFunction(() => !!navigator.serviceWorker.controller);
        const acessibilidade = async () => {
          await p.addScriptTag({
            path: require.resolve("axe-core/axe.min.js"),
          });
          const v = await p.evaluate(async () =>
            (
              await window.axe.run({
                runOnly: {
                  type: "tag",
                  values: [
                    "wcag2a",
                    "wcag2aa",
                    "wcag21a",
                    "wcag21aa",
                    "wcag22aa",
                  ],
                },
              })
            ).violations.map((x) => [x.id, x.nodes.map((n) => n.target)]),
          );
          assert.deepEqual(v, []);
        };
        await acessibilidade();
        if (prefix === "/") {
          await p.screenshot({ path: "/tmp/livre-360.png", fullPage: true });
          await p.setViewportSize({ width: 1280, height: 850 });
          await p.screenshot({ path: "/tmp/livre-1280.png", fullPage: true });
        }
        await p.setViewportSize({ width: 320, height: 660 });
        assert(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        );
        const click = (name) => p.getByRole("button", { name }).first().click();
        if (prefix === "/" && process.argv.includes("--desafio")) {
          const d = p.locator("dialog[open]");
          const inicio = await p.evaluate(() => JSON.stringify(localStorage));
          for (const [l, lang] of ["en-US", "es-ES", "fr-FR"].entries()) {
            for (const serie of "ABC") {
              await click("Abrir desafio");
              await d.getByRole("combobox").selectOption(String(l));
              await click("Série " + serie);
              await click("Começar sem pistas");
              for (let j = 0; j < 3; j++) {
                assert.equal(
                  await d.locator("blockquote").getAttribute("lang"),
                  lang,
                );
                assert.equal(await d.getByText("Pedir dica").count(), 0);
                assert.equal(await d.getByText(/Uma possibilidade/).count(), 0);
                assert(
                  await d
                    .getByRole("button", { name: /Comparar/ })
                    .isDisabled(),
                );
                assert(
                  await d.evaluate((el) => el.scrollWidth <= el.clientWidth),
                );
                if (l === 0 && serie === "A" && j === 0) await acessibilidade();
                await d.getByRole("textbox").fill("Resposta privada");
                await click("Comparar com");
                await d.getByText(/Uma possibilidade/).waitFor();
                await click(
                  j === 0 ? "Quero praticar mais" : "Consegui transmitir",
                );
              }
              await d.getByText("Sua autoavaliação").waitFor();
              await click(/Ensaiar ·/);
              await p.locator("dialog[open] button.bg-white").first().waitFor();
              assert.equal(
                await p
                  .locator("dialog[open] button.bg-white")
                  .first()
                  .getAttribute("lang"),
                lang,
              );
              await p.keyboard.press("Escape");
            }
          }
          await click("Abrir desafio");
          await click("Começar sem pistas");
          for (let i = 0; i < 3; i++) await click(/Travei/);
          assert.equal(await d.getByText("Pulei esta situação").count(), 3);
          await click("Concluir desafio");
          assert.equal(
            await p.evaluate(() => JSON.stringify(localStorage)),
            inicio,
          );
          console.log("OK 27 desafios sem pistas, retomada no idioma e saltos");
        }
        await click("Ajuda e privacidade");
        await acessibilidade();
        await p.getByText("Créditos e licenças").click();
        await p
          .getByText(/SIL OPEN FONT LICENSE/)
          .first()
          .waitFor();
        assert(
          await p
            .locator("dialog[open]")
            .evaluate((el) => el.scrollWidth <= el.clientWidth),
        );
        const fontes = await p.evaluate(async () => {
          await document.fonts.ready;
          return Array.from(document.fonts).map((f) => [f.family, f.status]);
        });
        for (const nome of ["Inter", "Fraunces"])
          assert(
            fontes.some(
              ([familia, status]) => familia === nome && status === "loaded",
            ),
          );
        await click("Fechar ajuda");
        await click("Francês");
        await click("Na estação");
        await click(/Vous pouvez répéter/);
        await click("Mudar de cena");
        await p.getByRole("textbox").fill("Pouvez-vous répéter ?");
        await click("Comparar com");
        await click(/Ainda não/);
        await p.keyboard.press("Escape");
        await p.getByRole("heading", { name: "Sua agenda" }).waitFor();
        await p.getByText("Francês · 1 de 3 cenas ensaiadas").waitFor();
        await click("Começar · Francês · Na cafeteria");
        await p.getByRole("heading", { name: /Na cafeteria/ }).waitFor();
        await p.keyboard.press("Escape");
        await p.getByRole("button", { name: "Espanhol", exact: true }).click();
        await p.getByText("Espanhol · 0 de 3 cenas ensaiadas").waitFor();
        await p
          .getByText(/Minha sugestão em espanhol/)
          .first()
          .waitFor();
        await acessibilidade();
        await p.evaluate(() => {
          const k = "sabia:ensaio:1";
          const a = JSON.parse(localStorage[k]);
          a["2-0"] = Date.now() - 1000;
          localStorage[k] = JSON.stringify(a);
        });
        await p.evaluate(() =>
          localStorage.setItem("sabia_codigo", "NAO_EXPORTAR"),
        );
        await p.reload();
        await p.getByText("Na estação · Francês").waitFor();
        await click("Transferir agenda");
        await acessibilidade();
        const espera = p.waitForEvent("download");
        await click("Baixar cópia");
        const download = await espera;
        const buffer = fs.readFileSync(await download.path());
        assert.equal(download.suggestedFilename(), "Sabia-Agenda.json");
        assert(!buffer.toString().includes("NAO_EXPORTAR"));
        assert(!buffer.toString().includes("Pouvez"));
        const destino = await b.newContext({
          viewport: { width: 320, height: 630 },
        });
        destino.setDefaultTimeout(5000);
        try {
          const outra = await destino.newPage();
          await outra.goto(url);
          await outra
            .getByText("Disponível offline", { exact: true })
            .waitFor();
          await outra.evaluate(() =>
            localStorage.setItem(
              "sabia:ensaio:1",
              JSON.stringify({ "1-2": 100 }),
            ),
          );
          await outra.reload();
          const tocar = (nome) =>
            outra.getByRole("button", { name: nome, exact: true }).click();
          await tocar("Transferir agenda");
          const input = outra.locator("input[type=file]");
          const arquivo = (buffer) =>
            input.setInputFiles({
              name: "agenda.json",
              mimeType: "application/json",
              buffer,
            });
          await arquivo(Buffer.from("{"));
          await outra.getByText(/Arquivo inválido/).waitFor();
          await arquivo(buffer);
          const dados = () =>
            outra.evaluate(() => JSON.parse(localStorage["sabia:ensaio:1"]));
          await outra.getByText("Adicionar 1 revisão").waitFor();
          assert.deepEqual(await dados(), { "1-2": 100 });
          assert(
            await outra
              .locator("dialog[open]")
              .evaluate((e) => e.scrollWidth <= e.clientWidth),
          );
          await tocar("Adicionar 1 revisão");
          await outra.getByText(/Agenda atualizada/).waitFor();
          assert.deepEqual(await dados(), {
            "1-2": 100,
            ...(await p.evaluate(() =>
              JSON.parse(localStorage["sabia:ensaio:1"]),
            )),
          });
          await arquivo(buffer);
          await outra.getByText(/Já presentes neste aparelho/).waitFor();
          assert.equal(await outra.getByText(/Adicionar 1 revisão/).count(), 0);
          await tocar("Fechar");
          await outra.getByText("Na estação · Francês").waitFor();
          await outra
            .getByRole("button", { name: /Revisar agora/ })
            .last()
            .click();
          await outra.getByRole("heading", { name: /Na recepção/ }).waitFor();
          console.log(
            "OK cópia entre perfis isolados, validação e reimportação",
          );
        } finally {
          await destino.close();
        }
        await p.close();
        server.close();
        server.closeAllConnections();
        p = await ctx.newPage();
        await p.goto(url);
        await p.getByText("Na estação · Francês").waitFor();
        await acessibilidade();
        await click("Revisar agora");
        await p.getByRole("heading", { name: /Na recepção/ }).waitFor();
        await p.keyboard.press("Escape");
        await click("Ensaiar com a Pia");
        await click("Limpar revisões");
        await p.keyboard.press("Escape");
        await p.getByRole("heading", { name: "Escolha uma cena" }).waitFor();
        assert.deepEqual(erros, []);
        assert(
          acessos.every((a) => a.startsWith("GET ") && !a.includes("/api/")),
        );
        console.log(
          "OK",
          engine.name(),
          prefix,
          "agenda, ajuda, offline, limpeza, axe, requisições locais",
        );
      } finally {
        await ctx.close();
        if (server.listening) server.close();
      }
    }
  } finally {
    await b.close();
  }
})();
