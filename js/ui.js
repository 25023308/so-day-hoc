/** Text children always become text nodes; raw HTML is never accepted. */
export function el(tag, attributes = {}, ...children) {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    if (value == null || value === false) continue;
    if (/^on/i.test(name)) {
      if (typeof value !== 'function') throw new TypeError('Event handlers must be functions.');
      element.addEventListener(name.slice(2).toLowerCase(), value);
    } else {
      if (['innerHTML', 'outerHTML', 'srcdoc'].includes(name)) {
        throw new TypeError('Raw HTML is not supported.');
      }
      if (['href', 'src', 'action', 'formaction', 'xlink:href'].includes(name.toLowerCase()) &&
          /^\s*(?:javascript|data|vbscript):/i.test(String(value).replace(/[\u0000-\u0020]/g, ''))) {
        throw new TypeError('Unsafe URL.');
      }
      element.setAttribute(name === 'className' ? 'class' : name, value === true ? '' : String(value));
    }
  }
  for (const child of children.flat(Infinity)) {
    if (child != null && child !== false) {
      element.append(child instanceof Node ? child : document.createTextNode(String(child)));
    }
  }
  return element;
}

export const h = el;

export function esc(value) {
  const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(value ?? '').replace(/[&<>"']/g, character => entities[character]);
}

const iconPaths = {
  notebook: ['M5 3h13a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z', 'M8 3v18M11 8h5M11 11h4'],
  calendar: ['M7 3v4M17 3v4M3 10h18', 'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z'],
  salary: ['M4 6h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Z', 'M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z'],
  prep: ['M3 6l2 2 3-4M11 6h10M3 14l2 2 3-4M11 14h10M11 21h10'],
  scores: ['M3 19l6-7 5 3 7-11'],
  person: ['M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z', 'M4 21v-2a8 8 0 0 1 16 0v2'],
  plus: ['M12 4v16M4 12h16'],
  previous: ['M15 5l-7 7 7 7'],
  next: ['M9 5l7 7-7 7'],
  check: ['M5 12l4 4L19 6'],
  archive: ['M3 4h18v5H3zM5 9v11h14V9M10 13h4'],
  settings: ['M9 3h6l.5 3 2 1.2 2.8-1 3 5.2-2.3 2v2.3l2.3 2-3 5.2-2.8-1-2 1.2-.5 3H9l-.5-3-2-1.2-2.8 1-3-5.2 2.3-2v-2.3l-2.3-2 3-5.2 2.8 1 2-1.2Z', 'M16 14.5a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z'],
};

export function icon(name) {
  const namespace = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(namespace, 'svg');
  const attributes = { class: 'icon', viewBox: name === 'settings' ? '-1 0 26 29' : '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', focusable: 'false' };
  for (const [key, value] of Object.entries(attributes)) svg.setAttribute(key, value);
  for (const data of iconPaths[name] ?? []) {
    const path = document.createElementNS(namespace, 'path');
    path.setAttribute('d', data);
    svg.append(path);
  }
  return svg;
}

let modalSequence = 0;

/** Resolves true on confirmation, null on cancellation (button, backdrop or Escape).
 * content accepts a Node or plain text; omit confirmLabel for a cancel-only modal.
 */
export function openModal({ title, content = null, confirmLabel = null, cancelLabel = 'Hủy', onConfirm = null } = {}) {
  return new Promise(resolve => {
    const previousFocus = document.activeElement;
    const titleId = `modal-title-${++modalSequence}`;
    const dialog = el('dialog', { class: 'modal', 'aria-labelledby': titleId });
    const cancelButton = el('button', { class: 'button', type: 'button', autofocus: true, onClick: () => dialog.close() }, cancelLabel);
    const actions = el('div', { class: 'modal-actions' }, cancelButton);
    const message = el('p', { class: 'form-error', role: 'alert', hidden: true });
    let result = null;
    if (confirmLabel) {
      let busy = false;
      const confirm = async event => {
        event.preventDefault();
        if (busy || (content instanceof HTMLFormElement && !content.reportValidity())) return;
        busy = true;
        confirmButton.disabled = true;
        try {
          if (onConfirm && await onConfirm() === false) return;
          result = true;
          dialog.close();
        } catch (cause) {
          message.textContent = cause.message || 'Không thể hoàn tất thao tác.';
          message.hidden = false;
        } finally {
          busy = false;
          confirmButton.disabled = false;
        }
      };
      const confirmButton = el('button', { class: 'button button-primary', type: 'button', onClick: confirm }, confirmLabel);
      if (content instanceof HTMLFormElement) content.addEventListener('submit', confirm);
      actions.append(confirmButton);
    }
    dialog.append(el('h2', { class: 'modal-title', id: titleId }, title ?? ''), el('div', { class: 'modal-body' }, content), message, actions);
    // Pointer must start and end outside the box, so dragging from inside cannot dismiss it.
    const outside = event => {
      const bounds = dialog.getBoundingClientRect();
      return event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom;
    };
    let startedOutside = false;
    dialog.addEventListener('pointerdown', event => { startedOutside = event.target === dialog && outside(event); });
    dialog.addEventListener('click', event => {
      if (startedOutside && event.target === dialog && outside(event)) dialog.close();
      startedOutside = false;
    });
    dialog.addEventListener('close', () => {
      dialog.remove();
      if (previousFocus?.isConnected) previousFocus.focus();
      resolve(result);
    }, { once: true });
    document.body.append(dialog);
    dialog.showModal();
  });
}

export function studentTabs(state, onSelect, { expandedId } = {}) {
  return el('div', { class: 'student-tabs', 'aria-label': 'Chọn học sinh' }, state.students.map(student =>
    el('button', {
      type: 'button', class: 'student-tab', 'aria-pressed': String(student.id === state.meta.selectedStudentId),
      'aria-expanded': expandedId === undefined ? null : String(student.id === expandedId),
      onClick: () => onSelect(student.id),
    }, el('span', { class: 'student-tab-face' },
      el('span', { class: 'student-name' }, student.name),
      expandedId === undefined ? null : icon('next'))),
  ));
}

export function emptyStudents(onSettings) {
  return el('section', { class: 'empty-state' },
    el('img', { class: 'empty-notebook', src: './images/notebook.svg', width: 360, height: 176, alt: '' }),
    el('div', { class: 'empty-copy' },
      el('h2', {}, 'Chưa có học sinh'),
      el('p', {}, 'Thêm học sinh đầu tiên để ghi lịch dạy, soạn bài và theo dõi điểm.'),
      el('button', { type: 'button', class: 'button button-primary', onClick: onSettings }, icon('plus'), 'Thêm học sinh')),
  );
}

export function monthHeading(year, month, onChange) {
  const arrow = (name, label, offset, disabled) => el('button', {
    type: 'button', class: `icon-button month-arrow month-${name}`, 'aria-label': label,
    disabled, onClick: () => onChange(offset),
  }, icon(name));
  return el('div', { class: 'month-heading' },
    arrow('previous', 'Tháng trước', -1, year === 1 && month === 1),
    el('h2', { class: 'month-title', 'aria-live': 'polite' },
      `Tháng ${month}`, el('span', { class: 'month-year' }, ` ${year}`)),
    arrow('next', 'Tháng sau', 1, year === 9999 && month === 12));
}

// Draw the date ourselves and let the native picker cover the entire field.
export function dateField(label, value, onChange = () => {}) {
  const display = el('span', { class: 'date-field-value', 'aria-hidden': 'true' });
  const input = el('input', { type: 'date', value, required: true, onInput: sync, onChange: sync });
  function sync() {
    display.textContent = input.value ? input.value.split('-').reverse().join('/') : 'Chọn ngày';
    onChange();
  }
  display.textContent = value ? value.split('-').reverse().join('/') : 'Chọn ngày';
  return { input, field: el('label', { class: 'field date-field' },
    el('span', {}, label),
    el('span', { class: 'date-field-control' }, display, icon('calendar'), input),
  ) };
}
