/** Keep update state outside views so rerendering never loses the update notice. */
export async function registerServiceWorker({ onUpdate = () => {}, onError = () => {} } = {}) {
  if (!('serviceWorker' in navigator) || !window.isSecureContext) {
    onError('Chế độ offline cần trình duyệt hỗ trợ PWA và địa chỉ HTTPS hoặc localhost.');
    return null;
  }
  const workers = navigator.serviceWorker;
  const hadController = Boolean(workers.controller);
  let requested = false;
  let reloading = false;
  workers.addEventListener('controllerchange', () => {
    // Claiming the first installation needs no reload. Apply later versions once.
    if (reloading || (!hadController && !requested)) return;
    reloading = true;
    window.location.reload();
  });
  try {
    const registration = await workers.register('./sw.js', { scope: './', updateViaCache: 'none' });
    const offer = worker => {
      if (worker?.state !== 'installed' || (!workers.controller && !registration.active)) return;
      onUpdate(() => {
        try {
          requested = true;
          worker.postMessage({ type: 'SKIP_WAITING' });
        } catch {
          requested = false;
          onError('Chưa cập nhật được. Hãy tải lại ứng dụng và thử lại.');
        }
      });
    };
    const watchInstalling = () => {
      const worker = registration.installing;
      if (!worker) return;
      worker.addEventListener('statechange', () => {
        offer(worker);
        if (worker.state === 'redundant' && !registration.active) {
          onError('Chưa lưu được app để dùng offline. Kiểm tra kết nối rồi tải lại trang.');
        }
      });
      offer(worker);
    };
    registration.addEventListener('updatefound', watchInstalling);
    watchInstalling();
    offer(registration.waiting);
    const checkUpdate = () => { void registration.update().catch(() => {}); };
    // Reopening an installed app on iOS should also check for a new version.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') checkUpdate();
    });
    window.addEventListener('online', checkUpdate);
    checkUpdate();
    return registration;
  } catch {
    onError('Chưa bật được chế độ offline. Kiểm tra kết nối rồi tải lại trang.');
    return null;
  }
}
