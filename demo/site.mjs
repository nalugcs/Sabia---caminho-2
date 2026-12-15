import { mkdirSync, readFileSync, writeFileSync, copyFileSync } from "node:fs";
import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";
import { resolve } from "node:path";
const tcc = process.argv.includes("--tcc");
const destino = tcc ? "public/" : "dist-livre/";
const leitura = (f) => readFileSync(f, "utf8");
mkdirSync(destino + "icons", { recursive: true });
const creditos = readFileSync("demo/creditos.txt", "utf8")
  .replaceAll("&", "&amp;")
  .replaceAll("<", "&lt;");
const from = resolve("src/app/globals.css");
const { css } = await postcss([tailwind()]).process(leitura(from), { from });
const fonte = ["Inter", "Fraunces"]
  .map(
    (f) =>
      "@font-face{font-family:" +
      f +
      ";font-weight:100 900;src:url(data:font/woff2;base64," +
      readFileSync("demo/fonts/" + f + ".woff2").toString("base64") +
      ")}",
  )
  .join("");
const build = await Bun.build({
  entrypoints: ["demo/site.tsx"],
  target: "browser",
  minify: true,
  define: {
    "process.env.SABIA_TCC": JSON.stringify(tcc ? "1" : "0"),
    "process.env.NODE_ENV": '"production"',
  },
});
if (!build.success) throw build.logs;
const js = (await build.outputs[0].text()).replaceAll("</script", "<\\/script");
const html =
  '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#243d2c"><meta name="description" content="Treine situações de conversa com a Pia em inglês, espanhol e francês. Sem cadastro."><title>Sabiá · A conversa continua</title><link rel="manifest" href="./manifest.webmanifest"><link rel="icon" href="./icons/icon-192.png"><link rel="apple-touch-icon" href="./icons/icon-180.png"><style>' +
  css +
  fonte +
  ':root{--font-inter:Inter;--font-fraunces:Fraunces}body{font-family:Inter,sans-serif}button{cursor:pointer}</style></head><body><div id="app"></div><noscript>Ative o JavaScript para praticar com a Pia.</noscript><script>' +
  js +
  "</script><template id=creditos>" +
  creditos +
  "</template></body></html>";
if (tcc) {
  const hash = new Bun.CryptoHasher("sha256").update(html).digest("hex");
  writeFileSync(destino + "ensaio.html", html);
  writeFileSync(
    destino + "sabia-sw.js",
    leitura("demo/offline.js").replace("__SHA256__", hash),
  );
  process.exit(0);
}
const manifest = JSON.parse(leitura("public/manifest.webmanifest"));
Object.assign(manifest, {
  name: "Sabiá · A conversa continua",
  description: "Pratique conversas com a Pia em inglês, espanhol e francês.",
  start_url: "./",
  id: "./",
  scope: "./",
  orientation: "any",
});
for (const icon of manifest.icons) icon.src = "." + icon.src;
for (const n of [180, 192, 512])
  copyFileSync(
    "public/icons/icon-" + n + ".png",
    destino + "icons/icon-" + n + ".png",
  );
writeFileSync(
  destino + "manifest.webmanifest",
  JSON.stringify(manifest, null, 2),
);
writeFileSync(destino + "index.html", html);
const hash = new Bun.CryptoHasher("sha256").update(html).digest("hex");
const worker = leitura("demo/offline.js")
  .replace("__SHA256__", hash)
  .replace(
    '"sabia-ensaio-v1-"',
    '"sabia-livre-v1-"+encodeURIComponent(new URL(self.registration.scope).pathname)+"-"',
  )
  .replace('"/ensaio.html"', "self.registration.scope")
  .replace(
    '["/", arquivo]',
    '[new URL(arquivo).pathname, new URL("index.html",arquivo).pathname]',
  );
if (worker.includes("ensaio.html") || worker.includes('["/", arquivo]'))
  throw Error("Escopo incorreto");
writeFileSync(destino + "sw.js", worker);
