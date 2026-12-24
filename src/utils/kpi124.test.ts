import test from 'node:test';
import assert from 'node:assert/strict';
import type { HotspotRecord } from '../types/hotspot';
import {
  buildKpi124PrintTitle,
  computeKpi124Report,
  evaluateKpiScore,
  formatChangePctCell,
  formatSignedDiff,
  KPI_ROUND_META,
} from './kpi124';

function makeMockRecord(dateBE: string, province: string, sskId = 6): HotspotRecord {
  const [yearStr, monthStr] = dateBE.split('-');
  return {
    hotSpotId: `ID_${dateBE}_${province}_${Math.random()}`,
    latitude: 18.8,
    longitude: 99.0,
    brightTi4: 330,
    scan: 0.4,
    track: 0.4,
    acqDate: dateBE,
    acqTime: '0600',
    satellite: 'N20',
    confidence: 'nominal',
    version: '2.0NRT',
    brightTi5: 295,
    frp: 5.5,
    instrument: 'VIIRS',
    fAlarm: 0,
    thaiDateRaw: dateBE,
    dateBE,
    monthBE: `${yearStr}-${monthStr}`,
    yearBE: Number(yearStr),
    monthNum: Number(monthStr),
    thaiTime: '13:00 น.',
    countryTh: 'ประเทศไทย',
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
    province,
    provinceEn: '',
    reNesdb: '',
    reRoyin: '',
    respCode: 'A',
    respArea: 'พื้นที่เกษตร',
    landUseCode: 'A101',
    landUse: 'นาข้าว',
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
    sskId,
    sskShortName: `สสก.${sskId}`,
    sskName: `สสก.${sskId}`,
  };
}

test('evaluateKpiScore classifies exact official DOAE 1.2.4 score bands and signed changePct', () => {
  // Zero both
  const zeroBoth = evaluateKpiScore(0, 0);
  assert.equal(zeroBoth.category, 'zero_both');
  assert.equal(zeroBoth.score, 5);
  assert.equal(zeroBoth.changePct, 0);
  assert.equal(formatChangePctCell(zeroBoth.changePct, zeroBoth.category), '0.00%');

  // Base 0, current > 0 -> increased
  const fromZero = evaluateKpiScore(0, 3);
  assert.equal(fromZero.category, 'increased');
  assert.equal(fromZero.score, 0);
  assert.equal(fromZero.changePct, null);

  // Increased from non-zero base (+5.00%)
  const increased = evaluateKpiScore(100, 105);
  assert.equal(increased.category, 'increased');
  assert.equal(increased.score, 0);
  assert.equal(increased.diff, 5);
  assert.equal(increased.changePct, 5);
  assert.equal(formatChangePctCell(increased.changePct, increased.category), '+5.00%');

  // Reduced 15.20% -> changePct = -15.20%
  const reduced = evaluateKpiScore(1000, 848);
  assert.equal(reduced.score, 5);
  assert.equal(reduced.changePct, -15.2);
  assert.equal(formatChangePctCell(reduced.changePct, reduced.category), '-15.20%');

  // Score 1: 0.00% - 2.49%
  assert.equal(evaluateKpiScore(1000, 1000).score, 1);
  assert.equal(evaluateKpiScore(10000, 9751).score, 1);

  // Score 2: 2.50% - 4.99%
  assert.equal(evaluateKpiScore(10000, 9750).score, 2);
  assert.equal(evaluateKpiScore(10000, 9501).score, 2);

  // Score 3: 5.00% - 7.49%
  assert.equal(evaluateKpiScore(10000, 9500).score, 3);
  assert.equal(evaluateKpiScore(10000, 9251).score, 3);

  // Score 4: 7.50% - 10.00%
  assert.equal(evaluateKpiScore(10000, 9250).score, 4);
  assert.equal(evaluateKpiScore(10000, 9000).score, 4);

  // Score 5: >= 10.01%
  assert.equal(evaluateKpiScore(10000, 8999).score, 5);
  assert.equal(evaluateKpiScore(100, 0).score, 5);

  // Quota for score 5 math
  assert.equal(evaluateKpiScore(100, 50).quotaScore5, 89);
  assert.equal(evaluateKpiScore(1000, 500).quotaScore5, 899);
  assert.equal(evaluateKpiScore(10000, 5000).quotaScore5, 8999);
});

