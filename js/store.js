import { toDateKey, validateState, validateStudent, validatePrep, validateScore, lessonOf, isDateKey, isSessionCount, lessonSessions } from './logic.js';

export const STORAGE_KEY = 'sodayhoc:v1';
const clone = value => JSON.parse(JSON.stringify(value));
const emptyState = () => ({ schemaVersion: 1, students: [], lessons: [], prep: [], scores: [], meta: { selectedStudentId: null, lastExportAt: null } });
let state = emptyState();
let error = '';
let blocked = false;
const listeners = new Set();

export function newId() {
  return `id-${Date.now().toString(36)}-${(++newId.counter).toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
newId.counter = 0;

export function migrate(data) {
  // Version 1 is the first schema; future migration steps belong here.
  validateState(data);
  return clone(data);
}

function notify() {
  for (const listener of listeners) {
    try { listener(getState()); } catch (cause) { console.error('Không thể cập nhật giao diện.', cause); }
  }
}

export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const getState = () => clone(state);
export const getError = () => error;
export const isBlocked = () => blocked;

export function load() {
  try {
    const raw = globalThis.localStorage.getItem(STORAGE_KEY);
    const next = raw === null ? emptyState() : migrate(JSON.parse(raw));
    state = next;
    blocked = false;
    error = '';
  } catch (cause) {
    blocked = true;
    error = `Không đọc được dữ liệu đã lưu: ${cause.message} Dữ liệu cũ được giữ nguyên; các thay đổi đang bị khóa. Bạn có thể tải lại hoặc nhập bản sao lưu hợp lệ trong Cài đặt.`;
  }
  notify();
  return getState();
}

function commit(next, allowReplace = false) {
  if (blocked && !allowReplace) throw new Error(error);
  validateState(next);
  const snapshot = clone(next);
  try {
    globalThis.localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    error = 'Không lưu được dữ liệu trên thiết bị (bộ nhớ đầy hoặc quyền lưu trữ bị chặn). Thay đổi chưa được lưu; dữ liệu trước đó được giữ nguyên.';
    notify();
    throw new Error(error);
  }
  state = snapshot;
  error = '';
  blocked = false;
  notify();
  return getState();
}

export function save(next = state) { return commit(next); }

export function addStudent(values) {
  validateStudent(values, state.students);
  const student = { id: newId(), name: values.name.trim(), rate: values.rate, weekdays: [...values.weekdays], startDate: values.startDate };
  const next = getState();
  next.students.push(student);
  next.meta.selectedStudentId ??= student.id;
  commit(next);
  return student.id;
}

export function updateStudent(studentId, values) {
  const next = getState();
  const student = next.students.find(item => item.id === studentId);
  if (!student) throw new Error('Không tìm thấy học sinh.');
  const updated = { ...student, ...values, id: studentId };
  validateStudent(updated, next.students, studentId);
  Object.assign(student, { name: updated.name.trim(), rate: updated.rate, weekdays: [...updated.weekdays], startDate: updated.startDate });
  return commit(next);
}

export function deleteStudent(studentId) {
  const next = getState();
  if (!next.students.some(student => student.id === studentId)) throw new Error('Không tìm thấy học sinh.');
  next.students = next.students.filter(student => student.id !== studentId);
  for (const key of ['lessons', 'prep', 'scores']) next[key] = next[key].filter(record => record.studentId !== studentId);
  if (next.meta.selectedStudentId === studentId) next.meta.selectedStudentId = next.students[0]?.id ?? null;
  return commit(next);
}

export function setSelectedStudent(studentId) {
  const next = getState();
  if (!next.students.some(student => student.id === studentId)) throw new Error('Không tìm thấy học sinh.');
  next.meta.selectedStudentId = studentId;
  return commit(next);
}

export function setLesson(studentId, date, { status, topic = '', reason = '', sessions } = {}) {
  const next = getState();
  const student = next.students.find(item => item.id === studentId);
  if (!student) throw new Error('Không tìm thấy học sinh.');
  if (!isDateKey(date)) throw new Error('Ngày đánh dấu không hợp lệ.');
  if (!['taught', 'off'].includes(status) || typeof topic !== 'string' || typeof reason !== 'string') {
    throw new Error('Thông tin đánh dấu không hợp lệ.');
  }
  const previous = lessonOf(next, studentId, date);
  const alreadyTaught = previous?.status === 'taught';
  const record = {
    id: previous?.id ?? newId(), studentId, date, status,
    rate: status === 'taught' ? (alreadyTaught ? previous.rate : student.rate) : 0,
    topic: status === 'taught' ? topic.trim() : '',
    reason: status === 'off' ? reason.trim() : '',
  };
  if (status === 'taught') {
    const count = sessions === undefined ? (alreadyTaught ? lessonSessions(previous) : 1) : sessions;
    if (!isSessionCount(count)) throw new Error('Số ca phải từ 0,5 trở lên và tăng theo nấc 0,5.');
    if (count !== 1) record.sessions = count;
  }
  if (previous) next.lessons[next.lessons.indexOf(previous)] = record;
  else next.lessons.push(record);
  return commit(next);
}

export function deleteLesson(studentId, date) {
  const next = getState();
  next.lessons = next.lessons.filter(item => item.studentId !== studentId || item.date !== date);
  return commit(next);
}

export function addPrep(studentId, { title, date } = {}) {
  const next = getState();
  if (!next.students.some(student => student.id === studentId)) throw new Error('Không tìm thấy học sinh.');
  const item = { id: newId(), studentId, title, date, done: false };
  validatePrep(item);
  item.title = item.title.trim();
  next.prep.push(item);
  commit(next);
  return item.id;
}

export function updatePrep(prepId, values = {}) {
  const next = getState();
  const item = next.prep.find(record => record.id === prepId);
  if (!item) throw new Error('Không tìm thấy bài chuẩn bị.');
  const updated = { ...item, title: values.title ?? item.title, date: values.date ?? item.date };
  validatePrep(updated);
  item.title = updated.title.trim();
  item.date = updated.date;
  return commit(next);
}

export function setPrepDone(prepId, done) {
  const next = getState();
  const item = next.prep.find(record => record.id === prepId);
  if (!item) throw new Error('Không tìm thấy bài chuẩn bị.');
  validatePrep({ ...item, done });
  item.done = done;
  return commit(next);
}

export function deletePrep(prepId) {
  const next = getState();
  if (!next.prep.some(item => item.id === prepId)) throw new Error('Không tìm thấy bài chuẩn bị.');
  next.prep = next.prep.filter(item => item.id !== prepId);
  return commit(next);
}

export function addScore(studentId, { title, score, date } = {}) {
  const next = getState();
  if (!next.students.some(student => student.id === studentId)) throw new Error('Không tìm thấy học sinh.');
  const item = { id: newId(), studentId, title, score, date };
  validateScore(item);
  item.title = item.title.trim();
  next.scores.push(item);
  commit(next);
  return item.id;
}

export function updateScore(scoreId, values = {}) {
  const next = getState();
  const item = next.scores.find(record => record.id === scoreId);
  if (!item) throw new Error('Không tìm thấy bài ghi điểm.');
  const { title = item.title, score = item.score, date = item.date } = values;
  validateScore({ title, score, date });
  Object.assign(item, { title: title.trim(), score, date });
  return commit(next);
}

export function deleteScore(scoreId) {
  const next = getState();
  if (!next.scores.some(item => item.id === scoreId)) throw new Error('Không tìm thấy bài ghi điểm.');
  next.scores = next.scores.filter(item => item.id !== scoreId);
  return commit(next);
}

export function parseImport(json) {
  try { return migrate(JSON.parse(json)); }
  catch (cause) { throw new Error(`File sao lưu không hợp lệ: ${cause.message}`); }
}

// Call only after the user has confirmed replacement in the UI.
export function importData(data) { return commit(migrate(data), true); }

export function prepareExport(date = new Date()) {
  if (blocked) throw new Error(error);
  const next = getState();
  const time = [date.getHours(), date.getMinutes(), date.getSeconds()].map(value => String(value).padStart(2, '0')).join(':');
  next.meta.lastExportAt = `${toDateKey(date)}T${time}`;
  validateState(next);
  return { filename: `sodayhoc-${toDateKey(date)}.json`, json: JSON.stringify(next, null, 2), state: next };
}

export async function requestPersistentStorage() {
  try { return await globalThis.navigator?.storage?.persist?.() ?? false; }
  catch { return false; }
}
