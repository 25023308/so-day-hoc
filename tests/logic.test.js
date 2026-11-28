import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import * as logic from '../js/logic.js';

const stateOf = (overrides = {}) => ({
  schemaVersion: 1,
  students: [{ id: 'an', name: 'An', rate: 300000, weekdays: [1, 3], startDate: '2026-11-01' }],
  lessons: [], prep: [], scores: [], meta: { selectedStudentId: 'an', lastExportAt: null },
  ...overrides,
});
const lesson = (date, status = 'taught', rate = 200000, studentId = 'an') => ({
  id: `${studentId}-${date}`, studentId, date, status, rate, reason: '', topic: '',
});
const zero = () => ({ taughtCount: 0, offCount: 0, total: 0, missingDates: [] });

test('đếm số ca qua hai tháng, tính cả hai đầu và chỉ tính ngày đã dạy của học sinh', () => {
  const state = stateOf({ lessons: [
    lesson('2026-09-09'),
    { ...lesson('2026-09-10'), sessions: 0.5 },
    lesson('2026-09-15', 'off', 0),
    lesson('2026-09-16'),
    { ...lesson('2026-10-10'), sessions: 2 },
    lesson('2026-10-10', 'taught', 200000, 'binh'),
    lesson('2026-10-11'),
  ] });
  assert.equal(logic.taughtSessionsInRange(state, 'an', '2026-09-10', '2026-10-10'), 3.5);
  assert.equal(logic.taughtSessionsInRange(state, 'an', '2026-09-10', '2026-09-10'), 0.5);
  assert.equal(logic.taughtSessionsInRange(state, 'an', '2026-10-12', '2026-10-31'), 0);
  assert.equal(logic.taughtSessionsInRange(state, 'an', '2026-10-10', '2026-09-10'), null);
  assert.equal(logic.taughtSessionsInRange(state, 'an', '', '2026-10-10'), null);
});

test('lương tháng tính số ca nhân giá đã chốt, làm tròn đến đồng và giữ số ngày nghỉ', () => {
  const state = stateOf({ lessons: [
    { ...lesson('2026-11-02', 'taught', 200001), sessions: 0.5 },
    { ...lesson('2026-11-04'), sessions: 2 },
    lesson('2026-11-05', 'off', 0),
  ] });
  assert.deepEqual(logic.monthSummary(state, 'an', 2026, 11, '2026-11-06'), {
    taughtCount: 2.5, offCount: 1, total: 500001, missingDates: [],
  });
  assert.equal(logic.monthTotal(state, 2026, 11, '2026-11-06'), 500001);
});

test('toDateKey và parseDateKey chuyển đổi ngày địa phương hai chiều', () => {
  const date = new Date(2026, 0, 2, 23, 59);
  assert.equal(logic.toDateKey(date), '2026-01-02');
  const parsed = logic.parseDateKey('2026-01-02');
  assert.ok(parsed instanceof Date);
  assert.equal(parsed.getFullYear(), 2026);
  assert.equal(parsed.getMonth(), 0);
  assert.equal(parsed.getDate(), 2);
  assert.equal(parsed.getHours(), 0);
  assert.equal(logic.toDateKey(parsed), '2026-01-02');
  assert.equal(date.getHours(), 23, 'không sửa Date đầu vào');
});

test('ngày gần nửa đêm không lệch UTC+7 hoặc múi giờ âm', () => {
  const moduleUrl = new URL('../js/logic.js', import.meta.url).href;
  for (const timezone of ['Asia/Ho_Chi_Minh', 'America/Los_Angeles']) {
    const result = spawnSync(process.execPath, ['--input-type=module', '-e', `
      import assert from 'node:assert/strict';
      import { toDateKey, parseDateKey } from ${JSON.stringify(moduleUrl)};
      assert.equal(toDateKey(new Date(2026, 10, 1, 0, 1)), '2026-11-01');
      assert.equal(toDateKey(new Date(2026, 10, 1, 23, 59)), '2026-11-01');
      assert.equal(parseDateKey('2026-11-01').getDate(), 1);
      assert.equal(parseDateKey('2026-11-01').getHours(), 0);
    `], { env: { ...process.env, TZ: timezone }, encoding: 'utf8' });
    assert.equal(result.status, 0, `${timezone}: ${result.stderr}`);
  }
});

