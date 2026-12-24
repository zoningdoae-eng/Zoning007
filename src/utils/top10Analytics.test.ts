import test from 'node:test';
import assert from 'node:assert/strict';
import type { HotspotRecord } from '../types/hotspot';
import {
  buildComparisonCsvPayload,
  buildCustomPeriodOption,
  computeCustomPresetRangeB,
  computeMultiProvinceComparison,
  computeProvinceDrilldown,
  computeQuickRangeA,
  computeTop10Snapshot,
  countInclusiveDaysBe,
  dateBeToCe,
  dateCeToBe,
  formatCompactThaiRangeBe,
  getDefaultCustomDateRanges,
  normalizeDateRangeBe,
  shiftDateBeYears,
} from './top10Analytics';

function makeRecord(
  dateBE: string,
  province: string,
  amphoe = 'เมือง',
  landUseCode = 'A101',
  frp = 4.5
): HotspotRecord {
  const [y, m] = dateBE.split('-');
  return {
    hotSpotId: `HS_${dateBE}_${province}_${Math.random()}`,
    latitude: 16.4,
    longitude: 102.8,
    brightTi4: 330,
    scan: 0.4,
    track: 0.4,
    acqDate: dateBE,
    acqTime: '0600',
    satellite: 'N20',
    confidence: 'nominal',
    version: '2.0NRT',
    brightTi5: 295,
    frp,
    instrument: 'VIIRS',
    fAlarm: 0,
    thaiDateRaw: dateBE,
    dateBE,
    monthBE: `${y}-${m}`,
    yearBE: Number(y),
    monthNum: Number(m),
    thaiTime: '13:00 น.',
    countryTh: 'ประเทศไทย',
    countryEn: 'Thailand',
    tbIdn: '',
    tbCode: '',
    tambon: '',
    tambonEn: '',
    apIdn: '',
    apCode: '',
    amphoe,
    amphoeEn: '',
    pvIdn: '',
    pvCode: '',
    province,
    provinceEn: '',
    reNesdb: '',
    reRoyin: '',
    respCode: 'A',
    respArea: 'พื้นที่เกษตร',
    landUseCode,
    landUse: 'นาข้าว',
    utmZone: '48',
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
    sskId: 4,
    sskShortName: 'สสก.4',
    sskName: 'สสก.4 ขอนแก่น',
  };
}

test('computeQuickRangeA computes latest_day, last_7_days, latest_month, and latest_year accurately and chains cleanly with Range B presets', () => {
  const records = [
    makeRecord('2568-11-15', 'ขอนแก่น'),
    makeRecord('2569-02-10', 'ขอนแก่น'),
    makeRecord('2569-09-18', 'เชียงใหม่'),
  ];

  const latestDay = computeQuickRangeA(records, 'latest_day');
  assert.equal(latestDay.startA, '2569-09-18');
  assert.equal(latestDay.endA, '2569-09-18');
  assert.equal(countInclusiveDaysBe(latestDay.startA, latestDay.endA), 1);
  // Chain with prev_contiguous -> single previous day (2569-09-17)
  const prevDay = computeCustomPresetRangeB(
    latestDay.startA,
    latestDay.endA,
    'prev_contiguous'
  );
  assert.equal(prevDay.startB, '2569-09-17');
  assert.equal(prevDay.endB, '2569-09-17');

  const last7 = computeQuickRangeA(records, 'last_7_days');
  assert.equal(last7.startA, '2569-09-12');
  assert.equal(last7.endA, '2569-09-18');
  assert.equal(countInclusiveDaysBe(last7.startA, last7.endA), 7);
  const prev7 = computeCustomPresetRangeB(
    last7.startA,
    last7.endA,
    'prev_contiguous'
  );
  assert.equal(prev7.startB, '2569-09-05');
  assert.equal(prev7.endB, '2569-09-11');
  assert.equal(countInclusiveDaysBe(prev7.startB, prev7.endB), 7);

  const latestMonth = computeQuickRangeA(records, 'latest_month');
  assert.equal(latestMonth.startA, '2569-09-01');
  assert.equal(latestMonth.endA, '2569-09-30');
  const yoyMonth = computeCustomPresetRangeB(
    latestMonth.startA,
    latestMonth.endA,
    'yoy'
  );
  assert.equal(yoyMonth.startB, '2568-09-01');
  assert.equal(yoyMonth.endB, '2568-09-30');

  const latestYear = computeQuickRangeA(records, 'latest_year');
  assert.equal(latestYear.startA, '2569-01-01');
  assert.equal(latestYear.endA, '2569-12-31');
  const yoyYear = computeCustomPresetRangeB(
    latestYear.startA,
    latestYear.endA,
    'yoy'
  );
  assert.equal(yoyYear.startB, '2568-01-01');
  assert.equal(yoyYear.endB, '2568-12-31');
});

