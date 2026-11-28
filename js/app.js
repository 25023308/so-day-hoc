import { el, icon, studentTabs, emptyStudents } from './ui.js';
import * as store from './store.js';
import { openSettings } from './views/settings.js';
import { render as renderCalendar, selectDate as selectCalendarDate } from './views/calendar.js';
import { render as renderSalary } from './views/salary.js';
import { render as renderPrep } from './views/prep.js';
import { render as renderScores } from './views/scores.js';
import { registerServiceWorker } from './pwa.js';

const screens = [
  { hash: '#lich', title: 'Lịch dạy', label: 'Lịch dạy', icon: 'calendar' },
  { hash: '#luong', title: 'Tính lương', label: 'Lương', icon: 'salary' },
  { hash: '#bai-tap', title: 'Chuẩn bị bài', label: 'Bài tập', icon: 'prep' },
  { hash: '#diem', title: 'Điểm số', label: 'Điểm', icon: 'scores' },
];

const title = el('h1', { class: 'app-title' });
const settings = el('button', {
  class: 'icon-button', type: 'button', 'aria-label': 'Cài đặt',
  onClick: () => { void openSettings(); },
}, icon('settings'));
const header = el('header', { class: 'app-header' },
  el('div', { class: 'header-identity' },
    el('span', { class: 'brand-mark' }, icon('notebook')),
    el('div', {}, el('span', { class: 'app-name' }, 'Sổ dạy học'), title)),
  settings);
const pwaNotice = el('div', { class: 'pwa-notice', role: 'status', hidden: true });
const content = el('main', { class: 'app-content', id: 'main-content', 'aria-labelledby': 'screen-title' });
title.id = 'screen-title';
const links = screens.map(screen => el('a', { class: 'nav-link', href: screen.hash },
  el('span', { class: 'nav-icon' }, icon(screen.icon)), el('span', {}, screen.label)));
const navigation = el('nav', { class: 'app-nav', 'aria-label': 'Điều hướng chính' }, links);
document.getElementById('app').replaceChildren(header, pwaNotice, content, navigation);

let renderedHash;
function render() {
  const screen = screens.find(item => item.hash === window.location.hash) ?? screens[0];
  if (window.location.hash !== screen.hash) {
    // The URL preserves the current screen on reload without storing app data.
    window.history.replaceState(null, '', screen.hash);
  }
  title.textContent = screen.title;
  document.title = `${screen.title} · Sổ dạy học`;
  const state = store.getState();
  const nodes = [];
  const sameScreen = renderedHash === screen.hash;
  const scrollTop = sameScreen ? content.scrollTop : 0;
  const tabsLeft = sameScreen ? content.querySelector('.student-tabs')?.scrollLeft ?? 0 : 0;
  if (store.getError()) nodes.push(el('p', { class: 'storage-error', role: 'alert' }, store.getError()));
  if (state.students.length) {
    if (screen.hash !== '#luong') nodes.push(studentTabs(state, studentId => {
      try { store.setSelectedStudent(studentId); } catch { /* Store publishes storage errors. */ }
    }));
    if (screen.hash === '#lich') {
      const calendar = el('div', { class: 'calendar-view' });
      renderCalendar(calendar, { openSettings });
      nodes.push(calendar);
    } else if (screen.hash === '#luong') {
      const salary = el('div', { class: 'salary-view' });
      renderSalary(salary, { openSettings, openCalendar: (studentId, dateKey) => {
        selectCalendarDate(studentId, dateKey);
        window.location.hash = '#lich';
      } });
      nodes.push(salary);
    } else if (screen.hash === '#bai-tap') {
      const prep = el('div', { class: 'prep-view' });
      renderPrep(prep, { openSettings });
      nodes.push(prep);
    } else if (screen.hash === '#diem') {
      const scores = el('div', { class: 'scores-view' });
      renderScores(scores, { openSettings });
      nodes.push(scores);
    }
  } else nodes.push(emptyStudents(() => { void openSettings(); }));
  content.replaceChildren(...nodes);
  content.scrollTop = scrollTop;
  const tabs = content.querySelector('.student-tabs');
  if (tabs) tabs.scrollLeft = tabsLeft;
  renderedHash = screen.hash;
  links.forEach(link => {
    if (link.getAttribute('href') === screen.hash) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
}

window.addEventListener('hashchange', render);
// WebKit can emit a native gesture even when the viewport asks for a fixed scale.
const preventZoom = event => { if (event.cancelable) event.preventDefault(); };
document.addEventListener('gesturestart', preventZoom, { passive: false });
document.addEventListener('gesturechange', preventZoom, { passive: false });
document.addEventListener('touchmove', event => {
  if (event.touches.length > 1) preventZoom(event);
}, { passive: false });
store.subscribe(render);
store.load();
void store.requestPersistentStorage();
void registerServiceWorker({
  onUpdate: activate => {
    pwaNotice.hidden = false;
    pwaNotice.replaceChildren(el('button', { type: 'button', class: 'pwa-update', onClick: event => {
      event.currentTarget.disabled = true;
      event.currentTarget.textContent = 'Đang cập nhật…';
      activate();
    } }, 'Có bản mới — bấm để cập nhật'));
  },
  onError: message => {
    pwaNotice.hidden = false;
    pwaNotice.replaceChildren(el('p', {}, message));
  },
});
