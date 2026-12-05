// sw.js — Verifikator Hisab Falak Al-Kawakib: offline cache
// PENTING: setiap kali index.html diperbarui, NAIKKAN nomor pada CACHE_NAME di bawah.
//
// Perbaikan (offline): file inti & library CDN di-PRECACHE saat install, sehingga
// aplikasi langsung bisa dibuka offline walau cache lama sudah dihapus saat update.
//   • Dokumen HTML → network-first, cadangan cache (ignoreSearch + fallback index.html)
//   • Aset lain    → cache-first + revalidate di belakang layar

const CACHE_NAME = 'al-kawakib-verifikator-v81-2';

const CORE = ['./', './index.html'];
const CDN = [
  'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js',
  'https://cdn.jsdelivr.net/npm/xlsx-js-style@1.2.0/dist/xlsx.bundle.js'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then(async (c) => {
      // File inti: ambil langsung dari jaringan (lewati cache HTTP).
      await Promise.allSettled(
        CORE.map((u) => c.add(new Request(u, { cache: 'reload' })))
      );
      // Library CDN: mode cors supaya responsnya bisa dibaca & disimpan.
      await Promise.allSettled(
        CDN.map((u) => c.add(new Request(u, { mode: 'cors' })))
      );
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

function simpan(req, res) {
  // Simpan respons normal; respons 'opaque' (CDN tanpa CORS) juga boleh utk <script>.
  if (res && (res.ok || res.type === 'opaque')) {
    const copy = res.clone();
    caches.open(CACHE_NAME).then((c) => c.put(req, copy));
  }
}

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;

  const isDocument = e.request.mode === 'navigate' || e.request.destination === 'document';

  if (isDocument) {
    e.respondWith(
      fetch(e.request)
        .then((res) => { simpan(e.request, res); return res; })
        .catch(async () =>
          (await caches.match(e.request, { ignoreSearch: true })) ||
          (await caches.match('./index.html')) ||
          (await caches.match('./')) ||
          new Response('Offline dan belum ada cache. Buka sekali saat online.', {
            status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' }
          })
        )
    );
    return;
  }

  e.respondWith(
    caches.match(e.request).then((cached) => {
      const network = fetch(e.request)
        .then((res) => { simpan(e.request, res); return res; })
        .catch(() => cached);
      return cached || network;
    })
  );
});
