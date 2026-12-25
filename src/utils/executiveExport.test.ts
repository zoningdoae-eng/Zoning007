import test from 'node:test';
import assert from 'node:assert/strict';
import type { HotspotRecord } from '../types/hotspot';
import {
  buildComparisonExportBundle,
  buildExecutiveFilename,
  buildProvinceExportBundle,
  formatCompactDateRangeTagBE,
  generateComparisonCsvContent,
  generateProvinceRawCsvContent,
  generateProvinceSummaryCsvContent,
} from './executiveExport';
import {
  buildCustomPeriodOption,
  computeMultiProvinceComparison,
  computeTop10Snapshot,
} from './top10Analytics';

function makeRecord(overrides: Partial<HotspotRecord>): HotspotRecord {
  return {
    hotSpotId: overrides.hotSpotId ?? 'HS-001',
    latitude: overrides.latitude ?? 14.9799,
    longitude: overrides.longitude ?? 102.0977,
    brightTi4: 330,
    scan: 0.4,
    track: 0.4,
    acqDate: '2026-12-20',
    acqTime: '0630',
    satellite: 'NOAA-20',
    confidence: overrides.confidence ?? 'nominal',
    version: '2.0',
    brightTi5: 295,
    frp: overrides.frp ?? 12.5,
    instrument: 'VIIRS',
    fAlarm: 0,
    thaiDateRaw: '20/12/2569',
    dateBE: overrides.dateBE ?? '2569-12-20',
    monthBE: (overrides.dateBE ?? '2569-12-20').slice(0, 7),
    yearBE: Number((overrides.dateBE ?? '2569-12-20').slice(0, 4)),
    monthNum: Number((overrides.dateBE ?? '2569-12-20').slice(5, 7)),
    thaiTime: overrides.thaiTime ?? '13:30',
    countryTh: 'ประเทศไทย',
    countryEn: 'Thailand',
    tbIdn: '',
    tbCode: '',
    tambon: overrides.tambon ?? 'ในเมือง',
    tambonEn: '',
    apIdn: '',
    apCode: '',
    amphoe: overrides.amphoe ?? 'เมืองนครราชสีมา',
    amphoeEn: '',
    pvIdn: '',
    pvCode: '',
    province: overrides.province ?? 'นครราชสีมา',
    provinceEn: '',
    reNesdb: '',
    reRoyin: '',
    respCode: '5',
    respArea: 'พื้นที่เกษตร',
    landUseCode: overrides.landUseCode ?? 'A101',
    landUse: overrides.landUse ?? 'นาข้าว',
    utmZone: '',
    utmEast: '',
    utmNorth: '',
    nearVillage: overrides.nearVillage ?? 'บ้านหนองบัว',
    distanceKm: 1.2,
    angleDeg: 45,
    direction: 'NE',
    villageTambon: '',
    villageAmphoe: '',
    villageProvince: '',
    googleMapLink:
      overrides.googleMapLink ?? 'https://www.google.com/maps?q=14.9799,102.0977',
    sskId: overrides.sskId ?? 4,
    sskShortName: overrides.sskShortName ?? 'สสก.4',
    sskName: overrides.sskName ?? 'สสก.4 ขอนแก่น',
  };
}

test('formatCompactDateRangeTagBE & buildExecutiveFilename generate descriptive Thai filenames', () => {
  assert.equal(formatCompactDateRangeTagBE('2569-12-10', '2569-12-24'), '10-24ธค69');
  assert.equal(formatCompactDateRangeTagBE('2569-12-24', '2569-12-24'), '24ธค69');
  assert.equal(formatCompactDateRangeTagBE('2569-11-25', '2569-12-09'), '25พย-9ธค69');
  assert.equal(formatCompactDateRangeTagBE('2568-12-25', '2569-01-05'), '25ธค68-5มค69');

  assert.equal(
    buildExecutiveFilename('นครราชสีมา', '2569-12-10', '2569-12-24', 'csv'),
    'Hotspot_นครราชสีมา_10-24ธค69.csv'
  );
  assert.equal(
    buildExecutiveFilename('Top10', '2569-12-10', '2569-12-24', 'png'),
    'Hotspot_Top10_10-24ธค69.png'
  );
});

