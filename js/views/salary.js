import { el, icon, emptyStudents } from '../ui.js';
import { monthSummary, monthTotal, monthRateInfo, shiftMonth, toDateKey, formatMoney, formatDayMonth } from '../logic.js';
import * as store from '../store.js';

const now = new Date();
let year = now.getFullYear();
let month = now.getMonth() + 1;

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
  const heading = el('div', { class: 'month-heading salary-month' },
    el('button', { type: 'button', class: 'icon-button month-arrow month-previous', 'aria-label': 'Tháng trước', disabled: year === 1 && month === 1, onClick: () => changeMonth(-1) }, icon('previous')),
    el('h2', { class: 'month-title', 'aria-live': 'polite' }, `Tháng ${month}/${year}`),
    el('button', { type: 'button', class: 'icon-button month-arrow month-next', 'aria-label': 'Tháng sau', disabled: year === 9999 && month === 12, onClick: () => changeMonth(1) }, icon('next')),
  );
  const countLabel = `${summary.taughtCount} buổi`;
  const rateLabel = rateInfo.varied ? `${countLabel} · giá thay đổi`
    : rateInfo.rate !== null ? `${countLabel} × ${formatMoney(rateInfo.rate)}` : countLabel;
  const totalCard = el('section', { class: 'salary-total', 'aria-label': 'Tổng lương mọi học sinh' },
    el('span', {}, `Tổng tháng ${month}`),
    el('span', { class: 'salary-total-amount' }, formatMoney(monthTotal(state, year, month, today))),
  );
  const studentCard = el('section', { class: 'salary-student', 'aria-label': `Lương của ${student.name}` },
    el('h3', { class: 'salary-student-name' }, student.name),
    el('p', { class: 'salary-student-amount' }, formatMoney(summary.total)),
    el('p', { class: 'salary-rate' }, rateLabel),
    el('p', { class: 'salary-off' }, `Nghỉ: ${summary.offCount} buổi`),
  );
  const nodes = [heading, totalCard, studentCard];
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
