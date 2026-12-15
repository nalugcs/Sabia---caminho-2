import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
const result = await Bun.build({
  entrypoints: ["demo/index.tsx"],
  target: "browser",
  minify: true,
  define: { "process.env.NODE_ENV": '"production"' },
});
if (!result.success) throw result.logs;
const js = await result.outputs[0].text();
const creditos = readFileSync("demo/creditos.txt", "utf8")
  .replaceAll("&", "&amp;")
  .replaceAll("<", "&lt;");
const from = resolve("src/app/globals.css");
const { css } = await postcss([tailwind()]).process(
  readFileSync(from, "utf8"),
  { from },
);
mkdirSync("lancamento", { recursive: true });
const fonts = ["Fraunces", "Inter"]
  .map(
    (f) =>
      "@font-face{font-family:" +
      f +
      ";font-weight:100 900;src:url(data:font/woff2;base64," +
      readFileSync("demo/fonts/" + f + ".woff2").toString("base64") +
      ")}",
  )
  .join("");
writeFileSync(
  "lancamento/Sabia.html",
  `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sabiá · Ensaio</title><style>${css}${fonts}:root{--font-inter:Inter;--font-fraunces:Fraunces}body{font-family:Inter,sans-serif}</style><div id="app"></div><script>${js.replaceAll("</script", "<\\/script")}</script><template id="creditos">${creditos}</template></html>`,
);
