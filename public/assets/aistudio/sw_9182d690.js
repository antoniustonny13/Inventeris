const CACHE_NAME = 'sis-inv-cache-v1';
const STATIC_ASSETS = [
  '/inventory/manifest.json',
  '/inventory/assets/css/app.css',
  '/inventory/assets/js/app.js',
  '/inventory/assets/js/offline-db.js',
  '/inventory/assets/js/offline-sync.js',
  '/inventory/assets/js/charts.js',
  '/inventory/assets/img/icon-192.svg',
  '/inventory/assets/img/icon-512.svg',
  'https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css',
  'https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css',
  'https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/js/bootstrap.bundle.min.js',
  'https://cdn.jsdelivr.net/npm/chart.js@4.4.3/dist/chart.umd.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return Promise.allSettled(STATIC_ASSETS.map((url) => cache.add(url)));
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Static assets: Cache-First
  if (
    url.pathname.includes('/assets/') ||
    url.hostname.includes('cdn.jsdelivr.net') ||
    url.hostname.includes('cdnjs.cloudflare.com')
  ) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((resp) => {
          if (resp && resp.status === 200) {
            const copy = resp.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return resp;
        }).catch(() => cached);
      })
    );
    return;
  }

  // Pages & API GET: Network-First with cache fallback
  event.respondWith(
    fetch(req)
      .then((resp) => {
        if (resp && resp.status === 200 && url.pathname.includes('/inventory/')) {
          const copy = resp.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
        }
        return resp;
      })
      .catch(() => {
        return caches.match(req).then((cached) => {
          if (cached) return cached;
          return caches.match('/inventory/index.php?page=offline').then((offlinePage) => {
            if (offlinePage) return offlinePage;
            return new Response(
              '<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>SIS-INV Offline</title><style>body{font-family:system-ui,sans-serif;background:#f1f5f9;color:#1e293b;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:16px}.card{background:#fff;border-radius:14px;padding:28px;max-width:440px;box-shadow:0 10px 25px rgba(0,0,0,.08);text-align:center}a{display:inline-block;margin-top:14px;padding:10px 18px;background:#1e3a5f;color:#fff;text-decoration:none;border-radius:8px}</style></head><body><div class="card"><h2>Mode Offline SIS-INV</h2><p>Koneksi jaringan sedang terputus. Anda tetap dapat melihat halaman yang pernah dibuka atau menggunakan modul Offline Sync saat kembali terhubung.</p><a href="/inventory/index.php?page=offline">Buka Modul Offline</a></div></body></html>',
              { headers: { 'Content-Type': 'text/html; charset=utf-8' } }
            );
          });
        });
      })
  );
});