test('parseDateKey chấp nhận năm nhuận và từ chối ngày sai', () => {
  assert.equal(logic.toDateKey(logic.parseDateKey('2028-02-29')), '2028-02-29');
  for (const key of ['2026-02-29', '2028-02-30', '2026-13-01', '2026-00-01', '2026-11-31', '2026-1-02', '', null]) {
    assert.throws(() => logic.parseDateKey(key), RangeError);
  }
});

for (const [year, month, count, weeks] of [[2026, 2, 28, 5], [2028, 2, 29, 5], [2026, 11, 30, 6], [2026, 12, 31, 5]]) {
  test(`monthGrid: tháng ${month}/${year} đủ ${count} ngày và ${weeks} tuần`, () => {
    const grid = logic.monthGrid(year, month);
    assert.equal(grid.length, weeks);
    assert.ok(grid.every(week => week.length === 7));
    const days = grid.flat().filter(Boolean);
    assert.equal(days.length, count);
    assert.deepEqual(days.map(cell => cell.day), Array.from({ length: count }, (_, index) => index + 1));
    assert.deepEqual(days[0], { day: 1, dateKey: `${year}-${String(month).padStart(2, '0')}-01` });
    for (const week of grid) week.forEach((cell, column) => {
      if (cell) {
        assert.equal((logic.parseDateKey(cell.dateKey).getDay() + 6) % 7, column);
        assert.equal(logic.parseDateKey(cell.dateKey).getDate(), cell.day);
      } else assert.equal(cell, null);
    });
  });
}

test('tháng 11/2026: ngày 1 ở CN, ngày 30 ở T2 hàng thứ sáu', () => {
  const grid = logic.monthGrid(2026, 11);
  assert.deepEqual(grid[0], [null, null, null, null, null, null, { day: 1, dateKey: '2026-11-01' }]);
  assert.deepEqual(grid[5], [{ day: 30, dateKey: '2026-11-30' }, null, null, null, null, null, null]);
});

test('tháng tròn 4 tuần, bắt đầu T2 không thêm hàng rỗng', () => {
  const grid = logic.monthGrid(2027, 2);
  assert.equal(grid.length, 4);
  assert.ok(grid.flat().every(Boolean));
  assert.equal(grid[0][0].day, 1);
  assert.equal(grid[3][6].day, 28);
});

test('lịch đầu/cuối năm: tháng 12/2026 và tháng 1/2027 độc lập', () => {
  const december = logic.monthGrid(2026, 12).flat().filter(Boolean);
  const january = logic.monthGrid(2027, 1).flat().filter(Boolean);
  assert.equal(december.at(-1).dateKey, '2026-12-31');
  assert.equal(january[0].dateKey, '2027-01-01');
  assert.equal(january.length, 31);
  assert.equal(logic.monthGrid(2027, 1)[0][4].day, 1);
});

test('monthGrid từ chối tháng ngoài 1–12 hoặc năm không hợp lệ', () => {
  for (const month of [0, 13, 1.5, '11']) assert.throws(() => logic.monthGrid(2026, month), RangeError);
  assert.throws(() => logic.monthGrid(NaN, 1), RangeError);
});

test('shiftMonth đổi tháng qua đầu/cuối năm và chặn vượt giới hạn', () => {
  assert.deepEqual(logic.shiftMonth(2026, 12, 1), { year: 2027, month: 1 });
  assert.deepEqual(logic.shiftMonth(2027, 1, -1), { year: 2026, month: 12 });
  assert.deepEqual(logic.shiftMonth(2028, 2, -1), { year: 2028, month: 1 });
  assert.throws(() => logic.shiftMonth(1, 1, -1), RangeError);
  assert.throws(() => logic.shiftMonth(9999, 12, 1), RangeError);
});

