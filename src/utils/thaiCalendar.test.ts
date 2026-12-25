import test from 'node:test';
import assert from 'node:assert/strict';
import type { HotspotRecord } from '../types/hotspot';
import {
  buildNavigableYearMonthsBE,
  buildThaiCalendarGrid,
  computeDatasetCalendarAvailability,
  findAdjacentAvailableMonthBE,
  formatThaiDateDisplayLabel,
  getDaysInMonthBE,
  getFirstWeekdayOfMonthBE,
  getThaiMonthFullLabel,
  resolveInitialCalendarViewBE,
  resolveMonthForYearChange,
  resolvePickerYearsBE,
  resolveQuickFooterDate,
  shiftMonthBE,
} from './thaiCalendar';

function makeDateRecord(dateBE: string): HotspotRecord {
  const [y, m] = dateBE.split('-');
  return {
    hotSpotId: `HS-${dateBE}`,
    latitude: 16,
    longitude: 100,
    brightTi4: 320,
    scan: 0.4,
    track: 0.4,
    acqDate: '',
    acqTime: '0600',
    satellite: 'N',
    confidence: 'nominal',
    version: '2.0NRT',
    brightTi5: 290,
    frp: 5,
    instrument: 'VIIRS',
    fAlarm: 0,
    thaiDateRaw: '',
    dateBE,
    monthBE: `${y}-${m}`,
    yearBE: Number(y),
    monthNum: Number(m),
    thaiTime: '13:00',
    countryTh: 'ไทย',
    countryEn: 'Thailand',
    tbIdn: '',
    tbCode: '',
    tambon: '',
    tambonEn: '',
    apIdn: '',
    apCode: '',
    amphoe: '',
    amphoeEn: '',
    pvIdn: '',
    pvCode: '',
    province: 'เชียงราย',
    provinceEn: '',
    reNesdb: '',
    reRoyin: '',
    respCode: '5',
    respArea: 'พื้นที่เกษตร',
    landUseCode: 'A101',
    landUse: 'พื้นที่นา',
    utmZone: '47',
    utmEast: '',
    utmNorth: '',
    nearVillage: '',
    distanceKm: null,
    angleDeg: null,
    direction: '',
    villageTambon: '',
    villageAmphoe: '',
    villageProvince: '',
    googleMapLink: '',
    sskId: 6,
    sskShortName: 'สสก.6',
    sskName: 'สสก.6 จ.เชียงใหม่',
  };
}

test('Thai BE calendar handles leap year (2567 = 2024 CE) and non-leap year (2569 = 2026 CE)', () => {
  assert.equal(getDaysInMonthBE(2567, 2), 29);
  assert.equal(getDaysInMonthBE(2569, 2), 28);
  assert.equal(getDaysInMonthBE(2569, 12), 31);
  assert.equal(getFirstWeekdayOfMonthBE(2569, 12), 2);
});

test('shiftMonthBE wraps across year boundaries cleanly', () => {
  assert.deepEqual(shiftMonthBE(2569, 1, -1), { yearBE: 2568, month: 12 });
  assert.deepEqual(shiftMonthBE(2569, 12, 1), { yearBE: 2570, month: 1 });
});

test('computeDatasetCalendarAvailability computes availableYears (CE), min/max dates, and months dynamically without hardcoding', () => {
  const sample = [
    makeDateRecord('2568-10-01'),
    makeDateRecord('2568-11-15'),
    makeDateRecord('2568-12-31'),
    makeDateRecord('2569-01-05'),
    makeDateRecord('2569-12-22'),
  ];
  const avail = computeDatasetCalendarAvailability(sample);
  assert.deepEqual(avail.availableYears, [2025, 2026]);
  assert.deepEqual(avail.availableYearsBE, [2568, 2569]);
  assert.equal(avail.minDataDate, '2568-10-01');
  assert.equal(avail.maxDataDate, '2569-12-22');
  assert.deepEqual(avail.availableMonthsByYear[2025], [10, 11, 12]);
  assert.deepEqual(avail.availableMonthsByYear[2026], [1, 12]);

  // Future year (2570 = 2027 CE) automatically appears when added to dataset
  const withFuture = [...sample, makeDateRecord('2570-01-10')];
  const availFuture = computeDatasetCalendarAvailability(withFuture);
  assert.deepEqual(availFuture.availableYears, [2025, 2026, 2027]);
  assert.deepEqual(availFuture.availableYearsBE, [2568, 2569, 2570]);
  assert.equal(availFuture.maxDataDate, '2570-01-10');
});