test('custom date range helpers handle BE/CE conversion, auto-swap, leap-day YoY, and formatting', () => {
  assert.equal(dateBeToCe('2569-03-15'), '2026-03-15');
  assert.equal(dateCeToBe('2026-03-15'), '2569-03-15');

  const swapped = normalizeDateRangeBe('2569-03-20', '2569-03-10');
  assert.equal(swapped.wasSwapped, true);
  assert.equal(swapped.startBE, '2569-03-10');
  assert.equal(swapped.endBE, '2569-03-20');

  assert.equal(countInclusiveDaysBe('2569-10-01', '2569-10-15'), 15);
  assert.equal(countInclusiveDaysBe('2569-10-01', '2569-10-01'), 1);

  // Leap year 2567 (2024 CE) Feb 29 -> 2566 (2023 CE) Feb 28 safely without error
  assert.equal(shiftDateBeYears('2567-02-29', -1), '2566-02-28');

  const yoy = computeCustomPresetRangeB('2567-02-01', '2567-02-29', 'yoy');
  assert.equal(yoy.startB, '2566-02-01');
  assert.equal(yoy.endB, '2566-02-28');

  assert.equal(
    formatCompactThaiRangeBe('2569-10-01', '2569-10-15'),
    '1–15 ต.ค. 69'
  );
  assert.equal(
    formatCompactThaiRangeBe('2568-12-25', '2569-01-08'),
    '25 ธ.ค. 68 – 8 ม.ค. 69'
  );
});

test('Top 10 snapshot, drill-down, multi-province comparison, unequal-day averages, and CSV metadata work end-to-end', () => {
  const records = [
    // Range B (1–5 ต.ค. 68)
    makeRecord('2568-10-01', 'ขอนแก่น', 'ชุมแพ', 'A203', 6),
    makeRecord('2568-10-02', 'ขอนแก่น', 'ชุมแพ', 'A203', 8),
    makeRecord('2568-10-03', 'กาฬสินธุ์', 'ยางตลาด', 'A101', 4),
    // Range A (1–10 ต.ค. 69)
    makeRecord('2569-10-01', 'ขอนแก่น', 'ชุมแพ', 'A203', 10),
    makeRecord('2569-10-01', 'ขอนแก่น', 'น้ำพอง', 'A101', 6),
    makeRecord('2569-10-02', 'กาฬสินธุ์', 'ยางตลาด', 'A101', 5),
    makeRecord('2569-10-08', 'ขอนแก่น', 'ชุมแพ', 'A203', 12),
  ];

  const defaults = getDefaultCustomDateRanges(records);
  assert.equal(defaults.endA, '2569-10-08');
  assert.equal(countInclusiveDaysBe(defaults.startA, defaults.endA), 15);
  assert.equal(countInclusiveDaysBe(defaults.startB, defaults.endB), 15);

  const customPeriod = buildCustomPeriodOption(records, {
    startA: '2569-10-01',
    endA: '2569-10-10', // 10 days
    startB: '2568-10-01',
    endB: '2568-10-05', // 5 days (unequal!)
    compareEnabled: true,
  });

  const snap = computeTop10Snapshot(records, customPeriod, 'ทั้งประเทศ');
  assert.equal(snap.daysA, 10);
  assert.equal(snap.daysB, 5);
  assert.equal(snap.hasUnequalDays, true);
  assert.equal(snap.totalInPeriod, 4);
  assert.equal(snap.totalInPrevPeriod, 3);
  assert.equal(snap.avgPerDayA, 0.4);
  assert.equal(snap.avgPerDayB, 0.6);
  assert.equal(snap.top10[0].province, 'ขอนแก่น');
  assert.equal(snap.top10[0].count, 3);
  assert.equal(snap.top10[0].prevCount, 2);
  assert.equal(snap.top10[0].topAmphoe, 'ชุมแพ');
  assert.ok(snap.executiveHighlight.includes('1–10 ต.ค. 69'));
  assert.ok(snap.executiveHighlight.includes('1–5 ต.ค. 68'));

  // Drill-down aligned Day 1..10 series (Day 6..10 has countB === null)
  const drill = computeProvinceDrilldown(records, 'ขอนแก่น', snap);
  assert.ok(drill);
  assert.equal(drill.rank, 1);
  assert.equal(drill.isAlignedComparison, true);
  assert.equal(drill.trendSeries.length, 10);
  assert.equal(drill.trendSeries[0].count, 2);
  assert.equal(drill.trendSeries[0].countB, 1);
  assert.equal(drill.trendSeries[0].dateLabelA, '1 ต.ค. 69');
  assert.equal(drill.trendSeries[0].dateLabelB, '1 ต.ค. 68');
  assert.equal(drill.trendSeries[7].count, 1); // 8 ต.ค. 69
  assert.equal(drill.trendSeries[7].countB, null); // beyond 5-day Range B

  // Multi-province aligned comparison & CSV export metadata
  const comp = computeMultiProvinceComparison(
    records,
    ['ขอนแก่น', 'กาฬสินธุ์'],
    snap
  );
  assert.equal(comp.isAlignedComparison, true);
  assert.equal(comp.trendPoints.length, 10);
  assert.equal(comp.trendPoints[0]['ขอนแก่น'], 2);
  assert.equal(comp.trendPoints[0]['ขอนแก่น__B'], 1);

  const csv = buildComparisonCsvPayload(comp, customPeriod);
  assert.ok(
    csv.filename.includes('2569-10-01_2569-10-10_vs_2568-10-01_2568-10-05')
  );
  assert.ok(csv.headers.some((h) => h.includes('1–10 ต.ค. 69')));
  assert.ok(csv.headers.some((h) => h.includes('1–5 ต.ค. 68')));

  // Comparison disabled mode
  const singlePeriod = buildCustomPeriodOption(records, {
    startA: '2569-10-01',
    endA: '2569-10-10',
    startB: '2568-10-01',
    endB: '2568-10-05',
    compareEnabled: false,
  });
  const singleSnap = computeTop10Snapshot(records, singlePeriod, 'ทั้งประเทศ');
  assert.equal(singleSnap.compareEnabled, false);
  assert.equal(singleSnap.hasUnequalDays, false);
  assert.equal(singleSnap.totalInPrevPeriod, 0);
});