test('lessonOf tra đúng học sinh và ngày, không có thì trả null', () => {
  const state = stateOf({ lessons: [lesson('2026-11-02'), lesson('2026-11-02', 'off', 0, 'binh')] });
  assert.deepEqual(logic.lessonOf(state, 'an', '2026-11-02'), state.lessons[0]);
  assert.equal(logic.lessonOf(state, 'binh', '2026-11-02').status, 'off');
  assert.equal(logic.lessonOf(state, 'an', '2026-11-03'), null);
  assert.equal(logic.lessonOf({}, 'an', '2026-11-02'), null);
});

test('monthSummary: bắt đầu giữa tháng, hôm nay và tương lai không thiếu', () => {
  const state = stateOf();
  state.students[0].startDate = '2026-11-10';
  assert.deepEqual(logic.monthSummary(state, 'an', 2026, 11, '2026-11-18'), {
    ...zero(), missingDates: ['2026-11-11', '2026-11-16'],
  });
});

test('ngày bắt đầu được tính là thiếu nếu thuộc lịch và trước hôm nay', () => {
  const state = stateOf();
  state.students[0].startDate = '2026-11-11';
  assert.deepEqual(logic.monthSummary(state, 'an', 2026, 11, '2026-11-12').missingDates, ['2026-11-11']);
});

test('ngày off không thiếu và không có lương kể cả có rate', () => {
  const state = stateOf({ lessons: [lesson('2026-11-02', 'off', 200000), lesson('2026-11-04')] });
  assert.deepEqual(logic.monthSummary(state, 'an', 2026, 11, '2026-11-05'), {
    taughtCount: 1, offCount: 1, total: 200000, missingDates: [],
  });
});

test('lương lấy rate từng buổi, thay đổi học phí không đổi tiền cũ', () => {
  const state = stateOf({ lessons: [lesson('2026-11-02', 'taught', 200000), lesson('2026-11-04', 'taught', 250000)] });
  assert.equal(logic.monthSummary(state, 'an', 2026, 11, '2026-11-05').total, 450000);
  state.students[0].rate = 900000;
  assert.equal(logic.monthSummary(state, 'an', 2026, 11, '2026-11-05').total, 450000);
});

test('buổi dạy bù ngoài lịch cố định vẫn có tiền', () => {
  const state = stateOf({ lessons: [lesson('2026-11-07', 'taught', 180000)] });
  assert.deepEqual(logic.monthSummary(state, 'an', 2026, 11, '2026-11-08'), {
    taughtCount: 1, offCount: 0, total: 180000, missingDates: ['2026-11-02', '2026-11-04'],
  });
});

test('học sinh không có buổi nào: tiền bằng 0, ngày thiếu tăng dần', () => {
  assert.deepEqual(logic.monthSummary(stateOf(), 'an', 2026, 11, '2026-11-10'), {
    ...zero(), missingDates: ['2026-11-02', '2026-11-04', '2026-11-09'],
  });
});

test('không lịch cố định, chưa bắt đầu, tháng tương lai, học sinh không tồn tại', () => {
  const state = stateOf();
  state.students[0].weekdays = [];
  assert.deepEqual(logic.monthSummary(state, 'an', 2026, 11, '2026-12-01'), zero());
  state.students[0].weekdays = [0];
  state.students[0].startDate = '2026-12-01';
  assert.deepEqual(logic.monthSummary(state, 'an', 2026, 11, '2026-12-01'), zero());
  assert.deepEqual(logic.monthSummary(state, 'an', 2027, 1, '2026-12-01'), zero());
  assert.deepEqual(logic.monthSummary(state, 'missing', 2026, 11, '2026-12-01'), zero());
  assert.deepEqual(logic.monthSummary({}, 'an', 2026, 11, '2026-12-01'), zero());
});

