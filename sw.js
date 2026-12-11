// avina • service worker: deixa o app abrir rápido e funcionar sem internet.
// Os DADOS ficam no Firebase (cache próprio do Firestore); aqui só guardamos os arquivos do app.
const VERSAO = 'avina-v2';
const LOCAIS = ['./', 'index.html', 'cloud.js', 'firebase-config.js', 'planilha-config.js', 'manifest.json',
  'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'favicon.ico', 'logo-avina.png'];

// Bibliotecas externas que o app precisa para abrir offline
const EXTERNOS = ['cdn.tailwindcss.com', 'cdn.jsdelivr.net', 'www.gstatic.com',
  'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(VERSAO).then(c => Promise.all(LOCAIS.map(u => c.add(u).catch(() => null))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSAO).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function guardar(req, res) {
  if (res && (res.ok || res.type === 'opaque')) {
    const copia = res.clone();
    caches.open(VERSAO).then(c => c.put(req, copia)).catch(() => {});
  }
  return res;
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Arquivos do próprio app: rede primeiro (pega atualizações), cache se estiver offline
  if (url.origin === self.location.origin) {
    e.respondWith(
      Promise.race([
        fetch(req).then(res => guardar(req, res)),
        new Promise((_, rej) => setTimeout(() => rej(new Error('lento')), 5000))
      ]).catch(() =>
        caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('index.html'))
      )
    );
    return;
  }

  // Bibliotecas externas: cache primeiro, atualiza em segundo plano
  if (EXTERNOS.includes(url.hostname) && !url.pathname.includes('firestore')) {
    e.respondWith(
      caches.match(req).then(emCache => {
        const rede = fetch(req).then(res => guardar(req, res)).catch(() => emCache);
        return emCache || rede;
      })
    );
  }
  // Todo o resto (Firestore, login, Google Apps Script) passa direto, sem cache
});
