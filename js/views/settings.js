import { el, icon, openModal } from '../ui.js';
import * as store from '../store.js';
import { toDateKey } from '../logic.js';

const weekdays = [[1, 'T2'], [2, 'T3'], [3, 'T4'], [4, 'T5'], [5, 'T6'], [6, 'T7'], [0, 'CN']];
let settingsOpen = false;

function field(label, input) {
  return el('label', { class: 'field' }, el('span', {}, label), input);
}

async function editStudent(student = null, initialName = '') {
  const name = el('input', { type: 'text', value: student?.name ?? initialName, required: true, autocomplete: 'off' });
  const rate = el('input', { type: 'number', value: student?.rate ?? '', min: '1', step: '1', required: true, inputmode: 'numeric' });
  const startDate = el('input', { type: 'date', value: student?.startDate ?? toDateKey(new Date()), required: true });
  const dayInputs = weekdays.map(([day, label]) => ({
    day, label, input: el('input', { type: 'checkbox', checked: student?.weekdays.includes(day) ?? false }),
  }));
  const days = el('fieldset', { class: 'weekday-field' }, el('legend', {}, 'Các thứ dạy cố định'),
    el('div', { class: 'weekday-options' }, dayInputs.map(({ label, input }) => el('label', {}, input, el('span', {}, label)))),
  );
  const form = el('form', { class: 'student-form' }, field('Tên học sinh', name), field('Giá mỗi buổi (VND)', rate), days, field('Ngày bắt đầu dạy', startDate));
  if (student) {
    form.append(el('button', { type: 'button', class: 'button delete-student', onClick: async () => {
      await openModal({
        title: 'Xóa học sinh?',
        content: `Xóa “${student.name}” sẽ xóa luôn tất cả buổi học, bài chuẩn bị và điểm của học sinh này. Thao tác này không thể hoàn tác.`,
        confirmLabel: 'Xóa học sinh',
        onConfirm: () => store.deleteStudent(student.id),
      });
      if (!store.getState().students.some(item => item.id === student.id)) form.closest('dialog')?.close();
    } }, 'Xóa học sinh'));
  }
  return openModal({
    title: student ? 'Sửa học sinh' : 'Thêm học sinh', content: form, confirmLabel: 'Lưu',
    onConfirm: () => {
      const values = { name: name.value, rate: Number(rate.value), weekdays: dayInputs.filter(item => item.input.checked).map(item => item.day), startDate: startDate.value };
      if (student) store.updateStudent(student.id, values);
      else store.addStudent(values);
    },
  });
}

function downloadBackup() {
  const backup = store.prepareExport();
  const blob = new Blob([backup.json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = el('a', { href: url, download: backup.filename });
  try {
    document.body.append(link);
    link.click();
    // The backup and the persisted state carry the same timestamp.
    store.save(backup.state);
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
}

export function render(container, ctx = {}) {
  const state = store.getState();
  const error = el('p', { class: 'form-error', role: 'alert', hidden: !store.getError() }, store.getError());
  const report = cause => { error.textContent = cause.message; error.hidden = false; };
  const name = el('input', { type: 'text', placeholder: 'Tên học sinh mới', 'aria-label': 'Tên học sinh mới', autocomplete: 'off' });
  const addForm = el('form', { class: 'add-student', onSubmit: async event => {
    event.preventDefault();
    await editStudent(null, name.value);
  } }, name, el('button', { type: 'submit', class: 'button button-primary', disabled: store.isBlocked() }, icon('plus'), 'Thêm học sinh'));
  const fileInput = el('input', {
    type: 'file', accept: '.json,application/json', class: 'file-input', 'aria-label': 'Chọn file sao lưu JSON',
    onChange: async () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      try {
        const candidate = store.parseImport(await file.text());
        await openModal({
          title: 'Ghi đè dữ liệu?',
          content: `Nhập ${candidate.students.length} học sinh từ “${file.name}” sẽ GHI ĐÈ toàn bộ học sinh, buổi học, bài chuẩn bị và điểm hiện có. Hãy xuất dữ liệu trước nếu cần giữ bản hiện tại.`,
          confirmLabel: 'Ghi đè dữ liệu',
          onConfirm: () => store.importData(candidate),
        });
      } catch (cause) { report(cause); }
      finally { fileInput.value = ''; }
    },
  });
  const lastExport = state.meta.lastExportAt;
  const formatted = lastExport ? `${lastExport.slice(8, 10)}/${lastExport.slice(5, 7)}/${lastExport.slice(0, 4)} ${lastExport.slice(11)}` : 'Chưa có';
  container.replaceChildren(
    error,
    el('h3', { class: 'section-title' }, 'Học sinh'),
    el('div', { class: 'settings-students' }, state.students.length
      ? state.students.map(student => el('button', { type: 'button', class: 'student-row', disabled: store.isBlocked(), onClick: () => editStudent(student) }, icon('person'), el('span', {}, student.name)))
      : el('p', { class: 'muted' }, 'Chưa có học sinh.')),
    addForm,
    el('section', { class: 'backup-section' }, el('h3', { class: 'section-title' }, 'Sao lưu'),
      el('p', { class: 'muted' }, `Lần sao lưu gần nhất: ${formatted}`),
      el('div', { class: 'backup-actions' },
        el('button', { type: 'button', class: 'button', disabled: store.isBlocked(), onClick: () => {
          try { downloadBackup(); } catch (cause) { report(cause); }
        } }, 'Xuất dữ liệu'),
        el('button', { type: 'button', class: 'button', onClick: () => fileInput.click() }, 'Nhập dữ liệu'),
      ), fileInput,
    ),
  );
  if (ctx.focusName) name.focus();
}

export async function openSettings() {
  if (settingsOpen) return;
  settingsOpen = true;
  const content = el('div');
  const redraw = () => render(content);
  const unsubscribe = store.subscribe(redraw);
  try {
    redraw();
    await openModal({ title: 'Cài đặt', content, cancelLabel: 'Đóng' });
  } finally { unsubscribe(); settingsOpen = false; }
}