test('generateComparisonCsvContent starts with UTF-8 BOM and includes all 6 agricultural land-use columns', () => {
  const records: HotspotRecord[] = [
    // Range A: 2569-12-10 to 2569-12-24 (15 days)
    makeRecord({ hotSpotId: 'A1', province: 'นครราชสีมา', dateBE: '2569-12-12', landUseCode: 'A101', amphoe: 'พิมาย' }),
    makeRecord({ hotSpotId: 'A2', province: 'นครราชสีมา', dateBE: '2569-12-15', landUseCode: 'A203', amphoe: 'พิมาย' }),
    makeRecord({ hotSpotId: 'A3', province: 'นครราชสีมา', dateBE: '2569-12-18', landUseCode: 'F000', amphoe: 'ปากช่อง' }),
    makeRecord({ hotSpotId: 'A4', province: 'นครราชสีมา', dateBE: '2569-12-20', landUseCode: 'O000', amphoe: 'ปากช่อง' }),
    makeRecord({ hotSpotId: 'A5', province: 'ขอนแก่น', dateBE: '2569-12-14', landUseCode: 'A999', amphoe: 'ชุมแพ' }),
    makeRecord({ hotSpotId: 'A6', province: 'ขอนแก่น', dateBE: '2569-12-21', landUseCode: 'A202', amphoe: 'ชุมแพ' }),
    // Range B: 2569-11-25 to 2569-12-09 (15 days)
    makeRecord({ hotSpotId: 'B1', province: 'นครราชสีมา', dateBE: '2569-11-28', landUseCode: 'A101' }),
    makeRecord({ hotSpotId: 'B2', province: 'นครราชสีมา', dateBE: '2569-12-01', landUseCode: 'A101' }),
    makeRecord({ hotSpotId: 'B3', province: 'ขอนแก่น', dateBE: '2569-12-03', landUseCode: 'A999' }),
    makeRecord({ hotSpotId: 'B4', province: 'ขอนแก่น', dateBE: '2569-12-04', landUseCode: 'A999' }),
    makeRecord({ hotSpotId: 'B5', province: 'ขอนแก่น', dateBE: '2569-12-05', landUseCode: 'A999' }),
    makeRecord({ hotSpotId: 'B6', province: 'ขอนแก่น', dateBE: '2569-12-06', landUseCode: 'A999' }),
  ];

  const period = buildCustomPeriodOption(records, {
    startA: '2569-12-10',
    endA: '2569-12-24',
    startB: '2569-11-25',
    endB: '2569-12-09',
    compareEnabled: true,
  });
  const snapshot = computeTop10Snapshot(records, period, 'ทุกเขต สสก. 1–6');
  const comparison = computeMultiProvinceComparison(
    records,
    ['นครราชสีมา', 'ขอนแก่น'],
    snapshot
  );

  const bundle = buildComparisonExportBundle(
    records,
    period,
    'top10',
    snapshot,
    comparison,
    'ทุกเขต สสก. 1–6'
  );
  const csv = generateComparisonCsvContent(bundle);

  assert.equal(csv.filename, 'Hotspot_Top10_10-24ธค69.csv');
  assert.ok(csv.content.startsWith('\uFEFF'), 'CSV must start with UTF-8 BOM');

  const lines = csv.content.slice(1).split('\r\n');
  assert.equal(lines.length, 3); // header + 2 provinces
  assert.deepEqual(csv.headers, [
    'อันดับ',
    'จังหวัด',
    'เขต สสก.',
    'ยอดช่วงหลัก (A)',
    'เฉลี่ย/วัน (A)',
    'ยอดช่วงเปรียบเทียบ (B)',
    'ส่วนต่าง (+/-)',
    'ร้อยละเปลี่ยนแปลง (%)',
    'A101 นาข้าว',
    'A999 เกษตรอื่น ๆ',
    'A202 ข้าวโพดและไร่หมุนเวียน',
    'A203 อ้อย',
    'O000 อื่น ๆ',
    'F000 พื้นที่ป่า',
  ]);

  // Row 1: นครราชสีมา -> countA=4, countB=2, diff=+2, +100.00%, A101=1, A999=0, A202=0, A203=1, O000=1, F000=1
  const koratCols = lines[1].split(',');
  assert.equal(koratCols[1], 'นครราชสีมา');
  assert.equal(koratCols[3], '4');
  assert.equal(koratCols[5], '2');
  assert.equal(koratCols[6], '+2');
  assert.equal(koratCols[7], '+100.00%');
  assert.deepEqual(koratCols.slice(8), ['1', '0', '0', '1', '1', '1']);
});

