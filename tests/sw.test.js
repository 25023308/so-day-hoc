import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const project = fileURLToPath(new URL('../', import.meta.url));
const source = await fs.readFile(new URL('../sw.js', import.meta.url), 'utf8');
const nextVersion = 'test-next-version';
const updatedSource = source.replace(/^const CACHE_VERSION = .*;$/m, `const CACHE_VERSION = '${nextVersion}';`);

// Minimal Cache API adapter. The worker itself runs unchanged in the VM.
function cacheStorage(fetcher) {
  const entries = new Map();
  const key = request => typeof request === 'string' ? request : request.url;
  return {
    entries,
    async keys() { return [...entries.keys()]; },
    async delete(name) { return entries.delete(name); },
    async open(name) {
      if (!entries.has(name)) entries.set(name, {
        responses: new Map(), failPut: false,
        async match(request) { return this.responses.get(key(request))?.clone(); },
        async put(request, response) {
          if (this.failPut) throw new Error('QuotaExceededError');
          this.responses.set(key(request), response.clone());
        },
        async addAll(requests) {
          const responses = await Promise.all(requests.map(fetcher));
          if (responses.some(response => !response.ok)) throw new Error('Precache failed');
          // Cache.addAll reads full bodies before resolving. Keep the fixture independent of live sockets.
          const bodies = await Promise.all(responses.map(response => response.arrayBuffer()));
          requests.forEach((request, index) => {
            const { status, headers } = responses[index];
            this.responses.set(key(request), new Response(bodies[index], { status, headers }));
          });
        },
      });
      return entries.get(name);
    },
  };
}

function worker(scope, caches, fetcher, code = source) {
  const handlers = new Map();
  const calls = { skipWaiting: 0, claim: 0 };
  const self = {
    registration: { scope },
    clients: { async claim() { calls.claim++; } },
    async skipWaiting() { calls.skipWaiting++; },
    addEventListener(type, callback) { handlers.set(type, callback); },
  };
  vm.runInNewContext(code, { self, caches, fetch: fetcher, Request, URL });
  return {
    calls,
    dispatch(type, extra = {}) {
      let promise;
      handlers.get(type)({ ...extra, waitUntil(value) { promise = value; }, respondWith(value) { promise = value; } });
      return { handled: promise !== undefined, promise: promise ?? Promise.resolve() };
    },
  };
}

const request = (url, options = {}) => ({ url, method: 'GET', mode: 'cors', ...options });
const fakeFetch = async input => new Response(`asset:${typeof input === 'string' ? input : input.url}`);

