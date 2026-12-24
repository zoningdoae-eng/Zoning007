import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { parseHotspotCsv } from './hotspotParser';
import {
  computeDailySskMatrix,
  computeDataQualityAudit,
  computeFrpAnalytics,
  computeLandUseBreakdown,
  computeMonthlyComparison,
  computeOverviewKPI,
  computeProvinceLandUseCrossTab,
  computeSskBreakdown,
  computeSskLandUseStack,
  computeTopAmphoes,
  filterHotspots,
  isLowConfidenceValue,
} from './analytics';
import { INITIAL_FILTER_STATE } from '../types/hotspot';
import { formatThaiTime, normalizeHotspotTime, parseThaiDate } from './dateThai';
import { isSensitivePiiColumn } from './piiFilter';

const csvPath = path.resolve(process.cwd(), 'public/data/hotspot_fallback.csv');
const csvText = fs.readFileSync(csvPath, 'utf8');

test('Fallback CSV matches all Section 6 validation numbers exactly', () => {
  const parsed = parseHotspotCsv(csvText, 'fallback');

  // 149 unique HotSpotID points
  assert.equal(parsed.records.length, 149);
  assert.equal(parsed.duplicateCount, 0);

  const kpi = computeOverviewKPI(parsed.records);
  assert.equal(kpi.totalPoints, 149);
  assert.equal(kpi.uniqueDays, 24);
  assert.equal(kpi.minDateBE, '2568-10-02');
  assert.equal(kpi.maxDateBE, '2568-10-31');
  assert.equal(kpi.provinceCount, 34);

  // SSK 1–6 exact counts: สสก.6=80, สสก.1=42, สสก.2=12, สสก.5=8, สสก.4=4, สสก.3=3
  const ssk = computeSskBreakdown(parsed.records);
  const byId = new Map(ssk.map((s) => [s.id, s.count]));
  assert.equal(byId.get(6), 80);
  assert.equal(byId.get(1), 42);
  assert.equal(byId.get(2), 12);
  assert.equal(byId.get(5), 8);
  assert.equal(byId.get(4), 4);
  assert.equal(byId.get(3), 3);

  // Land use exact counts: A101=101, A999=28, A202=10, A203=7, O000=3
  const landUse = computeLandUseBreakdown(parsed.records);
  const byCode = new Map(landUse.map((l) => [l.code, l.count]));
  assert.equal(byCode.get('A101'), 101);
  assert.equal(byCode.get('A999'), 28);
  assert.equal(byCode.get('A202'), 10);
  assert.equal(byCode.get('A203'), 7);
  assert.equal(byCode.get('O000'), 3);

  // Daily matrix sum matches 149 and has 24 rows
  const matrix = computeDailySskMatrix(parsed.records);
  assert.equal(matrix.rows.length, 24);
  assert.equal(matrix.grandTotal, 149);
});

test('Deduplication removes duplicate HotSpotID rows and counts them', () => {
  const lines = csvText.trim().split(/\r?\n/);
  const withDupes = [lines[0], lines[1], lines[1], lines[2], lines[2], lines[2]].join('\n');
  const parsed = parseHotspotCsv(withDupes, 'test-dupes');

  assert.equal(parsed.rawRowCount, 5);
  assert.equal(parsed.records.length, 2);
  assert.equal(parsed.duplicateCount, 3);
});