test('lịch cố định CN dùng weekdays = 0', () => {
  const state = stateOf();
  state.students[0].weekdays = [0];
  assert.deepEqual(logic.monthSummary(state, 'an', 2026, 11, '2026-11-09').missingDates, ['2026-11-01', '2026-11-08']);
});

test('chỉ đếm buổi của đúng tháng và học sinh, kể cả ranh giới năm', () => {
  const state = stateOf({ lessons: [lesson('2026-12-31'), lesson('2027-01-01', 'taught', 300000), lesson('2026-12-31', 'taught', 900000, 'binh')] });
  assert.equal(logic.monthSummary(state, 'an', 2026, 12, '2027-01-02').total, 200000);
  assert.equal(logic.monthSummary(state, 'an', 2027, 1, '2027-01-02').total, 300000);
});

test('monthTotal cộng mọi học sinh, không phụ thuộc học sinh đang chọn', () => {
  const state = stateOf();
  state.students.push({ ...state.students[0], id: 'binh', name: 'Bình' });
  state.lessons = [lesson('2026-11-02'), lesson('2026-11-03', 'taught', 350000, 'binh'), lesson('2026-11-04', 'off', 100000, 'binh'), lesson('2026-12-01')];
  assert.equal(logic.monthTotal(state, 2026, 11, '2026-11-05'), 550000);
  state.meta.selectedStudentId = 'binh';
  assert.equal(logic.monthTotal(state, 2026, 11, '2026-11-05'), 550000);
  assert.equal(logic.monthTotal(stateOf({ students: [], lessons: [] }), 2026, 11, '2026-11-05'), 0);
});

test('nhãn giá tháng dùng giá buổi đã dạy, không lấy học phí hiện tại hay giá ngày nghỉ', () => {
  const state = stateOf({ lessons: [
    lesson('2026-11-02', 'taught', 200000),
    lesson('2026-11-04', 'taught', 200000),
    lesson('2026-11-09', 'off', 0),
    lesson('2026-12-02', 'taught', 900000),
    lesson('2026-11-02', 'taught', 500000, 'binh'),
  ] });
  assert.deepEqual(logic.monthRateInfo(state, 'an', 2026, 11), { rate: 200000, varied: false });
  state.students[0].rate = 700000;
  assert.deepEqual(logic.monthRateInfo(state, 'an', 2026, 11), { rate: 200000, varied: false });
  state.lessons[1].rate = 250000;
  assert.deepEqual(logic.monthRateInfo(state, 'an', 2026, 11), { rate: null, varied: true });
});

test('tháng không có buổi đã dạy không hiển thị giá suy đoán', () => {
  assert.deepEqual(logic.monthRateInfo(stateOf(), 'an', 2026, 11), { rate: null, varied: false });
  const state = stateOf({ lessons: [lesson('2026-11-02', 'off', 0)] });
  assert.deepEqual(logic.monthRateInfo(state, 'an', 2026, 11), { rate: null, varied: false });
});

test('đánh dấu đủ ngày cập nhật tiền, số nghỉ và xóa hết ngày thiếu; tháng tương lai không thiếu', () => {
  const state = stateOf();
  state.students[0].startDate = '2026-11-23';
  assert.deepEqual(logic.monthSummary(state, 'an', 2026, 11, '2026-11-27').missingDates, ['2026-11-23', '2026-11-25']);
  state.lessons.push(lesson('2026-11-23', 'taught', 200000));
  assert.deepEqual(logic.monthSummary(state, 'an', 2026, 11, '2026-11-27'), {
    taughtCount: 1, offCount: 0, total: 200000, missingDates: ['2026-11-25'],
  });
  state.lessons.push(lesson('2026-11-25', 'off', 0));
  assert.deepEqual(logic.monthSummary(state, 'an', 2026, 11, '2026-11-27'), {
    taughtCount: 1, offCount: 1, total: 200000, missingDates: [],
  });
  assert.deepEqual(logic.monthSummary(state, 'an', 2026, 12, '2026-11-27'), zero());
});

