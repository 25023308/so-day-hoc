export function toDateKey(date) {
  return `${String(date.getFullYear()).padStart(4, '0')}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function isDateKey(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00`);
  return !Number.isNaN(date.getTime()) && toDateKey(date) === value;
}

/** Parse explicitly in local time; bare YYYY-MM-DD strings are parsed as UTC. */
export function parseDateKey(key) {
  if (!isDateKey(key)) throw new RangeError('Ngày không hợp lệ, cần dạng YYYY-MM-DD.');
  return new Date(`${key}T00:00:00`);
}

function localDate(year, monthIndex, day) {
  const date = new Date(0);
  date.setHours(0, 0, 0, 0);
  date.setFullYear(year, monthIndex, day);
  return date;
}

/** month is 1–12. Only include weeks containing days of the requested month. */
export function monthGrid(year, month) {
  if (!Number.isInteger(year) || year < 1 || year > 9999 || !Number.isInteger(month) || month < 1 || month > 12) {
    throw new RangeError('Năm phải từ 1–9999, tháng phải từ 1–12.');
  }
  const offset = (localDate(year, month - 1, 1).getDay() + 6) % 7;
  const count = localDate(year, month, 0).getDate();
  const weeks = Array.from({ length: Math.ceil((offset + count) / 7) }, () => Array(7).fill(null));
  for (let day = 1; day <= count; day++) {
    const index = offset + day - 1;
    weeks[Math.floor(index / 7)][index % 7] = { day, dateKey: toDateKey(localDate(year, month - 1, day)) };
  }
  return weeks;
}

export function shiftMonth(year, month, offset) {
  if (!Number.isInteger(offset)) throw new RangeError('Khoảng đổi tháng phải là số nguyên.');
  monthGrid(year, month);
  const date = localDate(year, month - 1 + offset, 1);
  const next = { year: date.getFullYear(), month: date.getMonth() + 1 };
  monthGrid(next.year, next.month);
  return next;
}

export function lessonOf(state, studentId, dateKey) {
  return (state?.lessons ?? []).find(lesson => lesson.studentId === studentId && lesson.date === dateKey) ?? null;
}

export function isSessionCount(value) {
  return typeof value === 'number' && value >= 0.5 && Number.isSafeInteger(value * 2);
}

export function lessonSessions(lesson) {
  return lesson?.status === 'taught' ? lesson.sessions ?? 1 : 0;
}

export function taughtSessionsInRange(state, studentId, start, end) {
  if (!isDateKey(start) || !isDateKey(end) || start > end) return null;
  return (state?.lessons ?? []).reduce((count, lesson) => {
    if (lesson.studentId !== studentId || lesson.date < start || lesson.date > end) return count;
    return count + lessonSessions(lesson);
  }, 0);
}

export function formatSessionCount(count) {
  return count.toLocaleString('vi-VN');
}

export function monthSummary(state, studentId, year, month, todayKey) {
  const days = monthGrid(year, month).flat().filter(Boolean);
  const summary = { taughtCount: 0, offCount: 0, total: 0, missingDates: [] };
  const student = (state?.students ?? []).find(item => item.id === studentId);
  if (!student) return summary;
  const monthDates = new Set(days.map(day => day.dateKey));
  const markedDates = new Set();
  for (const lesson of state.lessons ?? []) {
    if (lesson.studentId !== studentId || !monthDates.has(lesson.date)) continue;
    markedDates.add(lesson.date);
    if (lesson.status === 'taught') {
      const sessions = lessonSessions(lesson);
      summary.taughtCount += sessions;
      // Never substitute the student's current rate for the saved lesson rate.
      if (Number.isSafeInteger(lesson.rate) && lesson.rate >= 0) summary.total += Math.round(lesson.rate * sessions);
    } else if (lesson.status === 'off') summary.offCount++;
  }
  if (isDateKey(student.startDate) && isDateKey(todayKey)) {
    const weekdays = student.weekdays ?? [];
    summary.missingDates = days.filter(({ dateKey }) =>
      dateKey >= student.startDate && dateKey < todayKey && !markedDates.has(dateKey) &&
      weekdays.includes(parseDateKey(dateKey).getDay()),
    ).map(day => day.dateKey);
  }
  return summary;
}