test('computeKpi124Report enters pending guard mode when nationwide FY 2570 count is 0', () => {
  const fy69OnlyRecords: HotspotRecord[] = [
    ...Array.from({ length: 100 }, () => makeMockRecord('2569-02-10', 'ขอนแก่น', 4)),
    ...Array.from({ length: 50 }, () => makeMockRecord('2569-01-20', 'เชียงใหม่', 6)),
  ];

  const report = computeKpi124Report(fy69OnlyRecords, {
    round: 'round1',
    compareMode: 'same_day_ytd',
    sskIds: [],
  });

  assert.equal(report.hasFy70Data, false);
  assert.equal(report.nationwideFy70Count, 0);
  assert.equal(report.rows.length, 77);
  assert.equal(report.totalBase, 150);
  assert.equal(report.totalCurrent, null);
  assert.equal(report.overall.isPending, true);
  assert.equal(report.overall.score, null);
  assert.equal(report.overall.category, 'pending');
  assert.equal(report.overall.statusLabel, 'รอข้อมูลปีงบ 70');
  assert.equal(formatSignedDiff(report.overall.diff), '-');
  assert.equal(formatChangePctCell(report.overall.changePct, report.overall.category), '-');

  // Distribution must NOT count any province as score 5 when pending
  assert.equal(report.distribution.score5, 0);
  assert.equal(report.distribution.zeroBoth, 0);
  assert.equal(report.distribution.pending, 77);

  // Top row sorted by baseCount descending with quotaScore5 preserved
  const top = report.rows[0];
  assert.equal(top.province, 'ขอนแก่น');
  assert.equal(top.baseCount, 100);
  assert.equal(top.quotaScore5, 89);
  assert.equal(top.currentCount, null);
  assert.equal(top.score, null);
  assert.equal(top.category, 'pending');
  assert.equal(top.statusLabel, 'รอข้อมูลปีงบ 70');
});

test('computeKpi124Report activates normal scoring immediately when >= 1 FY 2570 record exists', () => {
  const records: HotspotRecord[] = [
    ...Array.from({ length: 10 }, () => makeMockRecord('2569-02-10', 'เชียงใหม่', 6)),
    ...Array.from({ length: 5 }, () => makeMockRecord('2569-04-20', 'เชียงใหม่', 6)),
    ...Array.from({ length: 8 }, () => makeMockRecord('2570-01-15', 'เชียงใหม่', 6)),
  ];

  const r1Full = computeKpi124Report(records, {
    round: 'round1',
    compareMode: 'full_round',
    sskIds: [],
  });
  assert.equal(r1Full.hasFy70Data, true);
  assert.equal(r1Full.nationwideFy70Count, 8);
  assert.equal(r1Full.distribution.pending, 0);
  const cmR1 = r1Full.rows.find((r) => r.province === 'เชียงใหม่');
  assert.ok(cmR1);
  assert.equal(cmR1.baseCount, 10);
  assert.equal(cmR1.currentCount, 8);
  assert.equal(cmR1.score, 5);
  assert.equal(cmR1.changePct, -20);
  assert.equal(formatChangePctCell(cmR1.changePct, cmR1.category), '-20.00%');

  // Same-day YTD cutoff: latest FY70 date is 2570-01-15 -> FY69 cutoff becomes 2569-01-15
  const r1Ytd = computeKpi124Report(records, {
    round: 'round1',
    compareMode: 'same_day_ytd',
    sskIds: [6],
  });
  assert.equal(r1Ytd.effectiveFy69End, '2569-01-15');
  assert.equal(r1Ytd.effectiveFy70End, '2570-01-15');
  const cmYtd = r1Ytd.rows.find((r) => r.province === 'เชียงใหม่');
  assert.ok(cmYtd);
  assert.equal(cmYtd.baseCount, 0);
  assert.equal(cmYtd.currentCount, 8);
  assert.equal(cmYtd.category, 'increased');
});

test('buildKpi124PrintTitle produces official Thai filename with BE date and round number', () => {
  const sampleDate = new Date('2026-03-16T09:30:00Z');
  assert.equal(
    buildKpi124PrintTitle('round1', sampleDate),
    'สรุปผลตัวชี้วัด_1.2.4_รอบที่1_ปีงบ2570_25690316'
  );
  assert.equal(
    buildKpi124PrintTitle('round2', sampleDate),
    'สรุปผลตัวชี้วัด_1.2.4_รอบที่2_ปีงบ2570_25690316'
  );
  assert.ok(KPI_ROUND_META.round1.submissionDeadlineNote.includes('23 มี.ค. 70'));
  assert.ok(KPI_ROUND_META.round2.submissionDeadlineNote.includes('....................................'));
});

test('computeKpi124Report counts all 6 land-use classes (including O000 and F000) inside agricultural respArea and excludes non-agri F000', () => {
  const baseA101 = { ...makeMockRecord('2568-12-01', 'เชียงใหม่', 6), respCode: '5', respArea: 'พื้นที่เกษตร', landUseCode: 'A101', landUse: 'นาข้าว' };
  const baseO000 = { ...makeMockRecord('2568-12-02', 'เชียงใหม่', 6), respCode: '5', respArea: 'พื้นที่เกษตร', landUseCode: 'O000', landUse: 'อื่น ๆ' };
  const baseF000Agri = { ...makeMockRecord('2568-12-03', 'เชียงใหม่', 6), respCode: '5', respArea: 'พื้นที่เกษตร', landUseCode: 'F000', landUse: 'พื้นที่ป่า' };
  const baseF000ForestDept = { ...makeMockRecord('2568-12-04', 'เชียงใหม่', 6), respCode: '1', respArea: 'พื้นที่ป่าสงวน', landUseCode: 'F000', landUse: 'พื้นที่ป่า' };

  const report = computeKpi124Report(
    [baseA101, baseO000, baseF000Agri, baseF000ForestDept],
    { round: 'round1', compareMode: 'full_round', sskIds: [6] }
  );

  const cm = report.rows.find((r) => r.province === 'เชียงใหม่');
  assert.ok(cm);
  assert.equal(cm.baseCount, 3);
});