test('Thai date & time parsers handle YYYY-MM-DD 0:00:00, YYYY-MM-DD, DD/MM/YYYY (+543 BE) and 2-4 digit numeric times', () => {
  assert.equal(parseThaiDate('2 ตุลาคม 2568').dateBE, '2568-10-02');
  assert.equal(parseThaiDate('31 ต.ค. 2568').dateBE, '2568-10-31');
  assert.equal(parseThaiDate('2568-10-15').dateBE, '2568-10-15');
  assert.equal(parseThaiDate('2026-01-01 0:00:00').dateBE, '2569-01-01');
  assert.equal(parseThaiDate('2026-01-01 0:00:00').monthBE, '2569-01');
  assert.equal(parseThaiDate('2026-09-30').dateBE, '2569-09-30');
  assert.equal(parseThaiDate('15/02/2026').dateBE, '2569-02-15');
  assert.equal(parseThaiDate('15/02/2026 0:00:00').dateBE, '2569-02-15');
  assert.equal(parseThaiDate('', '02/10/2025').dateBE, '2568-10-02');

  assert.equal(normalizeHotspotTime('151'), '01:51');
  assert.equal(normalizeHotspotTime('720'), '07:20');
  assert.equal(normalizeHotspotTime('1420'), '14:20');
  assert.equal(normalizeHotspotTime('53'), '00:53');
  assert.equal(formatThaiTime('151'), '01:51 น.');
  assert.equal(formatThaiTime('720'), '07:20 น.');
  assert.equal(formatThaiTime('1420'), '14:20 น.');
});

test('parseHotspotCsv accurately parses live 48-column Google Sheet rows with YYYY-MM-DD 0:00:00 and 3-4 digit times', () => {
  const sampleLiveCsv = [
    '"HotSpotID","LATITUDE","LONGITUDE","BRIGHT_TI4","SCAN","TRACK","ACQ_DATE","ACQ_TIME","SATELLITE","CONFIDENCE","VERSION","BRIGHT_TI5","FRP","INSTRUMENT","F_ALARM","วัน","เวลา","ประเทศ","CT_EN","TB_IDN","TB_CODE","ตำบล","TB_EN","AP_IDN","AP_CODE","อำเภอ","AP_EN","PV_IDN","PV_CODE","จังหวัด","PV_EN","RE_NESDB","RE_ROYIN","รหัสรับผิดชอบ","พื้นที่รับผิดชอบ","รหัสการใช้ที่ดิน","การใช้ที่ดิน","UTM_Zone","UTM East","UTM North","จุดใกล้หมู่บ้าน","ห่างหมู่บ้าน(กม)","องศาจากหมู่บ้าน","ทิศจากหมู่บ้าน","ตำบล.1","อำเภอ.1","จังหวัด.1","Link Google Map"',
    '"VI2202601010720w4r15kw0x0","12.85684","99.99512","331.3","0.46","0.64","2026-01-01 0:00:00","720","N20","nominal","2.0NRT","298.88","2.1","VIIRS","0","2026-01-01 0:00:00","1420","ราชอาณาจักรไทย","Thailand","760402","2","บางเก่า","Bang Kao","7604","4","ชะอำ","Cha-am","76","76","เพชรบุรี","Phetchaburi","West","West","5","พื้นที่เกษตร","O000","อื่น ๆ","47","607978.6","1421513","บ้านบางเกตุ","0.866","21.7","N","บางเก่า","ชะอำ","เพชรบุรี","http://maps.google.com/maps?q=12.85684,99.99512"',
    '"VI2202601010151test000001","16.58365","103.5086","332.56","0.41","0.61","2026-09-30 0:00:00","151","N20","nominal","2.0NRT","290.07","4.75","VIIRS","0","2026-09-30 0:00:00","151","ราชอาณาจักรไทย","Thailand","460105","5","ลำปาว","Lampao","4601","1","เมืองกาฬสินธุ์","Mueang Kalasin","46","46","กาฬสินธุ์","Kalasin","Northeast","Northeast","5","พื้นที่เกษตร","A101","นาข้าว","48","340886.9","1834088","บ้านม่วงเฒ่า","1.265","359.6","N","ลำปาว","เมืองกาฬสินธุ์","กาฬสินธุ์","http://maps.google.com/maps?q=16.58365,103.50858"',
  ].join('\n');

  const batch = parseHotspotCsv(sampleLiveCsv, 'All (gid=1484762986)');
  assert.equal(batch.records.length, 2);

  const r1 = batch.records[0];
  assert.equal(r1.hotSpotId, 'VI2202601010720w4r15kw0x0');
  assert.equal(r1.dateBE, '2569-01-01');
  assert.equal(r1.monthBE, '2569-01');
  assert.equal(r1.acqTime, '07:20');
  assert.equal(r1.thaiTime, '14:20');
  assert.equal(r1.frp, 2.1);
  assert.equal(r1.province, 'เพชรบุรี');
  assert.equal(r1.amphoe, 'ชะอำ');
  assert.equal(r1.tambon, 'บางเก่า');
  assert.equal(r1.respCode, '5');
  assert.equal(r1.respArea, 'พื้นที่เกษตร');
  assert.equal(r1.landUseCode, 'O000');
  assert.equal(r1.nearVillage, 'บ้านบางเกตุ');
  assert.equal(r1.distanceKm, 0.866);

  const r2 = batch.records[1];
  assert.equal(r2.dateBE, '2569-09-30');
  assert.equal(r2.thaiTime, '01:51');
  assert.equal(r2.landUseCode, 'A101');
  assert.equal(r2.province, 'กาฬสินธุ์');
});

