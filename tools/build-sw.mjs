// Genera sw.js: elenco dei file e versione calcolata dal contenuto. Da rilanciare dopo ogni modifica.
import fs from 'node:fs';import path from 'node:path';import {createHash} from 'node:crypto';
const root='.',h=createHash('sha1'),files=fs.readdirSync(root,{recursive:true}).map(f=>f.replaceAll(path.sep,'/')).filter(f=>fs.statSync(path.join(root,f)).isFile()&&f!=='sw.js'&&!/^(\.|docs\/|tools\/|tests\/|shots\/|node_modules\/|package|[^\/]*\.md$)/.test(f)&&!/\.txt$/.test(f)).sort();
for(const f of files)h.update(f).update(fs.readFileSync(path.join(root,f)));
fs.writeFileSync(path.join(root,'sw.js'),`// Generato da tools/build-sw.mjs
const V = 'floodlit-${h.digest('hex').slice(0,10)}', FILES = ${JSON.stringify(['./',...files])};
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('floodlit-') && n !== V).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => { if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return; e.respondWith(caches.open(V).then(async c => (await c.match(e.request, { ignoreSearch: true })) || (e.request.mode === 'navigate' && await c.match('./')) || fetch(e.request))); });
`);console.log(files.length,'file');