test('scoreDeltas: rỗng, một bài, tăng/giảm/không đổi và số thập phân', () => {
  assert.deepEqual(logic.scoreDeltas([]), []);
  const scores = [7.1, 7.4, 6.5, 6.5].map((score, index) => ({ id: String(index), title: `Bài ${index + 1}`, date: '2026-11-02', score }));
  assert.deepEqual(logic.scoreDeltas(scores), scores.map((item, index) => ({ ...item, delta: [null, 0.3, -0.9, 0][index] })));
  assert.deepEqual(logic.scoreDeltas(scores.slice(0, 1)), [{ ...scores[0], delta: null }]);
});

test('scoreDeltas giữ thứ tự đầu vào, không sắp xếp theo tên bài hoặc ngày', () => {
  const scores = [{ title: 'Bài 10', date: '2026-11-03', score: 8 }, { title: 'Bài 2', date: '2026-11-01', score: 9 }];
  assert.deepEqual(logic.scoreDeltas(scores), [{ ...scores[0], delta: null }, { ...scores[1], delta: 1 }]);
});

test('định dạng tiền Việt và ngày/tháng có số 0 đầu', () => {
  assert.equal(logic.formatMoney(1200000), '1.200.000 đ');
  assert.equal(logic.formatMoney(0), '0 đ');
  assert.equal(logic.formatDayMonth('2026-11-12'), '12/11');
  assert.equal(logic.formatDayMonth('2027-01-02'), '02/01');
});

test('hàm tính toán không sửa state hoặc danh sách điểm đầu vào', () => {
  const freeze = value => { Object.values(value).forEach(item => { if (item && typeof item === 'object') freeze(item); }); return Object.freeze(value); };
  const state = freeze(stateOf({ lessons: [lesson('2026-11-02')] }));
  const before = JSON.stringify(state);
  logic.lessonOf(state, 'an', '2026-11-02');
  logic.monthSummary(state, 'an', 2026, 11, '2026-11-10');
  logic.monthTotal(state, 2026, 11, '2026-11-10');
  assert.equal(JSON.stringify(state), before);
  const scores = freeze([{ title: 'Bài 1', score: 8 }, { title: 'Bài 2', score: 9 }]);
  const result = logic.scoreDeltas(scores);
  assert.notEqual(result, scores);
  assert.notEqual(result[0], scores[0]);
  assert.equal(scores[0].delta, undefined);
});

test('ngày dạy kế tiếp theo lịch: hôm nay, CN, tương lai và chưa có lịch', () => {
  const student = Object.freeze({ weekdays: Object.freeze([1, 3]), startDate: '2026-11-01' });
  assert.equal(logic.nextTeachingDate(student, '2026-11-27'), '2026-11-30');
  assert.equal(logic.nextTeachingDate(student, '2026-11-30'), '2026-11-30');
  assert.equal(logic.nextTeachingDate({ ...student, startDate: '2026-12-01' }, '2026-11-27'), '2026-12-02');
  assert.equal(logic.nextTeachingDate({ ...student, weekdays: [0] }, '2026-11-27'), '2026-11-29');
  assert.equal(logic.nextTeachingDate({ ...student, weekdays: [] }, '2026-11-27'), '2026-11-27');
});

test('ngày dạy kế tiếp qua tháng, năm và ngày nhuận bằng ngày địa phương', () => {
  assert.equal(logic.nextTeachingDate({ weekdays: [5], startDate: '2026-01-01' }, '2026-12-31'), '2027-01-01');
  assert.equal(logic.nextTeachingDate({ weekdays: [2], startDate: '2028-01-01' }, '2028-02-28'), '2028-02-29');
  assert.throws(() => logic.nextTeachingDate({ weekdays: [1] }, '2026-02-30'), RangeError);
  assert.equal(logic.formatWeekdayDayMonth('2026-11-23'), 'T2 23/11');
  assert.equal(logic.formatWeekdayDayMonth('2026-11-29'), 'CN 29/11');
});