test('PII columns are detected and stripped automatically', () => {
  assert.equal(isSensitivePiiColumn('เลขบัตรประชาชน'), true);
  assert.equal(isSensitivePiiColumn('เบอร์โทรศัพท์'), true);
  assert.equal(isSensitivePiiColumn('citizen_id'), true);
  assert.equal(isSensitivePiiColumn('HotSpotID'), false);
  assert.equal(isSensitivePiiColumn('จังหวัด'), false);

  const lines = csvText.trim().split(/\r?\n/);
  const injectedCsv = `${lines[0]},เลขบัตรประชาชน,เบอร์โทร\n${lines[1]},1100100100100,0812345678`;
  const parsed = parseHotspotCsv(injectedCsv);
  assert.deepEqual(parsed.strippedPiiColumns, ['เลขบัตรประชาชน', 'เบอร์โทร']);
  assert.equal(parsed.records.length, 1);
});

test('Global filter, FRP analytics, audit, and YoY comparison work accurately', () => {
  const parsed = parseHotspotCsv(csvText);
  const filtered = filterHotspots(parsed.records, {
    ...INITIAL_FILTER_STATE,
    sskIds: [6],
    landUseCode: 'A101',
  });
  assert.ok(filtered.length > 0 && filtered.length <= 80);
  assert.ok(filtered.every((r) => r.sskId === 6 && r.landUseCode === 'A101'));

  const frp = computeFrpAnalytics(parsed.records);
  assert.ok(frp.min > 0 && frp.max >= frp.median && frp.top10.length === 10);

  const audit = computeDataQualityAudit(parsed.records, 2, ['เบอร์โทร']);
  assert.equal(audit.duplicateCount, 2);
  assert.equal(audit.utmZone47Count + audit.utmZone48Count + audit.utmOtherCount, 149);
  assert.equal(audit.lowConfidenceCount, 1);
  assert.equal(audit.fAlarmCount, 1);
  assert.equal(audit.missingVillageCount, 1);

  // Multi-year YoY test with synthetic 2569 record
  const synth2569 = {
    ...parsed.records[0],
    hotSpotId: 'TEST2569',
    dateBE: '2569-10-05',
    monthBE: '2569-10',
    yearBE: 2569,
    monthNum: 10,
  };
  const monthly = computeMonthlyComparison([...parsed.records, synth2569]);
  assert.equal(monthly.hasMultiYear, true);
  assert.deepEqual(monthly.years, [2568, 2569]);
  assert.equal(monthly.yoyRows[0].countsByYear[2568], 149);
  assert.equal(monthly.yoyRows[0].countsByYear[2569], 1);
  assert.ok(monthly.yoyRows[0].yoyPct !== null && monthly.yoyRows[0].yoyPct < 0);
});

test('computeTopAmphoes ranks amphoes descending within a filtered province', () => {
  const parsed = parseHotspotCsv(csvText);
  const top5All = computeTopAmphoes(parsed.records, 5);
  assert.equal(top5All.length, 5);
  for (let i = 1; i < top5All.length; i += 1) {
    assert.ok(top5All[i - 1].count >= top5All[i].count);
  }
  assert.ok(top5All[0].amphoe.length > 0 && top5All[0].province.length > 0);
  assert.ok(top5All[0].percentage > 0 && top5All[0].percentage <= 100);

  const topProvince = top5All[0].province;
  const provRecords = filterHotspots(parsed.records, {
    ...INITIAL_FILTER_STATE,
    province: topProvince,
  });
  const provAmphoes = computeTopAmphoes(provRecords, 5);
  assert.ok(provAmphoes.length >= 1);
  assert.ok(provAmphoes.every((a) => a.province === topProvince));
});