export function monthTotal(state, year, month, todayKey) {
  return (state?.students ?? []).reduce((total, student) =>
    total + monthSummary(state, student.id, year, month, todayKey).total, 0);
}

/** Only saved rates of taught lessons determine the rate label. */
export function monthRateInfo(state, studentId, year, month) {
  const dates = new Set(monthGrid(year, month).flat().filter(Boolean).map(day => day.dateKey));
  const rates = new Set((state?.lessons ?? [])
    .filter(lesson => lesson.studentId === studentId && lesson.status === 'taught' && dates.has(lesson.date))
    .map(lesson => lesson.rate));
  return { rate: rates.size === 1 ? [...rates][0] : null, varied: rates.size > 1 };
}

/** Preserve the caller's lesson order and return new records with delta. */
export function scoreDeltas(scores) {
  return scores.map((item, index) => ({
    ...item,
    delta: index === 0 ? null : Number((item.score - scores[index - 1].score).toFixed(10)),
  }));
}

export function scoresForStudent(state, studentId) {
  return (state?.scores ?? []).filter(item => item.studentId === studentId)
    .sort((a, b) => a.date.localeCompare(b.date));
}

export function parseScoreInput(value) {
  const raw = typeof value === 'string' ? value.trim() : '';
  if (!/^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(raw)) {
    throw new Error('Điểm phải là số từ 0 đến 10 (ví dụ: 7.5).');
  }
  const score = Number(raw.replace(',', '.'));
  if (!Number.isFinite(score) || score < 0 || score > 10) throw new Error('Điểm phải nằm trong khoảng 0 đến 10.');
  return score;
}

/** Geometry stays inside the viewBox even for scores of 0 and 10. */
export function scoreChartData(scores) {
  const recent = scores.slice(-12);
  return {
    width: 320, height: 180,
    ticks: [0, 5, 10].map(value => ({ value, y: 148 - value * 13.6 })),
    points: recent.map((item, index) => ({
      ...item,
      label: `B${scores.length - recent.length + index + 1}`,
      x: recent.length === 1 ? 168 : 32 + index * 272 / (recent.length - 1),
      y: 148 - item.score * 13.6,
    })),
  };
}

export function scoreTrend(points) {
  if (points.length < 2) return null;
  const meanX = points.reduce((sum, point) => sum + point.x, 0) / points.length;
  const meanY = points.reduce((sum, point) => sum + point.y, 0) / points.length;
  let cross = 0;
  let spread = 0;
  for (const point of points) {
    const dx = point.x - meanX;
    cross += dx * (point.y - meanY);
    spread += dx * dx;
  }
  if (spread === 0) return null;
  const project = x => ({ x, y: meanY + cross / spread * (x - meanX) });
  return [project(points[0].x), project(points.at(-1).x)];
}

export function formatScore(score) {
  return Number.isInteger(score) ? score.toFixed(1) : String(score);
}

export function formatMoney(n) {
  return n.toLocaleString('vi-VN') + ' đ';
}

export function formatDayMonth(dateKey) {
  parseDateKey(dateKey);
  return `${dateKey.slice(8, 10)}/${dateKey.slice(5, 7)}`;
}

export function formatWeekdayDayMonth(dateKey) {
  const weekday = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'][parseDateKey(dateKey).getDay()];
  return `${weekday} ${formatDayMonth(dateKey)}`;
}

/** The next scheduled day on or after today and the student's start date. */
export function nextTeachingDate(student, todayKey) {
  parseDateKey(todayKey);
  const weekdays = (student?.weekdays ?? []).filter(day => Number.isInteger(day) && day >= 0 && day <= 6);
  if (!weekdays.length) return todayKey;
  const first = isDateKey(student.startDate) && student.startDate > todayKey ? student.startDate : todayKey;
  const date = parseDateKey(first);
  for (let offset = 0; offset < 7; offset++) {
    if (weekdays.includes(date.getDay())) return toDateKey(date);
    date.setDate(date.getDate() + 1);
  }
  return first;
}

export function prepForStudent(state, studentId) {
  return (state?.prep ?? []).filter(item => item.studentId === studentId)
    .sort((a, b) => a.date.localeCompare(b.date));
}

export function taughtTopics(state, studentId) {
  return (state?.lessons ?? []).filter(item => item.studentId === studentId && item.status === 'taught' && typeof item.topic === 'string' && item.topic.trim())
    .sort((a, b) => b.date.localeCompare(a.date));
}

