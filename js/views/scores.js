import { el, icon, openModal, emptyStudents, dateField } from '../ui.js';
import { toDateKey, scoresForStudent, scoreDeltas, scoreChartData, scoreTrend, parseScoreInput, formatScore, formatDayMonth } from '../logic.js';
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
  const trend = scoreTrend(data.points);
  const latest = data.points.at(-1);
  box.append(el('div', { class: 'chart-heading' },
    el('div', {}, el('h2', {}, 'Điểm gần nhất'),
      el('span', { class: 'chart-value' }, formatScore(latest.score), el('small', {}, ' / 10'))),
    el('span', { class: 'chart-lesson' }, latest.title)));
  const svg = svgElement('svg', { viewBox: `0 0 ${data.width} ${data.height}`, role: 'img', 'aria-label': 'Đồ thị điểm theo thứ tự bài, thang điểm từ 0 đến 10' });
  svg.append(svgElement('title', {}, 'Điểm các bài gần nhất'));
  const points = data.points.map(point => `${point.x},${point.y}`).join(' ');
  if (data.points.length > 1) {
    const baseline = data.ticks[0].y;
    svg.append(svgElement('polygon', { class: 'score-area', points: `${data.points[0].x},${baseline} ${points} ${latest.x},${baseline}` }));
  }
  for (const tick of data.ticks) {
    svg.append(svgElement('line', { x1: 28, x2: 308, y1: tick.y, y2: tick.y, class: 'score-grid-line' }),
      svgElement('text', { x: 20, y: tick.y, 'text-anchor': 'end', 'dominant-baseline': 'middle', class: 'score-axis-label' }, String(tick.value)));
  }
  if (data.points.length > 1) svg.append(svgElement('polyline', { class: 'score-line', points }));
  if (trend) {
    const clip = svgElement('clipPath', { id: 'score-trend-clip' });
    const [bottom,, top] = data.ticks;
    clip.append(svgElement('rect', { x: 28, width: 280, y: top.y, height: bottom.y - top.y }));
    svg.append(clip, svgElement('line', {
      class: 'score-trend-line', x1: trend[0].x, y1: trend[0].y, x2: trend[1].x, y2: trend[1].y,
      'clip-path': 'url(#score-trend-clip)',
    }));
  }
  for (const point of data.points) {
    const dot = svgElement('circle', { cx: point.x, cy: point.y, r: 4, class: 'score-dot' });
    dot.append(svgElement('title', {}, `${point.label} · ${point.title}: ${formatScore(point.score)}`));
    svg.append(dot, svgElement('text', { x: point.x, y: 171, 'text-anchor': 'middle', class: 'score-axis-label' }, point.label));
  }
  box.append(svg);
  if (trend) box.append(el('div', { class: 'score-legend' },
    el('span', {}, el('i', { class: 'score-key', 'aria-hidden': 'true' }), 'Điểm'),
    el('span', {}, el('i', { class: 'score-key score-key-trend', 'aria-hidden': 'true' }), 'Hồi quy tuyến tính'),
  ));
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
  const date = dateField('Ngày', item?.date ?? toDateKey(new Date()));
  const form = el('form', { class: 'score-form' },
    el('label', { class: 'field' }, el('span', {}, 'Tên bài'), title),
    el('label', { class: 'field' }, el('span', {}, 'Điểm (0–10)'), score), scoreError,
    date.field,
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
      const values = { title: title.value, score: parseScoreInput(score.value), date: date.input.value };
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
  const visible = (showAll ? [...scores] : scores.slice(-4)).reverse();
  const list = el('ul', { class: 'score-list', 'aria-label': 'Danh sách điểm' }, visible.map(item => {
    const deltaLabel = item.delta === null ? '–' : item.delta > 0 ? `+${formatScore(item.delta)}` : item.delta < 0 ? `−${formatScore(-item.delta)}` : '0';
    const deltaClass = item.delta > 0 ? 'score-positive' : item.delta < 0 ? 'score-negative' : '';
    return el('li', {}, el('button', { type: 'button', class: 'score-row', disabled: store.isBlocked(), 'aria-label': `Sửa điểm ${item.title}, ${formatScore(item.score)}, ngày ${formatDayMonth(item.date)}`, onClick: () => { void editScore(student, item); } },
      el('span', { class: 'score-title' }, item.title),
      el('span', { class: 'score-value' }, formatScore(item.score)),
      el('span', { class: `score-delta ${deltaClass}` }, deltaLabel),
    ));
  }));
  const table = el('section', { class: 'score-card', 'aria-label': 'Bảng điểm' },
    el('div', { class: 'score-card-heading' }, el('h2', {}, 'Bảng điểm'),
      el('button', { type: 'button', class: 'button button-primary score-add', disabled: store.isBlocked(), onClick: () => { void editScore(student); } }, icon('plus'), 'Thêm điểm')),
  );
  if (scores.length) table.append(el('div', { class: 'score-column-labels', 'aria-hidden': 'true' },
    el('span', {}, 'Bài'), el('span', {}, 'Điểm'), el('span', {}, 'Thay đổi')), list);
  if (!showAll && scores.length > 4) table.append(el('button', { type: 'button', class: 'text-button score-show-all', onClick: () => {
    showAll = true;
    render(container, ctx);
  } }, 'Xem tất cả'));
  container.replaceChildren(chart(scores), table);
}