test('filterHotspots filters accurately by yearBE, monthBE, and cascading province + amphoe', () => {
  const parsed = parseHotspotCsv(csvText);
  const sampleRec = parsed.records[0];
  const synth2569 = {
    ...sampleRec,
    hotSpotId: 'TEST2569_YEAR_FILTER',
    dateBE: '2569-03-14',
    monthBE: '2569-03',
    yearBE: 2569,
    monthNum: 3,
    province: 'เชียงใหม่',
    amphoe: 'แม่แจ่ม',
  };
  const combined = [...parsed.records, synth2569];

  const only2569 = filterHotspots(combined, {
    ...INITIAL_FILTER_STATE,
    yearBE: '2569',
  });
  assert.equal(only2569.length, 1);
  assert.equal(only2569[0].hotSpotId, 'TEST2569_YEAR_FILTER');

  const only2568 = filterHotspots(combined, {
    ...INITIAL_FILTER_STATE,
    yearBE: '2568',
  });
  assert.equal(only2568.length, 149);

  const byMonth = filterHotspots(combined, {
    ...INITIAL_FILTER_STATE,
    yearBE: '2569',
    monthBE: '2569-03',
  });
  assert.equal(byMonth.length, 1);

  const byProvAmphoe = filterHotspots(combined, {
    ...INITIAL_FILTER_STATE,
    province: 'เชียงใหม่',
    amphoe: 'แม่แจ่ม',
  });
  assert.ok(byProvAmphoe.length >= 1);
  assert.ok(
    byProvAmphoe.every((r) => r.province === 'เชียงใหม่' && r.amphoe === 'แม่แจ่ม')
  );
});

test('hideLowConfidence filters out low and l confidence records case-insensitively', () => {
  assert.equal(isLowConfidenceValue('low'), true);
  assert.equal(isLowConfidenceValue('LOW'), true);
  assert.equal(isLowConfidenceValue('l'), true);
  assert.equal(isLowConfidenceValue(' L '), true);
  assert.equal(isLowConfidenceValue('nominal'), false);
  assert.equal(isLowConfidenceValue('high'), false);

  const parsed = parseHotspotCsv(csvText);
  const shortLRecord = {
    ...parsed.records[0],
    hotSpotId: 'TEST_SHORT_L_CONF',
    confidence: 'L',
  };
  const combined = [...parsed.records, shortLRecord];

  // Fallback CSV has 1 'low' record + 1 injected 'L' record = 2 low-confidence records
  const allShown = filterHotspots(combined, {
    ...INITIAL_FILTER_STATE,
    hideLowConfidence: false,
  });
  assert.equal(allShown.length, combined.length);

  const hiddenLow = filterHotspots(combined, {
    ...INITIAL_FILTER_STATE,
    hideLowConfidence: true,
  });
  assert.equal(hiddenLow.length, combined.length - 2);
  assert.ok(hiddenLow.every((r) => !isLowConfidenceValue(r.confidence)));
});

