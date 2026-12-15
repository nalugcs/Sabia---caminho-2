const { chromium } = require("playwright");
const { spawn } = require("node:child_process");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");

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
    browser = await chromium.launch({
      args: [
        "--use-fake-device-for-media-stream",
        "--use-fake-ui-for-media-stream",
      ],
    });
    for (const address of [
      pathToFileURL("dist-livre/index.html").href,
      pathToFileURL("lancamento/Sabia.html").href,
      "http://127.0.0.1:3341/",
    ]) {
      const page = await browser.newPage({
        viewport: { width: 375, height: 820 },
      });
      page.setDefaultTimeout(6000);
      const falhas = [];
      page.on("pageerror", (e) => falhas.push(e.message));
      await page.addInitScript(() => {
        const media = navigator.mediaDevices;
        const abrir = media.getUserMedia.bind(media);
        window.trilhas = [];
        media.getUserMedia = async (options) => {
          if (window.negar) throw new DOMException("Denied", "NotAllowedError");
          const fluxo = await abrir(options);
          window.trilhas.push(...fluxo.getTracks());
          return fluxo;
        };
      });
      await page.goto(address);
      const click = (t) =>
        page.getByRole("button", { name: t }).first().click();
      await click("Ensaiar com a Pia");
      await click("Na estação");
      await click("Could you say that again");
      await click("Mudar de cena");
      const requests = [];
      page.on("request", (r) => {
        if (r.url().startsWith("http")) requests.push(r.method());
      });
      await click("Falar");
      assert.equal(await page.evaluate(() => window.trilhas.length), 0);
      await page.evaluate(() => (window.negar = true));
      await click("Gravar minha resposta");
      await page.getByText(/Não consegui usar o microfone/).waitFor();
      await click("Escrever");
      await page.getByRole("textbox").fill("Can you say that again?");
      await click("Falar");
      await page.evaluate(() => (window.negar = false));
      await click("Gravar minha resposta");
      await page.getByText("Parar · 1 s").waitFor();
      await click("Parar ·");
      const audio = page.locator("audio");
      await audio.waitFor();
      assert(
        await audio.evaluate(async (a) => {
          await a.play();
          a.pause();
          return a.src.startsWith("blob:");
        }),
      );
      await click("Comparar com um exemplo");
      await audio.waitFor();
      const urlAnterior = await audio.getAttribute("src");
      await click("Tentar de novo");
      await click("Voltar à primeira");
      await click("Tentar de novo");
      await page.evaluate(() => (window.negar = true));
      await click("Gravar segunda tentativa");
      await page.getByText(/Não consegui usar o microfone/).waitFor();
      assert.equal(await audio.getAttribute("src"), urlAnterior);
      await page.evaluate(() => (window.negar = false));
      const gravarSegunda = async () => {
        await click("Gravar segunda tentativa");
        await page.getByText("Parar · 1 s").waitFor();
        await click("Parar ·");
        await audio.nth(1).waitFor();
        await click("Comparar com um exemplo");
        assert.equal(await audio.first().getAttribute("src"), urlAnterior);
        assert(
          await audio.evaluateAll(async ([a, b]) => {
            await a.play();
            await b.play();
            const ok = a.paused && !b.paused && a.src !== b.src;
            b.pause();
            return ok;
          }),
        );
        return audio.nth(1).getAttribute("src");
      };
      const descartada = await gravarSegunda();
      await click("Descartar só");
      assert.equal(await audio.getAttribute("src"), urlAnterior);
      const revogada = async (url) =>
        page.waitForFunction(
          async (u) =>
            fetch(u).then(
              () => false,
              () => true,
            ),
          url,
        );
      await revogada(descartada);
      await click("Tentar de novo");
      const segunda = await gravarSegunda();
      await click("Continuar a conversa");
      await revogada(segunda);
      await page.getByText("Mais uma fala", { exact: true }).waitFor();
      assert.equal(await audio.count(), 0);
      assert(
        await page.evaluate(
          () =>
            window.trilhas.length === 3 &&
            window.trilhas[0].readyState === "ended",
        ),
      );
      assert(
        await page.evaluate(
          async (url) =>
            fetch(url).then(
              () => false,
              () => true,
            ),
          urlAnterior,
        ),
      );
      await click("Gravar minha resposta");
      await page.getByText("Parar · 1 s").waitFor();
      await click("Parar ·");
      await audio.waitFor();
      await click("Comparar com um exemplo");
      await click("Apagar gravação");
      await page.waitForFunction(() =>
        window.trilhas.every((t) => t.readyState === "ended"),
      );
      assert.equal(await audio.count(), 0);
      await click("Gravar minha resposta");
      await page.getByText("Parar · 1 s").waitFor();
      await page.keyboard.press("Escape");
      await page.waitForFunction(
        () =>
          window.trilhas.length === 5 &&
          window.trilhas.every((t) => t.readyState === "ended"),
      );
      assert.deepEqual(falhas, []);
      assert.deepEqual(requests, []);
      console.log(
        "OK",
        address,
        "negação, reprodução, exclusão e interrupção com áudio simulado.",
      );
      await page.close();
    }
  } finally {
    server.kill();
    await browser?.close();
  }
})();
