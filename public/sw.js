const CACHE = 'v360-shell-1'
self.addEventListener('install', () => { self.skipWaiting() })
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  )
})
// rede primeiro: nunca serve uma versao antiga se houver ligacao. Pedidos a outros dominios (Supabase) nao passam por aqui.
self.addEventListener('fetch', (e) => {
  const r = e.request
  if (r.method !== 'GET' || new URL(r.url).origin !== self.location.origin) return
  if (r.mode === 'navigate') {
    e.respondWith(
      fetch(r).then((res) => { const c = res.clone(); caches.open(CACHE).then((ca) => ca.put('/', c)); return res }).catch(() => caches.match('/')),
    )
    return
  }
  e.respondWith(
    fetch(r).then((res) => { if (res.ok) { const c = res.clone(); caches.open(CACHE).then((ca) => ca.put(r, c)) } return res }).catch(() => caches.match(r)),
  )
})