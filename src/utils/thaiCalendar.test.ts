import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildThaiCalendarGrid,
  buildThaiYearOptionsBE,
  formatThaiDateDisplayLabel,
  getDaysInMonthBE,
  getFirstWeekdayOfMonthBE,
  getThaiMonthFullLabel,
  shiftMonthBE,
} from './thaiCalendar';

test('Thai BE calendar handles leap year (2567 = 2024 CE) and non-leap year (2569 = 2026 CE)', () => {
  assert.equal(getDaysInMonthBE(2567, 2), 29);
  assert.equal(getDaysInMonthBE(2569, 2), 28);
  assert.equal(getDaysInMonthBE(2569, 12), 31);
  // 2026-12-01 is Tuesday (2)
  assert.equal(getFirstWeekdayOfMonthBE(2569, 12), 2);
});

test('shiftMonthBE wraps across year boundaries cleanly', () => {
  assert.deepEqual(shiftMonthBE(2569, 1, -1), { yearBE: 2568, month: 12 });
  assert.deepEqual(shiftMonthBE(2569, 12, 1), { yearBE: 2570, month: 1 });
});

test('buildThaiCalendarGrid produces 42 cells with accurate BE dates and min/max bounds', () => {
  const cells = buildThaiCalendarGrid(2569, 12, '2569-12-05', '2569-12-20');
  assert.equal(cells.length, 42);
  const dec1 = cells.find((c) => c.dateBE === '2569-12-01');
  const dec10 = cells.find((c) => c.dateBE === '2569-12-10');
  const dec25 = cells.find((c) => c.dateBE === '2569-12-25');
  assert.equal(dec1?.inCurrentMonth, true);
  assert.equal(dec1?.isDisabled, true);
  assert.equal(dec10?.inCurrentMonth, true);
  assert.equal(dec10?.isDisabled, false);
  assert.equal(dec25?.isDisabled, true);
});

test('buildThaiYearOptionsBE, getThaiMonthFullLabel, and formatThaiDateDisplayLabel format BE dates accurately', () => {
  const years = buildThaiYearOptionsBE(2569, '2567-01-01', '2570-12-31');
  assert.ok(years.includes(2567));
  assert.ok(years.includes(2569));
  assert.ok(years.includes(2570));
  assert.equal(getThaiMonthFullLabel(1), 'มกราคม');
  assert.equal(getThaiMonthFullLabel(12), 'ธันวาคม');
  assert.equal(formatThaiDateDisplayLabel('2569-12-01'), '1 ธ.ค. 2569');
  assert.equal(formatThaiDateDisplayLabel(''), 'เลือกวันที่ (พ.ศ.)');
});
