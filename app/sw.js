// Guarda as telas do app para abrir sem internet. Busca e fichas de livros sempre vão pela rede.
const CACHE = "marcapagina-__VERSAO__";
const ARQUIVOS = [
  "./", "./index.html", "./styles.css", "./app.js", "./isbn.js", "./conta.js", "./config.js", "./vendor/supabase-2.121.0.js", "./manifest.webmanifest",
  "./icons/icon-v1.svg", "./icons/icon-192-v1.png", "./icons/favicon-32-v1.png", "./icons/apple-touch-icon-v1.png"
];

self.addEventListener("install", (e) => {
  // cache "reload" pega os arquivos novos do servidor, e não uma cópia velha guardada pelo navegador.
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARQUIVOS.map((u) => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((nomes) => Promise.all(nomes.filter((n) => n.startsWith("marcapagina-") && n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== self.location.origin) return;
  if (e.request.mode === "navigate") {
    e.respondWith(fetch(e.request).catch(() => caches.match("./index.html")));
    return;
  }
  e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request)));
});
