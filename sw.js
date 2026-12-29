/* App Fitness · Service Worker
   - Guarda o "esqueleto" do app para abrir offline.
   - Página (index.html): busca na rede primeiro e usa o cache se estiver sem internet.
   - Arquivos do próprio site, fontes, PDF e SDK do Firebase: cache com atualização em segundo plano.
   - Dados do Firestore/Auth NÃO passam por aqui (o próprio Firebase cuida do modo offline).
   Ao mudar o app, aumente a versão abaixo para forçar a atualização. */
const VERSAO = "app-fitness-v1";
const SHELL = [
  "./",
  "./index.html",
  "./manifest.json",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/apple-touch-icon.png"
];
const EXTERNOS = ["fonts.googleapis.com", "fonts.gstatic.com", "cdnjs.cloudflare.com", "www.gstatic.com"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSAO).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== VERSAO).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Navegação: rede primeiro, cache se offline
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req)
        .then(r => { const c = r.clone(); caches.open(VERSAO).then(x => x.put("./index.html", c)); return r; })
        .catch(() => caches.match("./index.html"))
    );
    return;
  }

  const mesmoSite = url.origin === self.location.origin;
  const externoOk = EXTERNOS.includes(url.hostname) && (url.hostname !== "www.gstatic.com" || url.pathname.startsWith("/firebasejs/"));
  if (!mesmoSite && !externoOk) return; // Firestore, Auth, Storage etc. seguem direto para a rede

  // Cache com atualização em segundo plano
  e.respondWith(
    caches.open(VERSAO).then(async c => {
      const emCache = await c.match(req);
      const rede = fetch(req).then(r => { if (r && (r.ok || r.type === "opaque")) c.put(req, r.clone()); return r; }).catch(() => emCache);
      return emCache || rede;
    })
  );
});