test('resolvePickerYearsBE returns ONLY years with actual data (converted to BE)', () => {
  const yearsBE = resolvePickerYearsBE([2025, 2026], 2569, '2568-10-01', '2569-12-22');
  assert.deepEqual(yearsBE, [2568, 2569]);
});

test('resolveMonthForYearChange snaps to first/last available month when current month has no data in target year', () => {
  const monthsByYearCE: Record<number, number[]> = {
    2025: [10, 11, 12],
    2026: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
  };
  // Switching from March (3) 2569 -> 2568 (only Oct-Dec) snaps to Oct (10)
  assert.equal(
    resolveMonthForYearChange(2568, 3, monthsByYearCE, '2568-10-01', '2569-12-22'),
    10
  );
  // Switching from Nov (11) 2569 -> 2568 keeps Nov (11)
  assert.equal(
    resolveMonthForYearChange(2568, 11, monthsByYearCE, '2568-10-01', '2569-12-22'),
    11
  );
});

test('findAdjacentAvailableMonthBE locks arrows at earliest/latest data months and skips empty gaps', () => {
  const monthsByYearCE: Record<number, number[]> = {
    2025: [10, 11, 12],
    2026: [1, 2, 12],
  };
  const nav = buildNavigableYearMonthsBE([2568, 2569], monthsByYearCE, '2568-10-01', '2569-12-22');
  // Earliest month (Oct 2568) cannot go backward
  assert.equal(findAdjacentAvailableMonthBE(2568, 10, -1, nav), null);
  // Latest month (Dec 2569) cannot go forward
  assert.equal(findAdjacentAvailableMonthBE(2569, 12, 1, nav), null);
  // Forward from Dec 2568 crosses cleanly to Jan 2569
  assert.deepEqual(findAdjacentAvailableMonthBE(2568, 12, 1, nav), { yearBE: 2569, month: 1 });
  // Forward from Feb 2569 skips empty months to Dec 2569
  assert.deepEqual(findAdjacentAvailableMonthBE(2569, 2, 1, nav), { yearBE: 2569, month: 12 });
});

test('resolveInitialCalendarViewBE clamps out-of-range value into available months', () => {
  const monthsByYearCE: Record<number, number[]> = {
    2025: [10, 11, 12],
    2026: [1, 2, 12],
  };
  const nav = buildNavigableYearMonthsBE([2568, 2569], monthsByYearCE, '2568-10-01', '2569-12-22');
  assert.deepEqual(resolveInitialCalendarViewBE('2567-12-08', nav, '2569-12-22'), {
    yearBE: 2568,
    month: 10,
  });
  assert.deepEqual(resolveInitialCalendarViewBE('2569-12-10', nav, '2569-12-22'), {
    yearBE: 2569,
    month: 12,
  });
});

test('resolveQuickFooterDate switches to "วันล่าสุดที่มีข้อมูล" when today is outside dataset bounds', () => {
  const outside = resolveQuickFooterDate('2569-12-25', '2568-10-01', '2569-12-22');
  assert.equal(outside?.isLatestFallback, true);
  assert.equal(outside?.dateBE, '2569-12-22');
  assert.equal(outside?.label, 'วันล่าสุดที่มีข้อมูล (22 ธ.ค. 2569)');

  const inside = resolveQuickFooterDate('2569-12-20', '2568-10-01', '2569-12-22');
  assert.equal(inside?.isLatestFallback, false);
  assert.equal(inside?.dateBE, '2569-12-20');
  assert.equal(inside?.label, 'วันนี้ (20 ธ.ค. 2569)');
});

test('buildThaiCalendarGrid disables dates outside [minDate, maxDate] and formats labels accurately', () => {
  const cells = buildThaiCalendarGrid(2569, 12, '2568-10-01', '2569-12-22');
  assert.equal(cells.length, 42);
  const dec22 = cells.find((c) => c.dateBE === '2569-12-22');
  const dec23 = cells.find((c) => c.dateBE === '2569-12-23');
  assert.equal(dec22?.isDisabled, false);
  assert.equal(dec23?.isDisabled, true);
  assert.equal(getThaiMonthFullLabel(1), 'มกราคม');
  assert.equal(getThaiMonthFullLabel(12), 'ธันวาคม');
  assert.equal(formatThaiDateDisplayLabel('2569-12-01'), '1 ธ.ค. 2569');
  assert.equal(formatThaiDateDisplayLabel(''), 'เลือกวันที่ (พ.ศ.)');
});
