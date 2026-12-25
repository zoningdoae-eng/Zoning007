import test from 'node:test';
import assert from 'node:assert/strict';
import type { HotspotRecord } from '../types/hotspot';
import {
  buildDeepLinkMapFilter,
  filterTop10Records,
  INITIAL_TOP10_SCOPE_FILTER,
} from './tabScope';

function makeRecord(overrides: Partial<HotspotRecord>): HotspotRecord {
  return {
    hotSpotId: 'HS-1',
    latitude: 16.5,
    longitude: 100.2,
    brightTi4: 330,
    scan: 0.4,
    track: 0.4,
    acqDate: '2026-03-10',
    acqTime: '0600',
    satellite: 'N',
    confidence: 'nominal',
    version: '2.0NRT',
    brightTi5: 295,
    frp: 12.5,
    instrument: 'VIIRS',
    fAlarm: 0,
    thaiDateRaw: '10/03/2569',
    dateBE: '2569-03-10',
    monthBE: '2569-03',
    yearBE: 2569,
    monthNum: 3,
    thaiTime: '13:00',
    countryTh: 'ไทย',
    countryEn: 'Thailand',
    tbIdn: '',
    tbCode: '',
    tambon: 'ในเมือง',
    tambonEn: '',
    apIdn: '',
    apCode: '',
    amphoe: 'เมือง',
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
    ...overrides,
  };
}

const SAMPLE_RECORDS: HotspotRecord[] = [
  makeRecord({ hotSpotId: '1', sskId: 6, landUseCode: 'A101', confidence: 'nominal' }),
  makeRecord({ hotSpotId: '2', sskId: 6, landUseCode: 'A101', confidence: 'low' }),
  makeRecord({ hotSpotId: '3', sskId: 2, landUseCode: 'F000', landUse: 'พื้นที่ป่า', confidence: 'high' }),
  makeRecord({ hotSpotId: '4', sskId: 4, landUseCode: 'O000', landUse: 'อื่น ๆ', confidence: 'low' }),
  makeRecord({ hotSpotId: '5', sskId: 2, landUseCode: 'A999', landUse: 'พื้นที่เกษตรอื่น ๆ', confidence: 'nominal' }),
];

test('filterTop10Records returns full dataset and "ทั้งประเทศ" by default', () => {
  const res = filterTop10Records(SAMPLE_RECORDS, INITIAL_TOP10_SCOPE_FILTER);
  assert.equal(res.scopedRecords.length, 5);
  assert.equal(res.lowConfidenceCount, 2);
  assert.equal(res.scopeLabel, 'ทั้งประเทศ');
  assert.equal(res.hasActiveScope, false);
});

test('filterTop10Records filters by SSK, landUseCode (including F000 & O000), and hideLowConfidence independently', () => {
  const ssk6A101 = filterTop10Records(SAMPLE_RECORDS, {
    sskIds: [6],
    landUseCode: 'A101',
    hideLowConfidence: true,
  });
  assert.equal(ssk6A101.preLowConfRecords.length, 2);
  assert.equal(ssk6A101.lowConfidenceCount, 1);
  assert.equal(ssk6A101.scopedRecords.length, 1);
  assert.equal(ssk6A101.scopedRecords[0].hotSpotId, '1');
  assert.equal(ssk6A101.hasActiveScope, true);
  assert.match(ssk6A101.scopeLabel, /สสก\.6/);
  assert.match(ssk6A101.scopeLabel, /A101/);

  const f000Only = filterTop10Records(SAMPLE_RECORDS, {
    sskIds: [],
    landUseCode: 'F000',
    hideLowConfidence: false,
  });
  assert.equal(f000Only.scopedRecords.length, 1);
  assert.equal(f000Only.scopedRecords[0].landUseCode, 'F000');
  assert.match(f000Only.scopeLabel, /พื้นที่ป่า \(F000\)/);
});

test('buildDeepLinkMapFilter sets province, Range A start/end dates, clears period filters, and preserves landUse & hideLowConfidence', () => {
  const next = buildDeepLinkMapFilter({
    province: 'เชียงราย',
    startDate: '2569-03-01',
    endDate: '2569-03-31',
    landUseCode: 'A101',
    hideLowConfidence: true,
  });
  assert.equal(next.province, 'เชียงราย');
  assert.equal(next.startDate, '2569-03-01');
  assert.equal(next.endDate, '2569-03-31');
  assert.equal(next.yearBE, '');
  assert.equal(next.monthBE, '');
  assert.deepEqual(next.sskIds, []);
  assert.equal(next.amphoe, '');
  assert.equal(next.tambonQuery, '');
  assert.equal(next.landUseCode, 'A101');
  assert.equal(next.hideLowConfidence, true);
});
