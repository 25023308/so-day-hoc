import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import * as store from '../js/store.js';
import { isDateKey, toDateKey, prepForStudent, taughtTopics, scoresForStudent, scoreDeltas } from '../js/logic.js';

let saved;
let writes;
beforeEach(() => {
  saved = null;
  writes = 0;
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem(key) { assert.equal(key, 'sodayhoc:v1'); return saved; },
    setItem(key, value) { assert.equal(key, 'sodayhoc:v1'); saved = value; writes++; },
  } });
  store.load();
});

const values = (name = 'An') => ({ name, rate: 200000, weekdays: [1, 3], startDate: '2026-11-01' });
const add = name => store.addStudent(values(name));

test('khởi động rỗng không ghi localStorage; CRUD và lựa chọn còn sau load', () => {
  assert.equal(writes, 0);
  const first = add('An');
  const second = add('Bình');
  store.setSelectedStudent(second);
  store.updateStudent(first, { rate: 250000 });
  const expected = store.getState();
  store.load();
  assert.deepEqual(store.getState(), expected);
  assert.equal(expected.meta.selectedStudentId, second);
  assert.equal(expected.students[0].rate, 250000);
});

test('kiểm tra tên rỗng/trùng, giá, ngày và thứ; lỗi không ghi dữ liệu', () => {
  add('An');
  const original = saved;
  for (const invalid of [
    { name: ' ' }, { name: ' an ' }, { rate: 0 }, { rate: -10 }, { rate: 1.5 },
    { rate: Number.MAX_SAFE_INTEGER + 1 }, { weekdays: [7] }, { weekdays: [1, 1] }, { startDate: '2026-02-30' },
  ]) assert.throws(() => store.addStudent({ ...values('Bình'), ...invalid }));
  assert.equal(saved, original);
  assert.throws(() => store.setSelectedStudent('không có'));
});

test('ngày địa phương, năm nhuận và ngày không hợp lệ', () => {
  assert.equal(toDateKey(new Date(2026, 10, 27, 0, 1)), '2026-11-27');
  assert.equal(isDateKey('2024-02-29'), true);
  for (const date of ['2026-02-29', '2026-13-01', '2026-1-01', '', null]) assert.equal(isDateKey(date), false);
});

test('sửa học phí không thay đổi giá đã chốt trong buổi học', () => {
  const studentId = add('An');
  const next = store.getState();
  next.lessons.push({ id: 'lesson-1', studentId, date: '2026-11-02', status: 'taught', rate: 200000, reason: '', topic: 'Bài 1' });
  store.save(next);
  store.updateStudent(studentId, { rate: 300000 });
  assert.equal(store.getState().lessons[0].rate, 200000);
});

test('đánh dấu dạy/nghỉ ghi đè đúng một buổi, cho phép nội dung trống và còn sau load', () => {
  const studentId = add('An');
  store.setLesson(studentId, '2026-11-02', { status: 'taught', topic: '  Bài 1  ' });
  const first = store.getState().lessons[0];
  assert.equal(first.rate, 200000);
  assert.equal(first.topic, 'Bài 1');
  store.setLesson(studentId, '2026-11-02', { status: 'off', reason: '' });
  assert.deepEqual(store.getState().lessons, [{ ...first, status: 'off', rate: 0, topic: '', reason: '' }]);
  store.setLesson(studentId, '2026-11-02', { status: 'off', reason: 'Bận việc gia đình' });
  assert.equal(store.getState().lessons[0].reason, 'Bận việc gia đình');
  store.updateStudent(studentId, { rate: 300000 });
  store.setLesson(studentId, '2026-11-02', { status: 'taught' });
  const expected = { ...first, rate: 300000, topic: '' };
  store.load();
  assert.deepEqual(store.getState().lessons, [expected]);
});

test('buổi học của nhiều tháng và nhiều học sinh độc lập; xóa đúng đánh dấu', () => {
  const an = add('An');
  const binh = add('Bình');
  store.setLesson(an, '2026-11-02', { status: 'taught' });
  store.setLesson(an, '2026-12-02', { status: 'off', reason: 'Nghỉ' });
  store.setLesson(binh, '2026-11-02', { status: 'taught' });
  store.deleteLesson(an, '2026-11-02');
  store.load();
  assert.deepEqual(store.getState().lessons.map(item => [item.studentId, item.date]), [[an, '2026-12-02'], [binh, '2026-11-02']]);
  store.deleteLesson(an, '2026-11-02');
  assert.equal(store.getState().lessons.length, 2);
});