export function isPrepOverdue(item, todayKey) {
  return item?.done === false && isDateKey(item.date) && isDateKey(todayKey) && item.date < todayKey;
}

const fail = message => { throw new Error(message); };
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const text = value => typeof value === 'string';
const id = value => text(value) && value.trim().length > 0;
const nameKey = value => value.normalize('NFC').trim().toLocaleLowerCase('vi-VN');

export function validatePrep(item) {
  if (!object(item) || !text(item.title) || !item.title.trim()) fail('Tên bài chuẩn bị không được để trống.');
  if (!isDateKey(item.date)) fail('Ngày dạy dự kiến không hợp lệ.');
  if (typeof item.done !== 'boolean') fail('Trạng thái chuẩn bị bài không hợp lệ.');
  return true;
}

export function validateScore(item) {
  if (!object(item) || !text(item.title) || !item.title.trim()) fail('Tên bài không được để trống.');
  if (!Number.isFinite(item.score) || item.score < 0 || item.score > 10) fail('Điểm phải là số từ 0 đến 10.');
  if (!isDateKey(item.date)) fail('Ngày ghi điểm không hợp lệ.');
  return true;
}

export function validateStudent(student, students = [], excludedId = null) {
  if (!object(student) || !text(student.name) || !student.name.trim()) fail('Tên học sinh không được để trống.');
  if (students.some(item => item.id !== excludedId && nameKey(item.name) === nameKey(student.name))) fail('Tên học sinh đã tồn tại.');
  if (!Number.isSafeInteger(student.rate) || student.rate <= 0) fail('Giá mỗi buổi phải là số nguyên dương (VND).');
  if (!Array.isArray(student.weekdays) || student.weekdays.some(day => !Number.isInteger(day) || day < 0 || day > 6) || new Set(student.weekdays).size !== student.weekdays.length) fail('Các thứ dạy không hợp lệ.');
  if (!isDateKey(student.startDate)) fail('Ngày bắt đầu dạy không hợp lệ.');
  return true;
}

/** Reject invalid backups completely; never silently discard records. */
export function validateState(state) {
  if (!object(state) || state.schemaVersion !== 1) fail('Phiên bản dữ liệu không được hỗ trợ (cần schemaVersion: 1).');
  for (const key of ['students', 'lessons', 'prep', 'scores']) {
    if (!Array.isArray(state[key])) fail(`Dữ liệu thiếu hoặc sai danh sách ${key}.`);
    const ids = new Set();
    for (const record of state[key]) {
      if (!object(record) || !id(record.id) || ids.has(record.id)) fail(`Mã bản ghi trong ${key} bị thiếu hoặc trùng.`);
      ids.add(record.id);
    }
  }
  for (const student of state.students) validateStudent(student, state.students, student.id);
  const students = new Set(state.students.map(student => student.id));
  const lessonDays = new Set();
  for (const key of ['lessons', 'prep', 'scores']) {
    for (const record of state[key]) {
      if (!students.has(record.studentId) || !isDateKey(record.date)) fail(`Học sinh hoặc ngày trong ${key} không hợp lệ.`);
      if (key === 'lessons') {
        const pair = JSON.stringify([record.studentId, record.date]);
        if (lessonDays.has(pair)) fail('Một học sinh có nhiều buổi học trong cùng ngày.');
        lessonDays.add(pair);
        if (!['taught', 'off'].includes(record.status) || !Number.isSafeInteger(record.rate) || record.rate < 0 || (record.status === 'taught' && record.rate === 0) || !text(record.reason) || !text(record.topic)) fail('Thông tin buổi học không hợp lệ.');
        if ('sessions' in record && (record.status !== 'taught' || !isSessionCount(record.sessions))) fail('Số ca dạy không hợp lệ.');
      } else if (key === 'prep') {
        validatePrep(record);
      } else validateScore(record);
    }
  }
  if (!object(state.meta) || !(state.meta.selectedStudentId === null || students.has(state.meta.selectedStudentId))) fail('Học sinh đang chọn không hợp lệ.');
  const exported = state.meta.lastExportAt;
  if (exported !== null && (!text(exported) || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(exported) || !isDateKey(exported.slice(0, 10)) || !/T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(exported))) fail('Thời gian sao lưu không hợp lệ.');
  return true;
}
