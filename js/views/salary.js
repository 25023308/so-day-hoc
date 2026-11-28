import { el, icon, emptyStudents, studentTabs, monthHeading } from '../ui.js';
import { monthSummary, monthTotal, monthRateInfo, shiftMonth, toDateKey, formatMoney, formatDayMonth, formatSessionCount } from '../logic.js';
import * as store from '../store.js';

const now = new Date();
let year = now.getFullYear();
let month = now.getMonth() + 1;
let expandedId = null;

export function render(container, ctx = {}) {
  const state = store.getState();
  const student = state.students.find(item => item.id === state.meta.selectedStudentId) ?? state.students[0];
  if (!student) {
    container.replaceChildren(emptyStudents(ctx.openSettings ?? (() => {})));
    return;
  }
  const today = toDateKey(new Date());
  const summary = monthSummary(state, student.id, year, month, today);
  const rateInfo = monthRateInfo(state, student.id, year, month);
  const changeMonth = offset => {
    ({ year, month } = shiftMonth(year, month, offset));
    render(container, ctx);
    container.querySelector(offset < 0 ? '.month-previous' : '.month-next')?.focus();
  };
  const heading = monthHeading(year, month, changeMonth);
  const countLabel = `${formatSessionCount(summary.taughtCount)} buổi`;
  const rateLabel = rateInfo.varied ? `${countLabel} · giá thay đổi`
    : rateInfo.rate !== null ? `${countLabel} × ${formatMoney(rateInfo.rate)}` : countLabel;
  const totalCard = el('section', { class: 'salary-total', 'aria-label': 'Tổng lương mọi học sinh' },
    el('span', { class: 'salary-total-label' }, icon('salary'), `Tổng tháng ${month}`),
    el('span', { class: 'salary-total-amount' }, formatMoney(monthTotal(state, year, month, today))),
  );
  const studentCard = el('section', { class: 'salary-student', 'aria-label': `Lương của ${student.name}` },
    el('h3', { class: 'salary-student-name' }, student.name),
    el('p', { class: 'salary-student-amount' }, formatMoney(summary.total)),
    el('p', { class: 'salary-rate' }, rateLabel),
    el('p', { class: 'salary-off' }, `Nghỉ: ${summary.offCount} buổi`),
  );
  const tabs = studentTabs(state, id => {
    if (id === state.meta.selectedStudentId) {
      expandedId = expandedId === id ? null : id;
      const left = tabs.scrollLeft;
      render(container, ctx);
      const nextTabs = container.querySelector('.student-tabs');
      nextTabs.scrollLeft = left;
      nextTabs.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
      return;
    }
    const previousId = expandedId;
    expandedId = id;
    try { store.setSelectedStudent(id); }
    catch { expandedId = previousId; }
  }, { expandedId: expandedId === student.id ? expandedId : null });
  const nodes = [heading, totalCard, tabs];
  if (expandedId === student.id) nodes.push(studentCard);
  if (summary.missingDates.length) {
    nodes.push(el('section', { class: 'salary-missing', 'aria-label': 'Các ngày thiếu đánh dấu' },
      el('h3', {}, 'Thiếu'), el('p', {}, 'chưa đánh dấu các ngày:'),
      el('div', { class: 'missing-chips' }, summary.missingDates.map(dateKey =>
        el('button', { type: 'button', class: 'chip-missing', 'aria-label': `Mở lịch ngày ${formatDayMonth(dateKey)}/${year}`, onClick: () => ctx.openCalendar?.(student.id, dateKey) }, formatDayMonth(dateKey)),
      )),
    ));
  }
  container.replaceChildren(...nodes);
}