test('bản ghi cũ mặc định một ca; sửa số ca giữ giá gốc và tải lại không mất số ca', () => {
  const studentId = add('An');
  store.setLesson(studentId, '2026-11-02', { status: 'taught' });
  const legacy = store.getState();
  assert.equal(legacy.lessons[0].sessions, undefined);
  store.importData(store.parseImport(JSON.stringify(legacy)));
  store.updateStudent(studentId, { rate: 300000 });
  store.setLesson(studentId, '2026-11-02', { status: 'taught', sessions: 2 });
  store.load();
  const updated = store.getState().lessons;
  assert.equal(updated.length, 1);
  assert.equal(updated[0].rate, 200000);
  assert.equal(updated[0].sessions, 2);
  store.setLesson(studentId, '2026-11-02', { status: 'taught', topic: 'Đổi tên bài' });
  assert.equal(store.getState().lessons[0].sessions, 2);
  store.setLesson(studentId, '2026-11-02', { status: 'off' });
  assert.equal(store.getState().lessons[0].sessions, undefined);
});

test('số ca sai bị từ chối khi đánh dấu và khi nhập, số ca nửa buổi được giữ', () => {
  const studentId = add('An');
  store.setLesson(studentId, '2026-11-02', { status: 'taught', sessions: 0.5 });
  const before = saved;
  for (const sessions of [0, -1, 1.25, Infinity, '2', null]) {
    assert.throws(() => store.setLesson(studentId, '2026-11-02', { status: 'taught', sessions }), /Số ca/);
    const backup = store.getState();
    backup.lessons[0].sessions = sessions;
    assert.throws(() => store.parseImport(JSON.stringify(backup)), /Số ca/);
  }
  assert.equal(saved, before);
  assert.equal(store.getState().lessons[0].sessions, 0.5);
});

test('đánh dấu sai hoặc lỗi ghi không làm mất buổi cũ', () => {
  const studentId = add('An');
  store.setLesson(studentId, '2026-11-02', { status: 'taught', topic: 'Bài cũ' });
  const before = saved;
  assert.throws(() => store.setLesson('missing', '2026-11-02', { status: 'taught' }));
  assert.throws(() => store.setLesson(studentId, '2026-02-30', { status: 'off' }));
  assert.throws(() => store.setLesson(studentId, '2026-11-02', { status: 'bad' }));
  assert.equal(saved, before);
  globalThis.localStorage.setItem = () => { throw new Error('QuotaExceededError'); };
  assert.throws(() => store.setLesson(studentId, '2026-11-02', { status: 'off' }));
  assert.equal(store.getState().lessons[0].topic, 'Bài cũ');
  assert.throws(() => store.deleteLesson(studentId, '2026-11-02'));
  assert.equal(store.getState().lessons.length, 1);
});

test('xóa học sinh xóa dữ liệu liên quan, giữ dữ liệu của học sinh khác', () => {
  const first = add('An');
  const second = add('Bình');
  const next = store.getState();
  for (const studentId of [first, second]) {
    next.lessons.push({ id: `lesson-${studentId}`, studentId, date: '2026-11-02', status: 'taught', rate: 200000, reason: '', topic: 'Bài 1' });
    next.prep.push({ id: `prep-${studentId}`, studentId, date: '2026-11-02', title: 'Bài 1', done: false });
    next.scores.push({ id: `score-${studentId}`, studentId, date: '2026-11-02', title: 'Bài 1', score: 8.5 });
  }
  store.save(next);
  store.deleteStudent(first);
  for (const key of ['lessons', 'prep', 'scores']) assert.deepEqual(store.getState()[key].map(record => record.studentId), [second]);
  assert.equal(store.getState().meta.selectedStudentId, second);
  store.deleteStudent(second);
  assert.equal(store.getState().meta.selectedStudentId, null);
  store.load();
  assert.equal(store.getState().students.length, 0);
});

