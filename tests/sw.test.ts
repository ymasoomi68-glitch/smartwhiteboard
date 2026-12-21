import { existsSync, readFileSync } from 'node:fs';
import vm from 'node:vm';
import { expect, test } from 'vitest';

const DIST = new URL('../dist/', import.meta.url).pathname, SCOPE = 'https://school.example/smartwhiteboard/';
test.skipIf(!existsSync(DIST + 'sw.js'))('Service Worker: نصب، آفلاین‌بودن، کش زمان اجرا و به‌روزرسانی با تأیید', async () => {
  const src = readFileSync(DIST + 'sw.js', 'utf8'), files: string[] = JSON.parse(src.match(/const FILES = (\[[\s\S]*?\]);/)![1]);
  expect(files).toContain('index.html'); expect(files.some((f) => f.startsWith('ffmpeg/'))).toBe(false);
  let online = true;
  const net = async (input: string | { url: string }) => {
    const url = typeof input === 'string' ? input : input.url;
    if (!online) throw new TypeError('offline');
    const p = DIST + (decodeURIComponent(url.slice(SCOPE.length).split('?')[0]) || 'index.html');
    if (!existsSync(p)) return new Response('nf', { status: 404 });
    const r = new Response(readFileSync(p), { status: 200 }); Object.defineProperty(r, 'type', { value: 'basic' }); return r;
  };
  const store = new Map<string, Map<string, Response>>();
  const mk = (m: Map<string, Response>) => ({ async put(r: string | { url: string }, res: Response) { m.set(typeof r === 'string' ? r : r.url, res); } });
  const caches = {
    async open(n: string) { if (!store.has(n)) store.set(n, new Map()); return mk(store.get(n)!); }, async keys() { return [...store.keys()]; }, async delete(n: string) { return store.delete(n); },
    async match(r: string | { url: string }) { const u = typeof r === 'string' ? r : r.url; for (const m of store.values()) { const x = m.get(u); if (x) return x.clone(); } return undefined; },
  };
  const h: Record<string, (e: unknown) => void> = {};
  const self_ = { registration: { scope: SCOPE }, location: { origin: new URL(SCOPE).origin }, clients: { claim: async () => undefined }, addEventListener: (t: string, f: (e: unknown) => void) => { h[t] = f; }, skipWaiting: () => { (self_ as { skipped?: boolean }).skipped = true; } };
  vm.runInContext(src, vm.createContext({ self: self_, caches, fetch: net, Request, Response, URL, Promise, console, Error, TypeError }));
  const wait = async (t: string) => { let p: Promise<unknown> | undefined; h[t]({ waitUntil: (x: Promise<unknown>) => { p = x; } }); await p; };
  const get = async (url: string, nav = false) => { let out: Promise<Response> | undefined; h.fetch({ request: nav ? { url, method: 'GET', mode: 'navigate', headers: new Headers() } : new Request(url), respondWith: (p: Promise<Response>) => { out = p; } }); return out ? await out : 'IGNORED'; };

  await wait('install');
  const pre = [...store.keys()].find((k) => k.startsWith('swb-precache-'))!; expect(store.get(pre)!.size).toBe(files.length);
  await caches.open('swb-precache-OLD'); await wait('activate'); expect(store.has('swb-precache-OLD')).toBe(false);
  online = false;
  expect(((await get(SCOPE, true)) as Response).status).toBe(200);
  expect(await ((await get(SCOPE + 'a/deep/link', true)) as Response).text()).toContain('id="root"');
  expect(((await get(SCOPE + files.find((f) => f.endsWith('.css'))!)) as Response).status).toBe(200);
  await expect(get(SCOPE + 'ffmpeg/ffmpeg-core.js')).rejects.toThrow();
  online = true; await get(SCOPE + 'ffmpeg/ffmpeg-core.js'); await new Promise((r) => setTimeout(r, 20)); online = false;
  expect(((await get(SCOPE + 'ffmpeg/ffmpeg-core.js')) as Response).status).toBe(200);
  expect(await get(SCOPE + 'x', true) && true).toBe(true);
  expect(await get('https://cdn.other.example/a.js')).toBe('IGNORED');
  expect((self_ as { skipped?: boolean }).skipped).toBeUndefined(); h.message({ data: { type: 'SKIP_WAITING' } }); expect((self_ as { skipped?: boolean }).skipped).toBe(true);
});