test('server ở thư mục cha: precache đủ file, dừng server vẫn trả HTML và mọi tài nguyên', async () => {
  const parent = path.dirname(path.resolve(project));
  const folder = path.basename(path.resolve(project));
  const server = http.createServer(async (req, res) => {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    const file = path.resolve(parent, `.${pathname}`, pathname.endsWith('/') ? 'index.html' : '');
    if (!file.startsWith(parent + path.sep)) { res.writeHead(403).end(); return; }
    try {
      const data = await fs.readFile(file);
      const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };
      res.setHeader('Content-Type', mime[path.extname(file)] ?? 'text/plain');
      res.end(data);
    } catch { res.writeHead(404).end(); }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const scope = `http://127.0.0.1:${server.address().port}/${folder}/`;
  let online = true;
  let networkCalls = 0;
  const fetcher = async input => {
    networkCalls++;
    if (!online) throw new TypeError('Network is offline');
    return fetch(input);
  };
  const caches = cacheStorage(fetcher);
  const sw = worker(scope, caches, fetcher);
  try {
    await sw.dispatch('install').promise;
    await sw.dispatch('activate').promise;
    const before = networkCalls;
    online = false;
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    const assets = ['./', './index.html', './manifest.json'];
    const collect = async folderPath => {
      for (const entry of await fs.readdir(path.join(project, folderPath), { withFileTypes: true })) {
        const file = `${folderPath}/${entry.name}`;
        if (entry.isDirectory()) await collect(file);
        else assets.push(`./${file}`);
      }
    };
    for (const directory of ['css', 'js', 'icons', 'images']) await collect(directory);
    for (const asset of assets) {
      const url = new URL(asset, scope).href;
      const response = await sw.dispatch('fetch', { request: request(url, { mode: asset.endsWith('.html') || asset === './' ? 'navigate' : 'cors' }) }).promise;
      assert.equal(response?.status, 200, `${asset} phải đọc được từ cache khi server đã dừng`);
      assert.ok((await response.arrayBuffer()).byteLength > 0);
    }
    const navigation = await sw.dispatch('fetch', { request: request(`${scope}?offline=1`, { mode: 'navigate' }) }).promise;
    assert.match(await navigation.text(), /Sổ dạy học/);
    assert.equal(networkCalls, before, 'không thử gọi server cho file đã cache');
    assert.equal(sw.calls.skipWaiting, 0, 'không tự bỏ qua bước chờ cập nhật');
    assert.equal(sw.calls.claim, 1);
  } finally {
    if (server.listening) await new Promise(resolve => server.close(resolve));
  }
});

test('đổi CACHE_VERSION tạo cache mới; activate chỉ xóa phiên bản cũ đúng scope', async () => {
  const scope = 'https://example.test/so-day-hoc/';
  const caches = cacheStorage(fakeFetch);
  const old = worker(scope, caches, fakeFetch);
  await old.dispatch('install').promise;
  const oldName = (await caches.keys())[0];
  await caches.open('ung-dung-khac');
  await caches.open('sodayhoc:https://example.test/app-khac/:v1');
  const updated = worker(scope, caches, fakeFetch, updatedSource);
  await updated.dispatch('install').promise;
  assert.equal((await caches.keys()).includes(oldName), true, 'bản cũ còn nguyên trong lúc bản mới đang chờ');
  await updated.dispatch('message', { data: { type: 'OTHER' } }).promise;
  assert.equal(updated.calls.skipWaiting, 0);
  await updated.dispatch('message', { data: { type: 'SKIP_WAITING' } }).promise;
  assert.equal(updated.calls.skipWaiting, 1);
  await updated.dispatch('activate').promise;
  const names = await caches.keys();
  assert.equal(names.includes(oldName), false);
  assert.ok(names.includes(`sodayhoc:${scope}:${nextVersion}`));
  assert.ok(names.includes('ung-dung-khac'));
  assert.ok(names.includes('sodayhoc:https://example.test/app-khac/:v1'));
});

test('tải bản mới thiếu file không xóa cache cũ hoặc tự kích hoạt', async () => {
  const scope = 'https://example.test/so-day-hoc/';
  let download = fakeFetch;
  const caches = cacheStorage(input => download(input));
  const old = worker(scope, caches, fakeFetch);
  await old.dispatch('install').promise;
  const oldName = (await caches.keys())[0];
  const failedFetch = async () => new Response('not found', { status: 404 });
  download = failedFetch;
  const updated = worker(scope, caches, failedFetch, updatedSource);
  await assert.rejects(updated.dispatch('install').promise, /Precache failed/);
  assert.equal(updated.calls.skipWaiting, 0);
  assert.equal(updated.calls.claim, 0);
  assert.ok((await caches.keys()).includes(oldName));
  const response = await old.dispatch('fetch', { request: request(scope) }).promise;
  assert.equal(response.status, 200);
});

test('không can thiệp POST, URL ngoài app, hoặc file lạ; cache đầy vẫn trả được dữ liệu online', async () => {
  const scope = 'https://example.test/so-day-hoc/';
  const caches = cacheStorage(fakeFetch);
  const sw = worker(scope, caches, fakeFetch);
  await sw.dispatch('install').promise;
  for (const req of [request(scope, { method: 'POST' }), request('https://other.test/so-day-hoc/'), request(`${scope}unknown.json`)]) {
    assert.equal(sw.dispatch('fetch', { request: req }).handled, false);
  }
  const cache = await caches.open((await caches.keys())[0]);
  cache.responses.delete(`${scope}css/style.css`);
  cache.failPut = true;
  const response = await sw.dispatch('fetch', { request: request(`${scope}css/style.css`) }).promise;
  assert.equal(response.status, 200);
});