test('getState trả bản sao; subscribe phát sau khi lưu và hủy đăng ký được', () => {
  let calls = 0;
  const unsubscribe = store.subscribe(snapshot => {
    calls++;
    assert.deepEqual(JSON.parse(saved), snapshot);
    snapshot.students.length = 0;
  });
  add('An');
  unsubscribe();
  add('Bình');
  assert.equal(calls, 1);
  const snapshot = store.getState();
  snapshot.students.length = 0;
  assert.equal(store.getState().students.length, 2);
});

test('JSON hỏng hoặc sai schema khóa ghi, giữ nguyên dữ liệu cũ', () => {
  for (const raw of ['{không phải JSON', '{"schemaVersion":99}', 'null', '{}']) {
    saved = raw;
    store.load();
    assert.equal(store.isBlocked(), true);
    assert.match(store.getError(), /Dữ liệu cũ được giữ nguyên/);
    assert.throws(() => add('An'));
    assert.throws(() => store.save());
    assert.equal(saved, raw);
  }
});

test('localStorage bị chặn khi đọc không làm load ném lỗi', () => {
  globalThis.localStorage.getItem = () => { throw new Error('SecurityError'); };
  assert.doesNotThrow(() => store.load());
  assert.equal(store.isBlocked(), true);
  assert.throws(() => add('An'));
  assert.equal(writes, 0);
});

test('ghi thất bại giữ state cũ và có thể thử lưu lại', () => {
  add('An');
  const original = saved;
  const snapshot = store.getState();
  const setter = globalThis.localStorage.setItem;
  globalThis.localStorage.setItem = () => { throw new Error('QuotaExceededError'); };
  assert.throws(() => add('Bình'), /Thay đổi chưa được lưu/);
  assert.deepEqual(store.getState(), snapshot);
  assert.equal(saved, original);
  globalThis.localStorage.setItem = setter;
  add('Bình');
  assert.equal(store.getError(), '');
});

test('xuất/nhập vòng kín giữ nguyên toàn bộ dữ liệu và thời gian sao lưu', () => {
  const studentId = add('An');
  const full = store.getState();
  full.lessons.push({ id: 'lesson-1', studentId, date: '2026-11-02', status: 'taught', rate: 200000, reason: '', topic: 'Bài 1' });
  full.prep.push({ id: 'prep-1', studentId, date: '2026-11-04', title: 'Bài 2', done: false });
  full.scores.push({ id: 'score-1', studentId, date: '2026-11-02', title: 'Bài 1', score: 8.5 });
  store.save(full);
  const backup = store.prepareExport(new Date(2026, 10, 27, 0, 5, 9));
  assert.equal(backup.filename, 'sodayhoc-2026-11-27.json');
  assert.equal(backup.state.meta.lastExportAt, '2026-11-27T00:05:09');
  store.save(backup.state);
  const expected = store.getState();
  add('Bình');
  const candidate = store.parseImport(backup.json);
  assert.equal(store.getState().students.length, 2, 'kiểm tra file chưa được phép ghi đè');
  store.importData(candidate);
  store.load();
  assert.deepEqual(store.getState(), expected);
});

test('nhập sai cấu trúc, tham chiếu, điểm và buổi trùng không mất dữ liệu', () => {
  const studentId = add('An');
  const original = saved;
  const invalids = ['not JSON', '{}'];
  for (const mutate of [
    state => { state.schemaVersion = 2; },
    state => { delete state.prep; },
    state => { state.students.push({ ...state.students[0] }); },
    state => { state.meta.selectedStudentId = 'missing'; },
    state => { state.meta.lastExportAt = '2026-11-27T99:00:00'; },
    state => { state.scores.push({ id: 's', studentId, date: '2026-11-02', title: 'Bài 1', score: 11 }); },
    state => { state.prep.push({ id: 'p', studentId: 'missing', date: '2026-11-02', title: 'Bài 1', done: false }); },
    state => { state.lessons = ['a', 'b'].map(id => ({ id, studentId, date: '2026-11-02', status: 'off', rate: 0, reason: '', topic: '' })); },
  ]) {
    const candidate = store.getState();
    mutate(candidate);
    invalids.push(JSON.stringify(candidate));
  }
  for (const raw of invalids) {
    assert.throws(() => store.parseImport(raw), /File sao lưu không hợp lệ/);
    assert.equal(saved, original);
    try { store.importData(JSON.parse(raw)); } catch { /* Both entry points reject bad data. */ }
    assert.equal(saved, original);
  }
});

