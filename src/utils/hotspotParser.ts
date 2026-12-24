import Papa from 'papaparse';
import {
  getLandUseDisplayLabel,
  getSskByProvince,
  isAgriRespArea,
  normalizeAgriLandUseCode,
  normalizeProvinceName,
} from '../constants/sskMap';
import type { HotspotRecord } from '../types/hotspot';
import { normalizeHotspotTime, parseThaiDate } from './dateThai';
import { detectSensitivePiiColumns, isSensitivePiiColumn } from './piiFilter';

function toNum(val: string | undefined, fallback = 0): number {
  const cleaned = (val ?? '').trim().replace(/,/g, '');
  if (!cleaned) return fallback;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : fallback;
}

function toNullableNum(val: string | undefined): number | null {
  const cleaned = (val ?? '').trim().replace(/,/g, '');
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

function cleanStr(val: string | undefined): string {
  return (val ?? '').trim();
}

/**
 * Normalizes raw CSV headers so duplicate columns like `ตำบล`, `อำเภอ`, `จังหวัด`
 * (which appear twice in the 48-column schema) map cleanly to `ตำบล` and `ตำบล.1`,
 * while also stripping any sensitive PII headers automatically.
 */
export function buildNormalizedHeaders(rawHeaders: string[]): {
  headers: string[];
  strippedPiiColumns: string[];
} {
  const seenCounts = new Map<string, number>();
  const strippedPiiColumns = detectSensitivePiiColumns(rawHeaders);

  const headers = rawHeaders.map((raw) => {
    const base = (raw || '').replace(/^\uFEFF/, '').trim();
    if (!base) return '';
    if (isSensitivePiiColumn(base)) {
      return '__PII_REDACTED__';
    }
    const prev = seenCounts.get(base) ?? 0;
    seenCounts.set(base, prev + 1);
    if (prev === 0) return base;
    return `${base}.${prev}`;
  });

  return { headers, strippedPiiColumns };
}

export interface ParsedCsvBatch {
  records: HotspotRecord[];
  rawRowCount: number;
  duplicateCount: number;
  excludedNonAgriCount: number;
  strippedPiiColumns: string[];
}

export function parseHotspotCsv(
  csvText: string,
  sourceTab?: string
): ParsedCsvBatch {
  const parsed = Papa.parse<string[]>(csvText, {
    header: false,
    skipEmptyLines: 'greedy',
  });

  const rows = parsed.data ?? [];
  if (rows.length < 2) {
    return {
      records: [],
      rawRowCount: 0,
      duplicateCount: 0,
      excludedNonAgriCount: 0,
      strippedPiiColumns: [],
    };
  }

  const { headers, strippedPiiColumns } = buildNormalizedHeaders(rows[0]);
  const colIndex = new Map<string, number>();
  headers.forEach((h, idx) => {
    if (h && h !== '__PII_REDACTED__' && !colIndex.has(h)) {
      colIndex.set(h, idx);
    }
  });

  const getCell = (row: string[], ...candidates: string[]): string => {
    for (const key of candidates) {
      const idx = colIndex.get(key);
      if (idx !== undefined && row[idx] !== undefined) {
        return cleanStr(row[idx]);
      }
    }
    return '';
  };

  const parsedRecords: HotspotRecord[] = [];
  const seenIds = new Set<string>();
  let rawRowCount = 0;
  let duplicateCount = 0;
  let excludedNonAgriCount = 0;

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (!row || row.every((c) => !cleanStr(c))) continue;

    const hotSpotId = getCell(row, 'HotSpotID');
    const latStr = getCell(row, 'LATITUDE');
    const lngStr = getCell(row, 'LONGITUDE');

    // Skip invalid/non-data rows (e.g., HTML error page or summary footer)
    if (!hotSpotId || (!latStr && !lngStr)) continue;

    rawRowCount++;

    const latitude = toNum(latStr, NaN);
    const longitude = toNum(lngStr, NaN);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) continue;

    const dedupeKey = hotSpotId.trim();
    if (seenIds.has(dedupeKey)) {
      duplicateCount++;
      continue;
    }
    seenIds.add(dedupeKey);

    const respCode = getCell(row, 'รหัสรับผิดชอบ', 'รหัสพื้นที่รับผิดชอบ');
    const rawRespArea = getCell(row, 'พื้นที่รับผิดชอบ');
    const respArea = rawRespArea || (respCode === '5' ? 'พื้นที่เกษตร' : '');

    const rawLandUseCode = getCell(row, 'รหัสการใช้ที่ดิน');
    const rawLandUse = getCell(row, 'การใช้ที่ดิน');
    const landUseCode = normalizeAgriLandUseCode(rawLandUseCode, rawLandUse);
    if (!isAgriRespArea(respCode, respArea) || !landUseCode) {
      excludedNonAgriCount++;
      continue;
    }
    const landUse = getLandUseDisplayLabel(landUseCode, rawLandUse);

    const acqDate = getCell(row, 'ACQ_DATE');
    const thaiDateRaw = getCell(row, 'วัน');
    const dateInfo = parseThaiDate(thaiDateRaw, acqDate);

    const province = normalizeProvinceName(getCell(row, 'จังหวัด'));
    const ssk = getSskByProvince(province);

    const acqTime = normalizeHotspotTime(getCell(row, 'ACQ_TIME'));
    const thaiTime = normalizeHotspotTime(getCell(row, 'เวลา')) || acqTime;

    const googleMapLink =
      getCell(row, 'Link Google Map') ||
      `https://maps.google.com/maps?q=${latitude},${longitude}`;

    parsedRecords.push({
      hotSpotId,
      latitude,
      longitude,
      brightTi4: toNum(getCell(row, 'BRIGHT_TI4'), 0),
      scan: toNum(getCell(row, 'SCAN'), 0),
      track: toNum(getCell(row, 'TRACK'), 0),
      acqDate,
      acqTime,
      satellite: getCell(row, 'SATELLITE'),
      confidence: getCell(row, 'CONFIDENCE').toLowerCase() || 'nominal',
      version: getCell(row, 'VERSION'),
      brightTi5: toNum(getCell(row, 'BRIGHT_TI5'), 0),
      frp: toNum(getCell(row, 'FRP'), 0),
      instrument: getCell(row, 'INSTRUMENT'),
      fAlarm: toNum(getCell(row, 'F_ALARM'), 0),
      thaiDateRaw,
      dateBE: dateInfo.dateBE,
      monthBE: dateInfo.monthBE,
      yearBE: dateInfo.yearBE,
      monthNum: dateInfo.monthNum,
      thaiTime,
      countryTh: getCell(row, 'ประเทศ'),
      countryEn: getCell(row, 'CT_EN'),
      tbIdn: getCell(row, 'TB_IDN'),
      tbCode: getCell(row, 'TB_CODE'),
      tambon: getCell(row, 'ตำบล'),
      tambonEn: getCell(row, 'TB_EN'),
      apIdn: getCell(row, 'AP_IDN'),
      apCode: getCell(row, 'AP_CODE'),
      amphoe: getCell(row, 'อำเภอ'),
      amphoeEn: getCell(row, 'AP_EN'),
      pvIdn: getCell(row, 'PV_IDN'),
      pvCode: getCell(row, 'PV_CODE'),
      province,
      provinceEn: getCell(row, 'PV_EN'),
      reNesdb: getCell(row, 'RE_NESDB'),
      reRoyin: getCell(row, 'RE_ROYIN'),
      respCode,
      respArea,
      landUseCode,
      landUse,
      utmZone: getCell(row, 'UTM_Zone'),
      utmEast: getCell(row, 'UTM East'),
      utmNorth: getCell(row, 'UTM North'),
      nearVillage: getCell(row, 'จุดใกล้หมู่บ้าน', 'หมู่บ้านใกล้เคียง'),
      distanceKm: toNullableNum(
        getCell(row, 'ห่างหมู่บ้าน(กม)', 'ห่างหมู่บ้าน (กม)', 'ระยะห่าง')
      ),
      angleDeg: toNullableNum(getCell(row, 'องศาจากหมู่บ้าน')),
      direction: getCell(row, 'ทิศจากหมู่บ้าน').toUpperCase(),
      villageTambon: getCell(row, 'ตำบล.1', 'ตำบล_1'),
      villageAmphoe: getCell(row, 'อำเภอ.1', 'อำเภอ_1'),
      villageProvince: getCell(row, 'จังหวัด.1', 'จังหวัด_1'),
      googleMapLink,
      sskId: ssk.id,
      sskShortName: ssk.shortName,
      sskName: ssk.name,
      sourceTab,
    });
  }

  const deduped = deduplicateHotspots(parsedRecords);
  return {
    records: deduped.records,
    rawRowCount,
    duplicateCount: duplicateCount + deduped.duplicateCount,
    excludedNonAgriCount,
    strippedPiiColumns,
  };
}

export function deduplicateHotspots(records: HotspotRecord[]): {
  records: HotspotRecord[];
  duplicateCount: number;
} {
  const seen = new Set<string>();
  const unique: HotspotRecord[] = [];
  let duplicateCount = 0;

  for (const rec of records) {
    const key = rec.hotSpotId.trim();
    if (!key) continue;
    if (seen.has(key)) {
      duplicateCount++;
      continue;
    }
    seen.add(key);
    unique.push(rec);
  }

  // Sort chronologically by BE date then normalized HH:mm time
  unique.sort((a, b) => {
    const dateCmp = a.dateBE.localeCompare(b.dateBE);
    if (dateCmp !== 0) return dateCmp;
    return a.thaiTime.localeCompare(b.thaiTime);
  });

  return { records: unique, duplicateCount };
}
