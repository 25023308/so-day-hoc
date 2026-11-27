import { el, icon, openModal, emptyStudents } from '../ui.js';
import { monthGrid, shiftMonth, lessonOf, toDateKey, parseDateKey, formatDayMonth } from '../logic.js';
import * as store from '../store.js';

const now = new Date();
let year = now.getFullYear();
let month = now.getMonth() + 1;
let selectedDate = null;
let selectedStudentId = null;

export function selectDate(studentId, dateKey) {
  const date = parseDateKey(dateKey);
  year = date.getFullYear();
  month = date.getMonth() + 1;
  selectedStudentId = studentId;
  selectedDate = dateKey;
}

export function render(container, ctx = {}) {
  const state = store.getState();
  const student = state.students.find(item => item.id === state.meta.selectedStudentId) ?? state.students[0];
  if (student?.id !== selectedStudentId) selectedDate = null;
  selectedStudentId = student?.id ?? null;
  if (!student) {
    container.replaceChildren(emptyStudents(ctx.openSettings ?? (() => {})));
    return;
  }
  const today = toDateKey(new Date());
  const redraw = () => render(container, ctx);
  const error = el('p', { class: 'form-error', role: 'alert', hidden: true });
  const changeMonth = offset => {
    ({ year, month } = shiftMonth(year, month, offset));
    selectedDate = null;
    redraw();
    container.querySelector(offset < 0 ? '.month-previous' : '.month-next')?.focus();
  };
  const heading = el('div', { class: 'month-heading' },
    el('button', { type: 'button', class: 'icon-button month-arrow month-previous', 'aria-label': 'Tháng trước', disabled: year === 1 && month === 1, onClick: () => changeMonth(-1) }, icon('previous')),
    el('h2', { class: 'month-title', 'aria-live': 'polite' }, `Tháng ${month}/${year}`),
    el('button', { type: 'button', class: 'icon-button month-arrow month-next', 'aria-label': 'Tháng sau', disabled: year === 9999 && month === 12, onClick: () => changeMonth(1) }, icon('next')),
  );
  const weekLabels = el('div', { class: 'calendar-week calendar-week-labels', 'aria-hidden': 'true' },
    ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map(label => el('span', {}, label)),
  );
  const weeks = monthGrid(year, month).map(week => el('div', { class: 'calendar-week' }, week.map(cell => {
    if (!cell) return el('span', { class: 'calendar-blank', 'aria-hidden': 'true' });
    const lesson = lessonOf(state, student.id, cell.dateKey);
    const statusLabel = lesson?.status === 'taught' ? 'Đã dạy' : lesson?.status === 'off' ? 'Nghỉ' : 'Chưa đánh dấu';
    const classes = ['day-button', lesson?.status === 'taught' ? 'day-taught' : '', lesson?.status === 'off' ? 'day-off' : '', cell.dateKey === today ? 'day-today' : '', cell.dateKey === selectedDate ? 'day-selected' : ''].filter(Boolean).join(' ');
    return el('button', {
      type: 'button', class: classes, 'data-date': cell.dateKey,
      'aria-label': `${formatDayMonth(cell.dateKey)}/${year}, ${statusLabel}${cell.dateKey === today ? ', hôm nay' : ''}`,
      'aria-pressed': String(cell.dateKey === selectedDate), 'aria-current': cell.dateKey === today ? 'date' : null,
      onClick: () => {
        selectedDate = cell.dateKey;
        redraw();
        container.querySelector(`[data-date="${cell.dateKey}"]`)?.focus({ preventScroll: true });
      },
    }, el('span', { class: 'day-face' }, cell.day));
  })));
  const legend = el('div', { class: 'calendar-legend' },
    el('span', {}, el('i', { class: 'legend-swatch legend-taught', 'aria-hidden': 'true' }), 'Đã dạy'),
    el('span', {}, el('i', { class: 'legend-swatch legend-off', 'aria-hidden': 'true' }), 'Nghỉ'),
  );
  const details = el('section', { class: 'calendar-details', 'aria-label': 'Ngày đang chọn' });
  if (selectedDate) {
    // Capture both keys now; a later render must not retarget an open modal.
    const date = selectedDate;
    const studentId = student.id;
    const lesson = lessonOf(state, studentId, date);
    const edit = async status => {
      const taught = status === 'taught';
      const label = taught ? 'Bài đã dạy (không bắt buộc)' : 'Lý do nghỉ:';
      const input = el('input', { type: 'text', value: taught ? lesson?.topic ?? '' : lesson?.reason ?? '', placeholder: taught ? 'Nhập nội dung bài đã dạy' : 'Nhập lý do nghỉ', 'aria-label': label });
      const form = el('form', {}, input);
      const saved = await openModal({
        title: label, content: form, confirmLabel: 'Lưu',
        onConfirm: () => store.setLesson(studentId, date, taught ? { status, topic: input.value } : { status, reason: input.value }),
      });
      if (saved) document.querySelector(`.day-button[data-date="${date}"]`)?.focus({ preventScroll: true });
    };
    details.append(el('p', { class: 'selected-date-label' }, `Ngày ${formatDayMonth(date)}`),
      el('div', { class: 'lesson-actions' },
        el('button', { type: 'button', class: 'button button-primary', disabled: store.isBlocked(), onClick: () => { void edit('taught'); } }, 'Đã dạy'),
        el('button', { type: 'button', class: 'button button-danger', disabled: store.isBlocked(), onClick: () => { void edit('off'); } }, 'Nghỉ'),
      ),
    );
    if (lesson) details.append(
      el('p', { class: 'lesson-info' }, lesson.status === 'taught' ? `Bài: ${lesson.topic || 'Chưa ghi nội dung'}` : `Lý do nghỉ: ${lesson.reason || 'Chưa ghi lý do'}`),
      el('button', { type: 'button', class: 'text-button', disabled: store.isBlocked(), onClick: () => {
        try { store.deleteLesson(studentId, date); }
        catch (cause) { error.textContent = cause.message; error.hidden = false; }
      } }, 'Xóa đánh dấu'),
    );
  }
  container.replaceChildren(heading, el('div', { class: 'calendar-scroll' }, el('div', { class: 'calendar-grid' }, weekLabels, weeks)), legend, details, error);
}