test('nhập bản hợp lệ có thể phục hồi sau lỗi dữ liệu hỏng', () => {
  add('An');
  const backup = store.prepareExport();
  saved = '{broken';
  store.load();
  store.importData(store.parseImport(backup.json));
  assert.equal(store.isBlocked(), false);
  assert.equal(store.getError(), '');
  assert.deepEqual(store.getState(), backup.state);
});

test('persist không có hoặc bị từ chối không gây lỗi khởi động', async () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  try {
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { storage: { persist: async () => { throw new Error('denied'); } } } });
    assert.equal(await store.requestPersistentStorage(), false);
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: {} });
    assert.equal(await store.requestPersistentStorage(), false);
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { storage: { persist: async () => true } } });
    assert.equal(await store.requestPersistentStorage(), true);
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'navigator', descriptor);
    else delete globalThis.navigator;
  }
});

test('thêm, tích/bỏ tích, sửa bài chuẩn bị còn sau load và không tạo buổi đã dạy', () => {
  const studentId = add('An');
  const prepId = store.addPrep(studentId, { title: '  Bài 7  ', date: '2026-11-30' });
  store.load();
  assert.deepEqual(store.getState().prep, [{ id: prepId, studentId, title: 'Bài 7', date: '2026-11-30', done: false }]);
  store.setPrepDone(prepId, true);
  store.updatePrep(prepId, { title: ' Bài 8 ', date: '2026-12-02' });
  store.load();
  assert.deepEqual(store.getState().prep, [{ id: prepId, studentId, title: 'Bài 8', date: '2026-12-02', done: true }]);
  assert.deepEqual(store.getState().lessons, []);
  store.setPrepDone(prepId, false);
  store.load();
  assert.equal(store.getState().prep[0].done, false);
});

test('xóa bài chuẩn bị không ảnh hưởng học sinh khác hoặc buổi đã dạy', () => {
  const an = add('An');
  const binh = add('Bình');
  const first = store.addPrep(an, { title: 'Bài 1', date: '2026-11-30' });
  const second = store.addPrep(binh, { title: 'Bài khác', date: '2026-11-30' });
  store.setLesson(an, '2026-11-23', { status: 'taught', topic: 'Bài đã dạy' });
  store.deletePrep(first);
  store.load();
  assert.deepEqual(store.getState().prep.map(item => item.id), [second]);
  assert.equal(store.getState().lessons[0].topic, 'Bài đã dạy');
  assert.deepEqual(prepForStudent(store.getState(), an), []);
});

test('dữ liệu bài chuẩn bị không hợp lệ hoặc lỗi ghi giữ nguyên dữ liệu cũ', () => {
  const studentId = add('An');
  const prepId = store.addPrep(studentId, { title: 'Bài 1', date: '2026-11-30' });
  const before = saved;
  assert.throws(() => store.addPrep(studentId, { title: ' ', date: '2026-11-30' }), /Tên bài/);
  assert.throws(() => store.addPrep(studentId, { title: 'Bài 2', date: '2026-02-30' }), /Ngày/);
  assert.throws(() => store.addPrep('missing', { title: 'Bài 2', date: '2026-11-30' }));
  assert.throws(() => store.updatePrep(prepId, { title: ' ' }));
  assert.throws(() => store.setPrepDone(prepId, 'true'));
  assert.throws(() => store.updatePrep('missing', { title: 'Bài 2' }));
  assert.throws(() => store.deletePrep('missing'));
  assert.equal(saved, before);
  globalThis.localStorage.setItem = () => { throw new Error('QuotaExceededError'); };
  assert.throws(() => store.setPrepDone(prepId, true));
  assert.throws(() => store.updatePrep(prepId, { title: 'Bài 2' }));
  assert.throws(() => store.deletePrep(prepId));
  assert.equal(store.getState().prep[0].done, false);
  assert.equal(store.getState().prep[0].title, 'Bài 1');
  assert.equal(saved, before);
});