test('bài chuẩn bị lọc học sinh và xếp ngày tăng dần, giữ bài đã tích, không sửa mảng gốc', () => {
  const prep = Object.freeze([
    Object.freeze({ id: '1', studentId: 'an', date: '2026-12-01', title: 'Bài 3', done: true }),
    Object.freeze({ id: '2', studentId: 'binh', date: '2026-11-01', title: 'Bài khác', done: false }),
    Object.freeze({ id: '3', studentId: 'an', date: '2026-11-23', title: 'Bài 1', done: false }),
    Object.freeze({ id: '4', studentId: 'an', date: '2026-11-23', title: 'Bài 2', done: true }),
  ]);
  assert.deepEqual(logic.prepForStudent({ prep }, 'an').map(item => item.id), ['3', '4', '1']);
  assert.deepEqual(prep.map(item => item.id), ['1', '2', '3', '4']);
  assert.deepEqual(logic.prepForStudent({}, 'an'), []);
  assert.deepEqual(logic.prepForStudent({ prep }, 'missing'), []);
});

test('quá hạn chỉ khi ngày đã qua và chưa tích; không tính hôm nay hoặc tương lai', () => {
  assert.equal(logic.isPrepOverdue({ date: '2026-11-26', done: false }, '2026-11-27'), true);
  assert.equal(logic.isPrepOverdue({ date: '2026-11-26', done: true }, '2026-11-27'), false);
  assert.equal(logic.isPrepOverdue({ date: '2026-11-27', done: false }, '2026-11-27'), false);
  assert.equal(logic.isPrepOverdue({ date: '2026-11-28', done: false }, '2026-11-27'), false);
  assert.equal(logic.isPrepOverdue({ date: '', done: false }, '2026-11-27'), false);
});

test('lịch sử chỉ lấy buổi taught có topic, mới nhất trước, không sửa thứ tự gốc', () => {
  const lessons = Object.freeze([
    Object.freeze({ ...lesson('2026-11-02'), topic: 'Bài 1' }),
    Object.freeze({ ...lesson('2026-11-04', 'off'), topic: 'Không lấy' }),
    Object.freeze({ ...lesson('2026-11-06'), topic: '  ' }),
    Object.freeze({ ...lesson('2026-11-08', 'taught', 200000, 'binh'), topic: 'Bài học sinh khác' }),
    Object.freeze({ ...lesson('2026-12-01'), topic: 'Bài 2' }),
  ]);
  assert.deepEqual(logic.taughtTopics({ lessons }, 'an').map(item => item.date), ['2026-12-01', '2026-11-02']);
  assert.equal(lessons[0].date, '2026-11-02');
  assert.deepEqual(logic.taughtTopics({}, 'an'), []);
  assert.deepEqual(logic.taughtTopics({ lessons }, 'missing'), []);
});

test('nhập điểm tay nhận 0, 10 và số thập phân; từ chối rỗng, chữ và ngoài khoảng', () => {
  for (const [input, expected] of [['0', 0], ['10', 10], ['7.5', 7.5], ['.5', 0.5], ['7,5', 7.5], [' 9.5 ', 9.5]]) {
    assert.equal(logic.parseScoreInput(input), expected);
  }
  for (const input of ['', ' ', 'abc', 'NaN', 'Infinity', '-0.5', '10.5', '7.5abc', '0xA', '1e1', null]) {
    assert.throws(() => logic.parseScoreInput(input), /Điểm phải/);
  }
  assert.equal(logic.formatScore(0), '0.0');
  assert.equal(logic.formatScore(9), '9.0');
  assert.equal(logic.formatScore(7.5), '7.5');
});

