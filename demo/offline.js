// O build substitui a assinatura pelo SHA-256 do ensaio autocontido.
const assinatura = "__SHA256__";
const prefixo = "sabia-ensaio-v1-";
const nome = prefixo + assinatura;
const arquivo = "/ensaio.html";
self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const response = await fetch(arquivo, {
        cache: "no-store",
        credentials: "omit",
        redirect: "error",
      });
      if (
        !response.ok ||
        !response.headers.get("content-type")?.includes("text/html")
      )
        throw Error("Ensaio indisponível");
      const bytes = await response.clone().arrayBuffer();
      const hash = await crypto.subtle.digest("SHA-256", bytes);
      if (
        Array.from(new Uint8Array(hash), (n) =>
          n.toString(16).padStart(2, "0"),
        ).join("") !== assinatura
      )
        throw Error("Versão incompatível");
      await (await caches.open(nome)).put(arquivo, response);
      await self.skipWaiting();
    })(),
  );
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith(prefixo) && key !== nome) await caches.delete(key);
      await self.clients.claim();
    })(),
  );
});
self.addEventListener("fetch", (event) => {
  const r = event.request;
  if (r.method !== "GET" || r.mode !== "navigate") return;
  const url = new URL(r.url);
  if (
    url.origin !== self.location.origin ||
    !["/", arquivo].includes(url.pathname)
  )
    return;
  event.respondWith(
    fetch(r).catch(async (error) => {
      const local = await caches.match(arquivo, { cacheName: nome });
      if (local) return local;
      throw error;
    }),
  );
});
