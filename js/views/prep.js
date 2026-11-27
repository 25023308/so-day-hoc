import { el, icon, openModal, emptyStudents } from '../ui.js';
import { toDateKey, nextTeachingDate, prepForStudent, taughtTopics, isPrepOverdue, formatDayMonth, formatWeekdayDayMonth } from '../logic.js';
import * as store from '../store.js';

let activeStudentId = null;
let visibleCount = 10;

function checkCircle(done) {
  return el('span', { class: `prep-circle${done ? ' is-done' : ''}`, 'aria-hidden': 'true' }, done ? icon('check') : null);
}

function editPrep(student, item = null) {
  const title = el('input', { type: 'text', value: item?.title ?? '', required: true, placeholder: 'Tên bài chuẩn bị', autocomplete: 'off' });
  const date = el('input', { type: 'date', value: item?.date ?? nextTeachingDate(student, toDateKey(new Date())), required: true });
  const form = el('form', { class: 'prep-form' },
    el('label', { class: 'field' }, el('span', {}, 'Tên bài'), title),
    el('label', { class: 'field' }, el('span', {}, 'Ngày dạy dự kiến'), date),
  );
  if (item) form.append(el('button', {
    type: 'button', class: 'button', onClick: async () => {
      const deleted = await openModal({
        title: 'Xóa bài chuẩn bị?', content: `Xóa “${item.title}”? Thao tác này không thể hoàn tác.`, confirmLabel: 'Xóa bài',
        onConfirm: () => store.deletePrep(item.id),
      });
      if (deleted) form.closest('dialog')?.close();
    },
  }, 'Xóa bài'));
  return openModal({
    title: item ? 'Sửa bài chuẩn bị' : 'Thêm bài chuẩn bị', content: form, confirmLabel: 'Lưu',
    onConfirm: () => {
      const values = { title: title.value, date: date.value };
      if (item) store.updatePrep(item.id, values);
      else store.addPrep(student.id, values);
    },
  });
}

export function render(container, ctx = {}) {
  const state = store.getState();
  const student = state.students.find(item => item.id === state.meta.selectedStudentId) ?? state.students[0];
  if (activeStudentId !== student?.id) visibleCount = 10;
  activeStudentId = student?.id ?? null;
  if (!student) {
    container.replaceChildren(emptyStudents(ctx.openSettings ?? (() => {})));
    return;
  }
  const today = toDateKey(new Date());
  const error = el('p', { class: 'form-error', role: 'alert', hidden: true });
  const list = prepForStudent(state, student.id);
  const history = taughtTopics(state, student.id);
  const planned = el('section', { class: 'prep-group', 'aria-labelledby': 'prep-planned-title' },
    el('h2', { class: 'section-title', id: 'prep-planned-title' }, 'Chuẩn bị (ngày)'),
  );
  if (list.length) planned.append(el('ul', { class: 'prep-list' }, list.map(item => el('li', { class: 'prep-row' },
    el('button', {
      type: 'button', class: 'prep-toggle', 'aria-label': `Đã chuẩn bị: ${item.title}`, 'aria-pressed': String(item.done), disabled: store.isBlocked(),
      onClick: () => {
        try { store.setPrepDone(item.id, !item.done); }
        catch (cause) { error.textContent = cause.message; error.hidden = false; }
      },
    }, checkCircle(item.done)),
    el('button', { type: 'button', class: 'prep-edit', disabled: store.isBlocked(), 'aria-label': `Sửa bài ${item.title}, ${formatWeekdayDayMonth(item.date)}`, onClick: () => { void editPrep(student, item); } },
      el('span', { class: 'prep-title' }, item.title), ' · ',
      el('time', { datetime: item.date, class: isPrepOverdue(item, today) ? 'prep-overdue' : '' }, formatWeekdayDayMonth(item.date)),
    ),
  ))));
  else planned.append(el('p', { class: 'prep-empty' }, 'Chưa có bài chuẩn bị. Bấm “Thêm bài chuẩn bị” để ghi bài sắp dạy.'));
  planned.append(el('button', { type: 'button', class: 'button prep-add', disabled: store.isBlocked(), onClick: () => { void editPrep(student); } }, icon('plus'), 'Thêm bài chuẩn bị'));

  const taught = el('section', { class: 'prep-group', 'aria-labelledby': 'prep-taught-title' },
    el('h2', { class: 'section-title', id: 'prep-taught-title' }, 'Đã dạy (ngày)'),
  );
  if (history.length) {
    taught.append(el('ul', { class: 'prep-list' }, history.slice(0, visibleCount).map(lesson =>
      el('li', { class: 'prep-row taught-row' },
        el('span', { class: 'prep-status' }, checkCircle(true)),
        el('span', { class: 'prep-title' }, lesson.topic),
        el('time', { class: 'taught-date', datetime: lesson.date }, formatDayMonth(lesson.date)),
      ),
    )));
    if (history.length > visibleCount) taught.append(el('button', {
      type: 'button', class: 'text-button prep-more', onClick: () => {
        visibleCount += 10;
        render(container, ctx);
      },
    }, 'Xem thêm'));
  } else taught.append(el('p', { class: 'prep-empty' }, 'Chưa có bài đã dạy. Ghi tên bài khi đánh dấu “Đã dạy” trong Lịch dạy.'));
  container.replaceChildren(planned, taught, error);
}