test('điểm của học sinh xếp theo ngày, cùng ngày giữ thứ tự ghi nhận', () => {
  const scores = Object.freeze([
    Object.freeze({ id: '1', studentId: 'an', date: '2026-11-03', score: 9 }),
    Object.freeze({ id: '2', studentId: 'binh', date: '2026-11-01', score: 5 }),
    Object.freeze({ id: '3', studentId: 'an', date: '2026-11-02', score: 7 }),
    Object.freeze({ id: '4', studentId: 'an', date: '2026-11-02', score: 8 }),
  ]);
  const ordered = logic.scoresForStudent({ scores }, 'an');
  assert.deepEqual(ordered.map(item => item.id), ['3', '4', '1']);
  assert.deepEqual(logic.scoreDeltas(ordered).map(item => item.delta), [null, 1, 1]);
  assert.equal(scores[0].id, '1');
  assert.deepEqual(logic.scoresForStudent({}, 'an'), []);
  assert.deepEqual(logic.scoresForStudent({ scores }, 'missing'), []);
});

test('đồ thị rỗng, một điểm và điểm bằng 0/10 có tọa độ hợp lệ', () => {
  assert.deepEqual(logic.scoreChartData([]).points, []);
  for (const score of [0, 5, 10]) {
    const data = logic.scoreChartData([{ score }]);
    assert.equal(data.points.length, 1);
    assert.equal(data.points[0].x, 168);
    assert.equal(data.points[0].label, 'B1');
    assert.ok(data.points[0].y - 4 >= 0);
    assert.ok(data.points[0].y + 4 < data.height);
    assert.equal(data.points[0].y, data.ticks.find(tick => tick.value === score).y);
  }
});

test('6 điểm cho đồ thị và chênh lệch đúng; 4 bài cuối vẫn so với bài trước bị ẩn', () => {
  const scores = [7.5, 8, 6.5, 9, 8.5, 9.5].map((score, index) => ({ id: String(index), score }));
  const deltas = logic.scoreDeltas(scores);
  assert.deepEqual(deltas.map(item => item.delta), [null, 0.5, -1.5, 2.5, -0.5, 1]);
  assert.deepEqual(deltas.slice(-4).map(item => item.delta), [-1.5, 2.5, -0.5, 1]);
  const data = logic.scoreChartData(deltas);
  assert.deepEqual(data.points.map(item => item.label), ['B1', 'B2', 'B3', 'B4', 'B5', 'B6']);
  assert.deepEqual(data.points.map(item => item.score), [7.5, 8, 6.5, 9, 8.5, 9.5]);
  assert.deepEqual(data.ticks.map(item => item.value), [0, 5, 10]);
  assert.ok(data.points[2].y > data.points[1].y, 'điểm giảm nằm thấp hơn trên SVG');
});

test('hơn 12 bài: đồ thị lấy 12 bài cuối, giữ số thứ tự và không cắt chấm ở mép', () => {
  const scores = Object.freeze(Array.from({ length: 14 }, (_, index) => Object.freeze({ id: String(index), score: index % 11 })));
  const data = logic.scoreChartData(scores);
  assert.equal(data.points.length, 12);
  assert.equal(data.points[0].label, 'B3');
  assert.equal(data.points.at(-1).label, 'B14');
  assert.deepEqual(data.points.map(item => item.id), scores.slice(-12).map(item => item.id));
  for (const point of data.points) {
    assert.ok(Number.isFinite(point.x) && Number.isFinite(point.y));
    assert.ok(point.x - 4 >= 0 && point.x + 4 < data.width);
    assert.ok(point.y - 4 >= 0 && point.y + 4 < data.height);
  }
  assert.equal(scores.length, 14);
  assert.equal(scores[0].x, undefined);
});

test('hồi quy tuyến tính có đúng hai đầu theo bình phương tối thiểu', () => {
  assert.equal(logic.scoreTrend([]), null);
  assert.equal(logic.scoreTrend([{ x: 0, y: 4 }]), null);
  assert.deepEqual(logic.scoreTrend([{ x: 0, y: 2 }, { x: 1, y: 2 }, { x: 2, y: 8 }]), [
    { x: 0, y: 1 }, { x: 2, y: 7 },
  ]);
  assert.deepEqual(logic.scoreTrend([{ x: 0, y: 5 }, { x: 2, y: 5 }]), [
    { x: 0, y: 5 }, { x: 2, y: 5 },
  ]);
});
