import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { HotspotRecord } from '../types/hotspot';
import {
  applyGlobalDateChange,
  computeGlobalDateRangeSummary,
  detectActiveGlobalDatePreset,
  getDatasetDateBounds,
  resolveGlobalDatePreset,
} from './globalDateRange';

function makeRecord(id: string, dateBE: string): HotspotRecord {
  const yearBE = Number(dateBE.slice(0, 4));
  const monthBE = dateBE.slice(0, 7);
  const monthNum = Number(dateBE.slice(5, 7));
  return {
    hotSpotId: id,
    latitude: 14.5,
    longitude: 100.1,
    brightTi4: 330,
    scan: 0.4,
    track: 0.4,
    acqDate: dateBE,
    acqTime: '1300',
    satellite: 'N',
    confidence: 'nominal',
    version: '2.0NRT',
    brightTi5: 295,
    frp: 15,
    instrument: 'VIIRS',
    fAlarm: 0,
    thaiDateRaw: dateBE,
    dateBE,
    monthBE,
    yearBE,
    monthNum,
    thaiTime: '13:00',
    countryTh: 'ไทย',
    countryEn: 'Thailand',
    tbIdn: '720101',
    tbCode: '01',
    tambon: 'ท่าพี่เลี้ยง',
    tambonEn: 'Tha Phi Liang',
    apIdn: '7201',
    apCode: '01',
    amphoe: 'เมืองสุพรรณบุรี',
    amphoeEn: 'Mueang Suphan Buri',
    pvIdn: '72',
    pvCode: '72',
    province: 'สุพรรณบุรี',
    provinceEn: 'Suphan Buri',
    reNesdb: 'ภาคกลาง',
    reRoyin: 'ภาคกลาง',
    respCode: '01',
    respArea: 'พื้นที่เกษตร',
    landUseCode: 'A101',
    landUse: 'นาข้าว',
    utmZone: '47',
    utmEast: '0',
    utmNorth: '0',
    nearVillage: 'บ้านทดสอบ',
    distanceKm: 1.2,
    angleDeg: 0,
    direction: 'N',
    villageTambon: 'ท่าพี่เลี้ยง',
    villageAmphoe: 'เมืองสุพรรณบุรี',
    villageProvince: 'สุพรรณบุรี',
    googleMapLink: '',
    sskId: 2,
    sskShortName: 'สสก.2',
    sskName: 'สสก.2 ราชบุรี',
  };
}

describe('globalDateRange helpers', () => {
  const sampleRecords: HotspotRecord[] = [
    makeRecord('1', '2568-10-01'),
    makeRecord('2', '2569-09-16'),
    makeRecord('3', '2569-09-30'),
  ];

  it('computes dataset bounds and calendar year picker limits safely', () => {
    const bounds = getDatasetDateBounds(sampleRecords);
    assert.equal(bounds.minDateBE, '2568-10-01');
    assert.equal(bounds.maxDateBE, '2569-09-30');
    assert.equal(bounds.minPickerCE, '2025-01-01');
    assert.equal(bounds.maxPickerCE, '2026-12-31');
    assert.equal(bounds.totalCalendarDays, 365);
  });

  it('resolves and detects all 5 global quick presets accurately', () => {
    const all = resolveGlobalDatePreset(sampleRecords, 'all');
    assert.deepEqual(all, { startDate: '', endDate: '' });
    assert.equal(
      detectActiveGlobalDatePreset(sampleRecords, all.startDate, all.endDate),
      'all'
    );

    const latestDay = resolveGlobalDatePreset(sampleRecords, 'latest_day');
    assert.deepEqual(latestDay, {
      startDate: '2569-09-30',
      endDate: '2569-09-30',
    });
    assert.equal(
      detectActiveGlobalDatePreset(
        sampleRecords,
        latestDay.startDate,
        latestDay.endDate
      ),
      'latest_day'
    );

    const last7 = resolveGlobalDatePreset(sampleRecords, 'last_7_days');
    assert.deepEqual(last7, {
      startDate: '2569-09-24',
      endDate: '2569-09-30',
    });
    assert.equal(
      detectActiveGlobalDatePreset(
        sampleRecords,
        last7.startDate,
        last7.endDate
      ),
      'last_7_days'
    );

    const latestMonth = resolveGlobalDatePreset(sampleRecords, 'latest_month');
    assert.deepEqual(latestMonth, {
      startDate: '2569-09-01',
      endDate: '2569-09-30',
    });
    assert.equal(
      detectActiveGlobalDatePreset(
        sampleRecords,
        latestMonth.startDate,
        latestMonth.endDate
      ),
      'latest_month'
    );

    const latestYear = resolveGlobalDatePreset(sampleRecords, 'latest_year');
    assert.deepEqual(latestYear, {
      startDate: '2569-01-01',
      endDate: '2569-12-31',
    });
    assert.equal(
      detectActiveGlobalDatePreset(
        sampleRecords,
        latestYear.startDate,
        latestYear.endDate
      ),
      'latest_year'
    );

    // Arbitrary custom range returns null
    assert.equal(
      detectActiveGlobalDatePreset(sampleRecords, '2569-09-16', '2569-09-30'),
      null
    );
  });

  it('auto-swaps when endDate is chosen before startDate, and allows clearing one side', () => {
    const swapped = applyGlobalDateChange(
      '2569-09-20',
      '2569-09-30',
      'endDate',
      '2569-09-10'
    );
    assert.equal(swapped.wasSwapped, true);
    assert.equal(swapped.startDate, '2569-09-10');
    assert.equal(swapped.endDate, '2569-09-20');

    const cleared = applyGlobalDateChange(
      '2569-09-20',
      '2569-09-30',
      'startDate',
      ''
    );
    assert.equal(cleared.wasSwapped, false);
    assert.equal(cleared.startDate, '');
    assert.equal(cleared.endDate, '2569-09-30');
  });

  it('formats filtered and unfiltered header summaries consistently', () => {
    const bounds = getDatasetDateBounds(sampleRecords);

    const filtered = computeGlobalDateRangeSummary(
      bounds,
      '2569-09-16',
      '2569-09-30',
      45
    );
    assert.equal(filtered.isFiltered, true);
    assert.equal(filtered.days, 15);
    assert.equal(filtered.avgPerDay, 3);
    assert.equal(filtered.text, '(15 วัน · 45 จุด · เฉลี่ย 3.0/วัน)');

    const unfiltered = computeGlobalDateRangeSummary(bounds, '', '', 3650);
    assert.equal(unfiltered.isFiltered, false);
    assert.equal(unfiltered.days, 365);
    assert.equal(unfiltered.avgPerDay, 10);
    assert.equal(
      unfiltered.text,
      '(ทั้งหมด 365 วัน · 3,650 จุด · เฉลี่ย 10.0/วัน)'
    );
  });
});