test('buổi đã dạy từ lịch xuất hiện trong lịch sử, đổi sang nghỉ thì biến mất', () => {
  const studentId = add('An');
  store.setLesson(studentId, '2026-11-23', { status: 'taught', topic: 'Bài 7' });
  store.setLesson(studentId, '2026-11-25', { status: 'taught' });
  store.load();
  assert.deepEqual(taughtTopics(store.getState(), studentId).map(item => item.topic), ['Bài 7']);
  store.setLesson(studentId, '2026-11-23', { status: 'off', reason: '' });
  assert.deepEqual(taughtTopics(store.getState(), studentId), []);
});

test('thêm 6 điểm, sửa/xóa và tải lại giữ dữ liệu, chênh lệch tính lại đúng', () => {
  const studentId = add('An');
  const ids = [7.5, 8, 6.5, 9, 8.5, 9.5].map((score, index) =>
    store.addScore(studentId, { title: ` Bài ${index + 1} `, score, date: `2026-11-${String(index + 1).padStart(2, '0')}` }));
  store.load();
  assert.equal(store.getState().scores.length, 6);
  assert.equal(store.getState().scores[0].title, 'Bài 1');
  assert.deepEqual(scoreDeltas(scoresForStudent(store.getState(), studentId)).map(item => item.delta), [null, 0.5, -1.5, 2.5, -0.5, 1]);
  store.updateScore(ids[2], { title: 'Bài 3 sửa', score: 7 });
  assert.deepEqual(scoreDeltas(scoresForStudent(store.getState(), studentId)).map(item => item.delta), [null, 0.5, -1, 2, -0.5, 1]);
  store.deleteScore(ids[1]);
  store.load();
  assert.deepEqual(scoreDeltas(scoresForStudent(store.getState(), studentId)).map(item => item.delta), [null, -0.5, 2, -0.5, 1]);
  assert.equal(store.getState().scores[1].title, 'Bài 3 sửa');
});

test('điểm 0/10 lưu được; sửa ngày đổi đúng thứ tự; điểm của học sinh khác còn nguyên', () => {
  const an = add('An');
  const binh = add('Bình');
  const first = store.addScore(an, { title: 'Bài 1', score: 0, date: '2026-11-01' });
  const second = store.addScore(an, { title: 'Bài 2', score: 10, date: '2026-11-02' });
  const other = store.addScore(binh, { title: 'Bài khác', score: 8.5, date: '2026-11-02' });
  store.updateScore(first, { date: '2026-11-03' });
  assert.deepEqual(scoresForStudent(store.getState(), an).map(item => item.id), [second, first]);
  store.deleteScore(first);
  store.deleteScore(second);
  store.load();
  assert.deepEqual(scoresForStudent(store.getState(), an), []);
  assert.equal(scoresForStudent(store.getState(), binh)[0].id, other);
});

test('điểm sai, tên trống, ngày sai hoặc lỗi ghi không làm mất dữ liệu', () => {
  const studentId = add('An');
  const scoreId = store.addScore(studentId, { title: 'Bài 1', score: 8, date: '2026-11-01' });
  const before = saved;
  for (const score of [-1, 10.5, NaN, Infinity, '8.5', null]) {
    assert.throws(() => store.addScore(studentId, { title: 'Bài sai', score, date: '2026-11-01' }));
    assert.throws(() => store.updateScore(scoreId, { score }));
  }
  assert.throws(() => store.updateScore(scoreId, { title: ' ' }));
  assert.throws(() => store.updateScore(scoreId, { date: '2026-02-30' }));
  assert.throws(() => store.addScore('missing', { title: 'Bài sai', score: 8, date: '2026-11-01' }));
  assert.throws(() => store.updateScore('missing', { score: 8 }));
  assert.throws(() => store.deleteScore('missing'));
  assert.equal(saved, before);
  globalThis.localStorage.setItem = () => { throw new Error('QuotaExceededError'); };
  assert.throws(() => store.updateScore(scoreId, { score: 9 }));
  assert.throws(() => store.deleteScore(scoreId));
  assert.equal(saved, before);
  assert.equal(store.getState().scores[0].score, 8);
});
