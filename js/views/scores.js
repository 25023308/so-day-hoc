import { el, icon, openModal, emptyStudents } from '../ui.js';
import { toDateKey, scoresForStudent, scoreDeltas, scoreChartData, parseScoreInput, formatScore, formatDayMonth } from '../logic.js';
import * as store from '../store.js';

let activeStudentId = null;
let showAll = false;
let editorSequence = 0;

function svgElement(tag, attributes = {}, text = null) {
  const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, String(value));
  if (text !== null) element.textContent = text;
  return element;
}

function chart(scores) {
  const box = el('div', { class: 'score-chart' });
  const data = scoreChartData(scores);
  if (!data.points.length) {
    box.append(el('p', { class: 'score-chart-empty' }, 'Chưa có điểm'));
    return box;
  }
  const svg = svgElement('svg', { viewBox: `0 0 ${data.width} ${data.height}`, role: 'img', 'aria-label': 'Đồ thị điểm theo thứ tự bài, thang điểm từ 0 đến 10' });
  svg.append(svgElement('title', {}, 'Điểm các bài gần nhất'));
  for (const tick of data.ticks) {
    svg.append(svgElement('line', { x1: 28, x2: 308, y1: tick.y, y2: tick.y, class: 'score-grid-line' }),
      svgElement('text', { x: 20, y: tick.y, 'text-anchor': 'end', 'dominant-baseline': 'middle', class: 'score-axis-label' }, String(tick.value)));
  }
  if (data.points.length > 1) svg.append(svgElement('polyline', { class: 'score-line', points: data.points.map(point => `${point.x},${point.y}`).join(' ') }));
  for (const point of data.points) {
    const dot = svgElement('circle', { cx: point.x, cy: point.y, r: 4, class: 'score-dot' });
    dot.append(svgElement('title', {}, `${point.label} · ${point.title}: ${formatScore(point.score)}`));
    svg.append(dot, svgElement('text', { x: point.x, y: 171, 'text-anchor': 'middle', class: 'score-axis-label' }, point.label));
  }
  box.append(svg);
  return box;
}

function editScore(student, item = null) {
  const title = el('input', { type: 'text', value: item?.title ?? '', required: true, placeholder: 'Tên bài', autocomplete: 'off' });
  const errorId = `score-input-error-${++editorSequence}`;
  const scoreError = el('p', { class: 'form-error', id: errorId, role: 'alert', hidden: true });
  const validateInput = () => {
    try {
      parseScoreInput(score.value);
      scoreError.hidden = true;
      score.removeAttribute('aria-invalid');
      return true;
    } catch (cause) {
      scoreError.textContent = cause.message;
      scoreError.hidden = false;
      score.setAttribute('aria-invalid', 'true');
      return false;
    }
  };
  // Text + inputmode keeps malformed input available for our inline error message.
  const score = el('input', { type: 'text', inputmode: 'decimal', value: item?.score ?? '', placeholder: 'Ví dụ: 7.5', autocomplete: 'off', 'aria-describedby': errorId, onInput: validateInput });
  const date = el('input', { type: 'date', value: item?.date ?? toDateKey(new Date()), required: true });
  const form = el('form', { class: 'score-form' },
    el('label', { class: 'field' }, el('span', {}, 'Tên bài'), title),
    el('label', { class: 'field' }, el('span', {}, 'Điểm (0–10)'), score), scoreError,
    el('label', { class: 'field' }, el('span', {}, 'Ngày'), date),
  );
  if (item) form.append(el('button', { type: 'button', class: 'button', onClick: async () => {
    const deleted = await openModal({
      title: 'Xóa điểm?', content: `Xóa điểm của “${item.title}”? Thao tác này không thể hoàn tác.`, confirmLabel: 'Xóa điểm',
      onConfirm: () => store.deleteScore(item.id),
    });
    if (deleted) form.closest('dialog')?.close();
  } }, 'Xóa điểm'));
  return openModal({
    title: item ? 'Sửa điểm' : 'Thêm điểm', content: form, confirmLabel: 'Lưu',
    onConfirm: () => {
      if (!validateInput()) { score.focus(); return false; }
      const values = { title: title.value, score: parseScoreInput(score.value), date: date.value };
      if (item) store.updateScore(item.id, values);
      else store.addScore(student.id, values);
    },
  });
}

export function render(container, ctx = {}) {
  const state = store.getState();
  const student = state.students.find(item => item.id === state.meta.selectedStudentId) ?? state.students[0];
  if (activeStudentId !== student?.id) showAll = false;
  activeStudentId = student?.id ?? null;
  if (!student) {
    container.replaceChildren(emptyStudents(ctx.openSettings ?? (() => {})));
    return;
  }
  const scores = scoreDeltas(scoresForStudent(state, student.id));
  const visible = showAll ? scores : scores.slice(-4);
  const list = el('ul', { class: 'score-list', 'aria-label': 'Danh sách điểm' }, visible.map(item => {
    const deltaLabel = item.delta === null ? '–' : item.delta > 0 ? `+${formatScore(item.delta)}` : item.delta < 0 ? `−${formatScore(-item.delta)}` : '0';
    const deltaClass = item.delta > 0 ? 'score-positive' : item.delta < 0 ? 'score-negative' : '';
    return el('li', {}, el('button', { type: 'button', class: 'score-row', disabled: store.isBlocked(), 'aria-label': `Sửa điểm ${item.title}, ${formatScore(item.score)}, ngày ${formatDayMonth(item.date)}`, onClick: () => { void editScore(student, item); } },
      el('span', { class: 'score-title' }, item.title),
      el('span', { class: 'score-value' }, formatScore(item.score)),
      el('span', { class: `score-delta ${deltaClass}` }, deltaLabel),
    ));
  }));
  const nodes = [chart(scores), list];
  if (!showAll && scores.length > 4) nodes.push(el('button', { type: 'button', class: 'text-button score-show-all', onClick: () => {
    showAll = true;
    render(container, ctx);
  } }, 'Xem tất cả'));
  nodes.push(el('button', { type: 'button', class: 'button button-primary score-add', disabled: store.isBlocked(), onClick: () => { void editScore(student); } }, icon('plus'), 'Thêm điểm'));
  container.replaceChildren(...nodes);
}
