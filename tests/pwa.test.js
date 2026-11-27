import test from 'node:test';
import assert from 'node:assert/strict';
import { registerServiceWorker } from '../js/pwa.js';

class Worker extends EventTarget {
  constructor(state) { super(); this.state = state; this.messages = []; }
  postMessage(message) { this.messages.push(message); }
  change(state) { this.state = state; this.dispatchEvent(new Event('statechange')); }
}

function environment(t, { controlled = false, waiting = null } = {}) {
  const registration = new EventTarget();
  Object.assign(registration, { active: controlled ? {} : null, waiting, installing: null });
  let updates = 0;
  registration.update = async () => { updates++; };
  const workers = new EventTarget();
  const registrations = [];
  workers.controller = controlled ? {} : null;
  workers.register = async (...args) => { registrations.push(args); return registration; };
  const window = new EventTarget();
  let reloads = 0;
  window.isSecureContext = true;
  window.location = { reload() { reloads++; } };
  const document = new EventTarget();
  document.visibilityState = 'visible';
  for (const [key, value] of Object.entries({ navigator: { serviceWorker: workers }, window, document })) {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    t.after(() => {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    });
  }
  return { workers, registration, window, document, registrations, reloads: () => reloads, updates: () => updates };
}

test('đăng ký tương đối; bản đang chờ chỉ gửi skipWaiting khi bấm, reload đúng một lần', async t => {
  const waiting = new Worker('installed');
  const env = environment(t, { controlled: true, waiting });
  let activate;
  await registerServiceWorker({ onUpdate: callback => { activate = callback; } });
  assert.deepEqual(env.registrations, [['./sw.js', { scope: './', updateViaCache: 'none' }]]);
  assert.equal(waiting.messages.length, 0);
  assert.equal(typeof activate, 'function');
  activate();
  assert.deepEqual(waiting.messages, [{ type: 'SKIP_WAITING' }]);
  env.workers.dispatchEvent(new Event('controllerchange'));
  env.workers.dispatchEvent(new Event('controllerchange'));
  assert.equal(env.reloads(), 1);
});

test('bản mới đang tải chỉ báo cập nhật khi cài xong', async t => {
  const env = environment(t, { controlled: true });
  let offers = 0;
  await registerServiceWorker({ onUpdate: () => { offers++; } });
  const installing = new Worker('installing');
  env.registration.installing = installing;
  env.registration.dispatchEvent(new Event('updatefound'));
  assert.equal(offers, 0);
  installing.change('installed');
  assert.equal(offers, 1);
  assert.equal(installing.messages.length, 0);
});

test('cài lần đầu không báo bản mới và không tự reload; vẫn cập nhật được ở lần sau', async t => {
  const env = environment(t);
  const first = new Worker('installing');
  env.registration.installing = first;
  let activate;
  await registerServiceWorker({ onUpdate: callback => { activate = callback; } });
  first.change('installed');
  assert.equal(activate, undefined);
  env.workers.controller = first;
  env.registration.active = first;
  env.workers.dispatchEvent(new Event('controllerchange'));
  assert.equal(env.reloads(), 0);
  const second = new Worker('installing');
  env.registration.installing = second;
  env.registration.dispatchEvent(new Event('updatefound'));
  second.change('installed');
  assert.equal(typeof activate, 'function');
  activate();
  env.workers.dispatchEvent(new Event('controllerchange'));
  assert.equal(env.reloads(), 1);
});

test('quay lại app hoặc có mạng sẽ kiểm tra bản mới; lỗi kiểm tra offline không làm lỗi app', async t => {
  const env = environment(t);
  await registerServiceWorker();
  assert.equal(env.updates(), 1);
  env.document.visibilityState = 'hidden';
  env.document.dispatchEvent(new Event('visibilitychange'));
  assert.equal(env.updates(), 1);
  env.document.visibilityState = 'visible';
  env.document.dispatchEvent(new Event('visibilitychange'));
  env.window.dispatchEvent(new Event('online'));
  assert.equal(env.updates(), 3);
  env.registration.update = async () => { throw new Error('offline'); };
  env.window.dispatchEvent(new Event('online'));
  await Promise.resolve();
});

test('lỗi đăng ký hoặc tải lần đầu được báo rõ, không ném lỗi lên app', async t => {
  const env = environment(t);
  const errors = [];
  env.workers.register = async () => { throw new Error('offline'); };
  assert.equal(await registerServiceWorker({ onError: message => errors.push(message) }), null);
  assert.match(errors[0], /Chưa bật được chế độ offline/);
  env.workers.register = async () => env.registration;
  const first = new Worker('installing');
  env.registration.installing = first;
  await registerServiceWorker({ onError: message => errors.push(message) });
  first.change('redundant');
  assert.match(errors[1], /Chưa lưu được app/);
});

test('HTTP không an toàn không đăng ký và giải thích điều kiện dùng offline', async t => {
  const env = environment(t);
  env.window.isSecureContext = false;
  let error;
  assert.equal(await registerServiceWorker({ onError: message => { error = message; } }), null);
  assert.equal(env.registrations.length, 0);
  assert.match(error, /HTTPS hoặc localhost/);
});