test('generateProvinceSummaryCsvContent & generateProvinceRawCsvContent output accurate province data', () => {
  const records: HotspotRecord[] = [
    makeRecord({
      hotSpotId: 'HS-901',
      province: 'เชียงใหม่',
      sskId: 6,
      sskShortName: 'สสก.6',
      sskName: 'สสก.6 เชียงใหม่',
      dateBE: '2569-12-18',
      thaiTime: '14:15',
      amphoe: 'แม่แจ่ม',
      tambon: 'ช่างเคิ่ง',
      nearVillage: 'บ้านทุ่งยาว',
      landUseCode: 'A202',
      landUse: 'ข้าวโพดและไร่หมุนเวียน',
      frp: 24.5,
      latitude: 18.497,
      longitude: 98.373,
    }),
    makeRecord({
      hotSpotId: 'HS-902',
      province: 'เชียงใหม่',
      sskId: 6,
      sskShortName: 'สสก.6',
      sskName: 'สสก.6 เชียงใหม่',
      dateBE: '2569-12-22',
      thaiTime: '13:05',
      amphoe: 'ฝาง',
      tambon: 'เวียง',
      nearVillage: 'บ้านห้วยบอน',
      landUseCode: 'F000',
      landUse: 'พื้นที่ป่า',
      frp: 15.0,
      latitude: 19.916,
      longitude: 99.214,
    }),
  ];

  const period = buildCustomPeriodOption(records, {
    startA: '2569-12-10',
    endA: '2569-12-24',
    startB: '2569-11-25',
    endB: '2569-12-09',
    compareEnabled: true,
  });
  const snapshot = computeTop10Snapshot(records, period, 'ทุกเขต สสก. 1–6');
  const bundle = buildProvinceExportBundle(
    records,
    'เชียงใหม่',
    snapshot,
    period,
    'ทุกเขต สสก. 1–6'
  );

  assert.equal(bundle.countA, 2);
  assert.equal(bundle.landUseBreakdown.length, 6);
  assert.equal(
    bundle.landUseBreakdown.find((l) => l.code === 'F000')?.count,
    1
  );
  assert.equal(bundle.amphoeBreakdown.length, 2);

  const summaryCsv = generateProvinceSummaryCsvContent(bundle);
  assert.equal(summaryCsv.filename, 'Hotspot_เชียงใหม่_10-24ธค69.csv');
  assert.ok(summaryCsv.content.startsWith('\uFEFF'));
  assert.ok(summaryCsv.content.includes('F000,พื้นที่ป่า,1,50.00%'));
  assert.ok(summaryCsv.content.includes('แม่แจ่ม'));

  const rawCsv = generateProvinceRawCsvContent(bundle);
  assert.equal(rawCsv.filename, 'Hotspot_เชียงใหม่_รายจุด_10-24ธค69.csv');
  assert.ok(rawCsv.content.startsWith('\uFEFF'));
  assert.deepEqual(rawCsv.headers, [
    'HotSpotID',
    'วันที่ พ.ศ.',
    'เวลา',
    'อำเภอ',
    'ตำบล',
    'หมู่บ้าน',
    'การใช้ที่ดิน',
    'ความเชื่อมั่น',
    'FRP',
    'ละติจูด',
    'ลองจิจูด',
    'Link Google Map',
  ]);
  const rawLines = rawCsv.content.slice(1).split('\r\n');
  assert.equal(rawLines.length, 3); // header + 2 points sorted desc by date
  assert.ok(rawLines[1].startsWith('HS-902,'));
  assert.ok(rawLines[2].startsWith('HS-901,'));
});