test('Includes all 6 land-use classes (including O000 and F000) when respCode=5 / พื้นที่เกษตร and excludes non-agri respArea F000', () => {
  const csv = [
    '"HotSpotID","LATITUDE","LONGITUDE","BRIGHT_TI4","SCAN","TRACK","ACQ_DATE","ACQ_TIME","SATELLITE","CONFIDENCE","VERSION","BRIGHT_TI5","FRP","INSTRUMENT","F_ALARM","วัน","เวลา","ประเทศ","CT_EN","TB_IDN","TB_CODE","ตำบล","TB_EN","AP_IDN","AP_CODE","อำเภอ","AP_EN","PV_IDN","PV_CODE","จังหวัด","PV_EN","RE_NESDB","RE_ROYIN","รหัสรับผิดชอบ","พื้นที่รับผิดชอบ","รหัสการใช้ที่ดิน","การใช้ที่ดิน","UTM_Zone","UTM East","UTM North","จุดใกล้หมู่บ้าน","ห่างหมู่บ้าน(กม)","องศาจากหมู่บ้าน","ทิศจากหมู่บ้าน","ตำบล.1","อำเภอ.1","จังหวัด.1","Link Google Map"',
    '"ID_A101","14.5","100.1","331","0.4","0.6","2026-03-01 0:00:00","700","N20","nominal","2.0NRT","298","2.1","VIIRS","0","2026-03-01 0:00:00","1400","ไทย","Thailand","1","1","ต1","T1","1","1","เมือง","Mueang","72","72","สุพรรณบุรี","Suphan","Central","Central","5","พื้นที่เกษตร","A101","นาข้าว","47","0","0","บ้าน1","0.5","10","N","ต1","เมือง","สุพรรณบุรี",""',
    '"ID_O000","14.6","100.2","331","0.4","0.6","2026-03-01 0:00:00","700","N20","nominal","2.0NRT","298","2.2","VIIRS","0","2026-03-01 0:00:00","1400","ไทย","Thailand","1","1","ต1","T1","1","1","เมือง","Mueang","72","72","สุพรรณบุรี","Suphan","Central","Central","5","พื้นที่เกษตร","O000","อื่น ๆ","47","0","0","บ้าน2","0.6","20","E","ต1","เมือง","สุพรรณบุรี",""',
    '"ID_F000_AGRI","14.7","100.3","331","0.4","0.6","2026-03-01 0:00:00","700","N20","nominal","2.0NRT","298","3.3","VIIRS","0","2026-03-01 0:00:00","1400","ไทย","Thailand","1","1","ต1","T1","1","1","เมือง","Mueang","72","72","สุพรรณบุรี","Suphan","Central","Central","5","พื้นที่เกษตร","F000","พื้นที่ป่า","47","0","0","บ้าน3","0.7","30","S","ต1","เมือง","สุพรรณบุรี",""',
    '"ID_F000_FOREST_DEPT","18.8","99.0","331","0.4","0.6","2026-03-01 0:00:00","700","N20","nominal","2.0NRT","298","4.4","VIIRS","0","2026-03-01 0:00:00","1400","ไทย","Thailand","1","1","ต1","T1","1","1","เมือง","Mueang","50","50","เชียงใหม่","ChiangMai","North","North","1","พื้นที่ป่าสงวน","F000","พื้นที่ป่า","47","0","0","บ้าน4","0.8","40","W","ต1","เมือง","เชียงใหม่",""',
  ].join('\n');

  const batch = parseHotspotCsv(csv, 'test-6-classes');
  assert.equal(batch.records.length, 3);
  assert.equal(batch.excludedNonAgriCount, 1);

  const breakdown = computeLandUseBreakdown(batch.records);
  assert.equal(breakdown.length, 6);
  const byCode = new Map(breakdown.map((b) => [b.code, b]));
  assert.equal(byCode.get('A101')?.count, 1);
  assert.equal(byCode.get('O000')?.count, 1);
  assert.equal(byCode.get('F000')?.count, 1);
  assert.equal(byCode.get('F000')?.label, 'พื้นที่ป่า');
  assert.equal(byCode.get('F000')?.color, '#14532D');
  const pctSum = breakdown.reduce((acc, b) => acc + b.percentage, 0);
  assert.ok(Math.abs(pctSum - 100) < 0.001);

  const stack = computeSskLandUseStack(batch.records);
  const ssk2 = stack.find((s) => s.sskId === 2)!;
  assert.equal(ssk2.A101, 1);
  assert.equal(ssk2.O000, 1);
  assert.equal(ssk2.F000, 1);
  assert.equal(ssk2.total, 3);

  const cross = computeProvinceLandUseCrossTab(batch.records);
  assert.equal(cross.length, 1);
  assert.equal(cross[0].province, 'สุพรรณบุรี');
  assert.equal(cross[0].O000, 1);
  assert.equal(cross[0].F000, 1);
  assert.equal(cross[0].total, 3);
});

