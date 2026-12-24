import {
  LAND_USE_CATALOG,
  SSK_OFFICES,
  getLandUseColor,
  getLandUseDisplayLabel,
  isAllowedAgriLandUseCode,
} from '../constants/sskMap';
import type { FilterState, HotspotRecord } from '../types/hotspot';
import { THAI_MONTH_NAMES_SHORT, formatThaiMonthLabel } from './dateThai';

export function isLowConfidenceValue(confidence: string | undefined): boolean {
  const normalized = (confidence ?? '').trim().toLowerCase();
  return normalized === 'low' || normalized === 'l';
}

export function filterHotspots(
  records: HotspotRecord[],
  filters: FilterState
): HotspotRecord[] {
  const tambonSearch = filters.tambonQuery.trim().toLowerCase();

  const normProvFilter = filters.province
    .trim()
    .replace(/^(จังหวัด|จ\.)\s*/g, '')
    .trim();
  const normAmpFilter = filters.amphoe
    .trim()
    .replace(/^(อำเภอ|อ\.|เขต)\s*/g, '')
    .trim();

  return records.filter((r) => {
    if (filters.startDate && r.dateBE && r.dateBE < filters.startDate) {
      return false;
    }
    if (filters.endDate && r.dateBE && r.dateBE > filters.endDate) {
      return false;
    }
    if (filters.yearBE && String(r.yearBE) !== filters.yearBE) {
      return false;
    }
    if (filters.monthBE && r.monthBE !== filters.monthBE) {
      return false;
    }
    if (filters.sskIds.length > 0 && !filters.sskIds.includes(r.sskId)) {
      return false;
    }
    if (normProvFilter) {
      const recProv = r.province.trim().replace(/^(จังหวัด|จ\.)\s*/g, '').trim();
      if (recProv !== normProvFilter) return false;
    }
    if (normAmpFilter) {
      const recAmp = r.amphoe.trim().replace(/^(อำเภอ|อ\.|เขต)\s*/g, '').trim();
      if (recAmp !== normAmpFilter) return false;
    }
    if (tambonSearch) {
      const hay = `${r.province} ${r.amphoe} ${r.tambon} ${r.tambonEn} ${r.nearVillage}`.toLowerCase();
      if (!hay.includes(tambonSearch)) return false;
    }
    if (filters.respArea && r.respArea !== filters.respArea) {
      return false;
    }
    if (filters.landUseCode && r.landUseCode !== filters.landUseCode) {
      return false;
    }
    if (filters.confidence && r.confidence !== filters.confidence) {
      return false;
    }
    if (filters.hideLowConfidence && isLowConfidenceValue(r.confidence)) {
      return false;
    }
    return true;
  });
}

export interface OverviewKPI {
  totalPoints: number;
  uniqueDays: number;
  provinceCount: number;
  topSsk: { id: number; name: string; shortName: string; count: number } | null;
  topProvince: { province: string; sskShortName: string; count: number } | null;
  peakDay: { dateBE: string; count: number } | null;
  minDateBE: string;
  maxDateBE: string;
  frpMean: number;
  frpMax: number;
  nearVillageUnder1KmCount: number;
  nearVillageUnder1KmPct: number;
}

export function computeOverviewKPI(records: HotspotRecord[]): OverviewKPI {
  const totalPoints = records.length;
  if (totalPoints === 0) {
    return {
      totalPoints: 0,
      uniqueDays: 0,
      provinceCount: 0,
      topSsk: null,
      topProvince: null,
      peakDay: null,
      minDateBE: '',
      maxDateBE: '',
      frpMean: 0,
      frpMax: 0,
      nearVillageUnder1KmCount: 0,
      nearVillageUnder1KmPct: 0,
    };
  }

  const dayMap = new Map<string, number>();
  const provinceMap = new Map<string, { count: number; sskShortName: string }>();
  const sskMap = new Map<number, number>();

  let frpSum = 0;
  let frpMax = -Infinity;
  let under1Km = 0;
  let distanceMeasuredCount = 0;

  for (const r of records) {
    if (r.dateBE) {
      dayMap.set(r.dateBE, (dayMap.get(r.dateBE) ?? 0) + 1);
    }
    if (r.province) {
      const prev = provinceMap.get(r.province);
      provinceMap.set(r.province, {
        count: (prev?.count ?? 0) + 1,
        sskShortName: r.sskShortName,
      });
    }
    sskMap.set(r.sskId, (sskMap.get(r.sskId) ?? 0) + 1);

    frpSum += r.frp;
    if (r.frp > frpMax) frpMax = r.frp;

    if (r.distanceKm !== null) {
      distanceMeasuredCount++;
      if (r.distanceKm <= 1) under1Km++;
    }
  }

  const sortedDays = Array.from(dayMap.keys()).sort();
  let peakDay: { dateBE: string; count: number } | null = null;
  for (const [dateBE, count] of dayMap.entries()) {
    if (!peakDay || count > peakDay.count) {
      peakDay = { dateBE, count };
    }
  }

  let topSsk: OverviewKPI['topSsk'] = null;
  for (const office of SSK_OFFICES) {
    const count = sskMap.get(office.id) ?? 0;
    if (count > 0 && (!topSsk || count > topSsk.count)) {
      topSsk = {
        id: office.id,
        name: office.name,
        shortName: office.shortName,
        count,
      };
    }
  }

  let topProvince: OverviewKPI['topProvince'] = null;
  for (const [province, info] of provinceMap.entries()) {
    if (!topProvince || info.count > topProvince.count) {
      topProvince = {
        province,
        sskShortName: info.sskShortName,
        count: info.count,
      };
    }
  }

  return {
    totalPoints,
    uniqueDays: dayMap.size,
    provinceCount: provinceMap.size,
    topSsk,
    topProvince,
    peakDay,
    minDateBE: sortedDays[0] ?? '',
    maxDateBE: sortedDays[sortedDays.length - 1] ?? '',
    frpMean: frpSum / totalPoints,
    frpMax: Number.isFinite(frpMax) ? frpMax : 0,
    nearVillageUnder1KmCount: under1Km,
    nearVillageUnder1KmPct:
      distanceMeasuredCount > 0 ? (under1Km / distanceMeasuredCount) * 100 : 0,
  };
}

export interface DailySeriesItem {
  dateBE: string;
  count: number;
  avgFrp: number;
}

export function computeDailySeries(records: HotspotRecord[]): DailySeriesItem[] {
  const map = new Map<string, { count: number; frpSum: number }>();
  for (const r of records) {
    if (!r.dateBE) continue;
    const prev = map.get(r.dateBE) ?? { count: 0, frpSum: 0 };
    prev.count += 1;
    prev.frpSum += r.frp;
    map.set(r.dateBE, prev);
  }
  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([dateBE, v]) => ({
      dateBE,
      count: v.count,
      avgFrp: Number((v.frpSum / v.count).toFixed(2)),
    }));
}

export interface SskSummaryItem {
  id: number;
  shortName: string;
  name: string;
  hq: string;
  color: string;
  count: number;
  percentage: number;
}

export function computeSskBreakdown(records: HotspotRecord[]): SskSummaryItem[] {
  const total = records.length;
  const counts = new Map<number, number>();
  for (const r of records) {
    counts.set(r.sskId, (counts.get(r.sskId) ?? 0) + 1);
  }
  return SSK_OFFICES.map((office) => {
    const count = counts.get(office.id) ?? 0;
    return {
      id: office.id,
      shortName: office.shortName,
      name: office.name,
      hq: office.hq,
      color: office.color,
      count,
      percentage: total > 0 ? (count / total) * 100 : 0,
    };
  });
}

export interface ProvinceSummaryItem {
  province: string;
  sskId: number;
  sskShortName: string;
  count: number;
  percentage: number;
}

export function computeTopProvinces(
  records: HotspotRecord[],
  limit = 10
): ProvinceSummaryItem[] {
  const total = records.length;
  const map = new Map<string, { sskId: number; sskShortName: string; count: number }>();
  for (const r of records) {
    if (!r.province) continue;
    const prev = map.get(r.province);
    map.set(r.province, {
      sskId: r.sskId,
      sskShortName: r.sskShortName,
      count: (prev?.count ?? 0) + 1,
    });
  }
  return Array.from(map.entries())
    .map(([province, info]) => ({
      province,
      sskId: info.sskId,
      sskShortName: info.sskShortName,
      count: info.count,
      percentage: total > 0 ? (info.count / total) * 100 : 0,
    }))
    .sort((a, b) => b.count - a.count || a.province.localeCompare(b.province, 'th'))
    .slice(0, limit);
}

export interface AmphoeSummaryItem {
  amphoe: string;
  province: string;
  sskId: number;
  count: number;
  percentage: number;
}

export function computeTopAmphoes(
  records: HotspotRecord[],
  limit = 5
): AmphoeSummaryItem[] {
  const total = records.length;
  const map = new Map<string, { amphoe: string; province: string; sskId: number; count: number }>();
  for (const r of records) {
    if (!r.amphoe) continue;
    const key = `${r.province}|${r.amphoe}`;
    const prev = map.get(key);
    map.set(key, {
      amphoe: r.amphoe,
      province: r.province,
      sskId: r.sskId,
      count: (prev?.count ?? 0) + 1,
    });
  }
  return Array.from(map.values())
    .map((info) => ({
      amphoe: info.amphoe,
      province: info.province,
      sskId: info.sskId,
      count: info.count,
      percentage: total > 0 ? (info.count / total) * 100 : 0,
    }))
    .sort((a, b) => b.count - a.count || a.amphoe.localeCompare(b.amphoe, 'th'))
    .slice(0, limit);
}

export interface LandUseBreakdownItem {
  code: string;
  label: string;
  color: string;
  count: number;
  percentage: number;
}

export function computeLandUseBreakdown(
  records: HotspotRecord[]
): LandUseBreakdownItem[] {
  const map = new Map<string, { label: string; count: number }>();

  for (const item of LAND_USE_CATALOG) {
    map.set(item.code, { label: item.label, count: 0 });
  }

  let total = 0;
  for (const r of records) {
    const code = (r.landUseCode || '').trim().toUpperCase();
    if (!isAllowedAgriLandUseCode(code)) continue;
    const prev = map.get(code);
    map.set(code, {
      label: prev?.label ?? getLandUseDisplayLabel(code, r.landUse),
      count: (prev?.count ?? 0) + 1,
    });
    total += 1;
  }

  return Array.from(map.entries())
    .map(([code, v]) => ({
      code,
      label: v.label,
      color: getLandUseColor(code),
      count: v.count,
      percentage: total > 0 ? (v.count / total) * 100 : 0,
    }))
    .sort((a, b) => b.count - a.count);
}

export interface DailySskMatrixRow {
  dateBE: string;
  counts: Record<number, number>; // sskId 1..6 -> count
  total: number;
}

export interface DailySskMatrix {
  rows: DailySskMatrixRow[];
  columnTotals: Record<number, number>;
  grandTotal: number;
  maxCell: number;
}

export function computeDailySskMatrix(records: HotspotRecord[]): DailySskMatrix {
  const rowMap = new Map<string, Record<number, number>>();
  const columnTotals: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
  let maxCell = 0;

  for (const r of records) {
    if (!r.dateBE) continue;
    let row = rowMap.get(r.dateBE);
    if (!row) {
      row = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
      rowMap.set(r.dateBE, row);
    }
    if (r.sskId >= 1 && r.sskId <= 6) {
      row[r.sskId] = (row[r.sskId] ?? 0) + 1;
      columnTotals[r.sskId] = (columnTotals[r.sskId] ?? 0) + 1;
      if (row[r.sskId] > maxCell) maxCell = row[r.sskId];
    }
  }

  const rows: DailySskMatrixRow[] = Array.from(rowMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([dateBE, counts]) => {
      const total =
        (counts[1] ?? 0) +
        (counts[2] ?? 0) +
        (counts[3] ?? 0) +
        (counts[4] ?? 0) +
        (counts[5] ?? 0) +
        (counts[6] ?? 0);
      return { dateBE, counts, total };
    });

  return {
    rows,
    columnTotals,
    grandTotal: records.length,
    maxCell,
  };
}

export interface MonthlySummaryRow {
  monthBE: string;
  label: string;
  yearBE: number;
  monthNum: number;
  total: number;
  sskCounts: Record<number, number>;
  avgFrp: number;
  provinceCount: number;
}

export interface MonthlyYoYComparisonRow {
  monthNum: number;
  monthLabel: string;
  countsByYear: Record<number, number>;
  yoyPct: number | null; // latestYear vs previousYear
}

export interface MonthlyComparisonResult {
  monthlyRows: MonthlySummaryRow[];
  years: number[];
  yoyRows: MonthlyYoYComparisonRow[];
  hasMultiYear: boolean;
}

export function computeMonthlyComparison(
  records: HotspotRecord[]
): MonthlyComparisonResult {
  const monthMap = new Map<
    string,
    {
      yearBE: number;
      monthNum: number;
      total: number;
      frpSum: number;
      sskCounts: Record<number, number>;
      provinces: Set<string>;
    }
  >();

  const yearSet = new Set<number>();

  for (const r of records) {
    if (!r.monthBE || !r.yearBE) continue;
    yearSet.add(r.yearBE);
    let bucket = monthMap.get(r.monthBE);
    if (!bucket) {
      bucket = {
        yearBE: r.yearBE,
        monthNum: r.monthNum,
        total: 0,
        frpSum: 0,
        sskCounts: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 },
        provinces: new Set<string>(),
      };
      monthMap.set(r.monthBE, bucket);
    }
    bucket.total += 1;
    bucket.frpSum += r.frp;
    if (r.sskId >= 1 && r.sskId <= 6) {
      bucket.sskCounts[r.sskId] = (bucket.sskCounts[r.sskId] ?? 0) + 1;
    }
    if (r.province) bucket.provinces.add(r.province);
  }

  const monthlyRows: MonthlySummaryRow[] = Array.from(monthMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([monthBE, b]) => ({
      monthBE,
      label: formatThaiMonthLabel(monthBE),
      yearBE: b.yearBE,
      monthNum: b.monthNum,
      total: b.total,
      sskCounts: b.sskCounts,
      avgFrp: Number((b.frpSum / b.total).toFixed(2)),
      provinceCount: b.provinces.size,
    }));

  const years = Array.from(yearSet).sort((a, b) => a - b);
  const hasMultiYear = years.length > 1;

  const activeMonths = Array.from(
    new Set(monthlyRows.map((m) => m.monthNum))
  ).sort((a, b) => a - b);

  const yoyRows: MonthlyYoYComparisonRow[] = activeMonths.map((monthNum) => {
    const countsByYear: Record<number, number> = {};
    for (const y of years) {
      const mKey = `${y}-${String(monthNum).padStart(2, '0')}`;
      countsByYear[y] = monthMap.get(mKey)?.total ?? 0;
    }
    let yoyPct: number | null = null;
    if (hasMultiYear) {
      const prevYear = years[years.length - 2];
      const currYear = years[years.length - 1];
      const prevVal = countsByYear[prevYear] ?? 0;
      const currVal = countsByYear[currYear] ?? 0;
      if (prevVal > 0) {
        yoyPct = Number((((currVal - prevVal) / prevVal) * 100).toFixed(1));
      }
    }
    return {
      monthNum,
      monthLabel: THAI_MONTH_NAMES_SHORT[monthNum - 1] ?? String(monthNum),
      countsByYear,
      yoyPct,
    };
  });

  return {
    monthlyRows,
    years,
    yoyRows,
    hasMultiYear,
  };
}

export interface SskLandUseStackRow {
  sskId: number;
  shortName: string;
  name: string;
  A101: number;
  A999: number;
  A202: number;
  A203: number;
  O000: number;
  F000: number;
  total: number;
}

export function computeSskLandUseStack(
  records: HotspotRecord[]
): SskLandUseStackRow[] {
  const rows = SSK_OFFICES.map((office) => ({
    sskId: office.id,
    shortName: office.shortName,
    name: office.name,
    A101: 0,
    A999: 0,
    A202: 0,
    A203: 0,
    O000: 0,
    F000: 0,
    total: 0,
  }));

  for (const r of records) {
    const code = (r.landUseCode || '').trim().toUpperCase();
    if (!isAllowedAgriLandUseCode(code)) continue;
    const row = rows.find((item) => item.sskId === r.sskId);
    if (!row) continue;
    row[code] += 1;
    row.total += 1;
  }

  return rows;
}

export interface ProvinceLandUseCrossRow {
  province: string;
  sskId: number;
  sskShortName: string;
  respAreas: string[];
  A101: number;
  A202: number;
  A203: number;
  A999: number;
  O000: number;
  F000: number;
  total: number;
}

export function computeProvinceLandUseCrossTab(
  records: HotspotRecord[]
): ProvinceLandUseCrossRow[] {
  const map = new Map<
    string,
    {
      sskId: number;
      sskShortName: string;
      respSet: Set<string>;
      counts: Record<'A101' | 'A202' | 'A203' | 'A999' | 'O000' | 'F000', number>;
      total: number;
    }
  >();

  for (const r of records) {
    if (!r.province) continue;
    const code = (r.landUseCode || '').trim().toUpperCase();
    if (!isAllowedAgriLandUseCode(code)) continue;
    let entry = map.get(r.province);
    if (!entry) {
      entry = {
        sskId: r.sskId,
        sskShortName: r.sskShortName,
        respSet: new Set<string>(),
        counts: { A101: 0, A202: 0, A203: 0, A999: 0, O000: 0, F000: 0 },
        total: 0,
      };
      map.set(r.province, entry);
    }
    const respLabel = r.respCode ? `[${r.respCode}] ${r.respArea}` : r.respArea;
    if (respLabel) entry.respSet.add(respLabel);
    entry.counts[code] += 1;
    entry.total += 1;
  }

  return Array.from(map.entries())
    .map(([province, e]) => ({
      province,
      sskId: e.sskId,
      sskShortName: e.sskShortName,
      respAreas: Array.from(e.respSet),
      A101: e.counts.A101,
      A202: e.counts.A202,
      A203: e.counts.A203,
      A999: e.counts.A999,
      O000: e.counts.O000,
      F000: e.counts.F000,
      total: e.total,
    }))
    .sort((a, b) => b.total - a.total || a.province.localeCompare(b.province, 'th'));
}

export interface RespAreaSummaryItem {
  respCode: string;
  respArea: string;
  count: number;
  percentage: number;
}

export function computeRespAreaBreakdown(
  records: HotspotRecord[]
): RespAreaSummaryItem[] {
  const total = records.length;
  const map = new Map<string, { respCode: string; respArea: string; count: number }>();
  for (const r of records) {
    const key = `${r.respCode}|${r.respArea}`;
    const prev = map.get(key);
    map.set(key, {
      respCode: r.respCode || '-',
      respArea: r.respArea || 'ไม่ระบุ',
      count: (prev?.count ?? 0) + 1,
    });
  }
  return Array.from(map.values())
    .map((v) => ({
      ...v,
      percentage: total > 0 ? (v.count / total) * 100 : 0,
    }))
    .sort((a, b) => b.count - a.count);
}

export interface FrpAnalytics {
  min: number;
  median: number;
  mean: number;
  max: number;
  histogram: { bin: string; count: number }[];
  top10: HotspotRecord[];
}

export function computeFrpAnalytics(records: HotspotRecord[]): FrpAnalytics {
  if (records.length === 0) {
    return { min: 0, median: 0, mean: 0, max: 0, histogram: [], top10: [] };
  }

  const values = records.map((r) => r.frp).sort((a, b) => a - b);
  const min = values[0];
  const max = values[values.length - 1];
  const mean = values.reduce((acc, v) => acc + v, 0) / values.length;
  const mid = Math.floor(values.length / 2);
  const median =
    values.length % 2 === 0 ? (values[mid - 1] + values[mid]) / 2 : values[mid];

  const bins = [
    { bin: '0–2 MW', min: 0, max: 2, count: 0 },
    { bin: '2–4 MW', min: 2, max: 4, count: 0 },
    { bin: '4–6 MW', min: 4, max: 6, count: 0 },
    { bin: '6–8 MW', min: 6, max: 8, count: 0 },
    { bin: '8–10 MW', min: 8, max: 10, count: 0 },
    { bin: '>10 MW', min: 10, max: Infinity, count: 0 },
  ];

  for (const v of values) {
    const bucket = bins.find((b) => v >= b.min && v < b.max) ?? bins[bins.length - 1];
    bucket.count += 1;
  }

  const top10 = [...records].sort((a, b) => b.frp - a.frp).slice(0, 10);

  return {
    min,
    median,
    mean,
    max,
    histogram: bins.map(({ bin, count }) => ({ bin, count })),
    top10,
  };
}

export interface DataQualityAuditSummary {
  duplicateCount: number;
  excludedNonAgriCount: number;
  lowConfidenceCount: number;
  fAlarmCount: number;
  missingVillageCount: number;
  utmZone47Count: number;
  utmZone48Count: number;
  utmOtherCount: number;
  strippedPiiColumns: string[];
}

export function computeDataQualityAudit(
  records: HotspotRecord[],
  duplicateCount: number,
  strippedPiiColumns: string[],
  excludedNonAgriCount = 0
): DataQualityAuditSummary {
  let lowConfidenceCount = 0;
  let fAlarmCount = 0;
  let missingVillageCount = 0;
  let utmZone47Count = 0;
  let utmZone48Count = 0;
  let utmOtherCount = 0;

  for (const r of records) {
    if (isLowConfidenceValue(r.confidence)) lowConfidenceCount++;
    if (r.fAlarm === 1) fAlarmCount++;
    if (!r.nearVillage.trim()) missingVillageCount++;

    const z = r.utmZone.trim();
    if (z === '47' || z === '47N') utmZone47Count++;
    else if (z === '48' || z === '48N') utmZone48Count++;
    else utmOtherCount++;
  }

  return {
    duplicateCount,
    excludedNonAgriCount,
    lowConfidenceCount,
    fAlarmCount,
    missingVillageCount,
    utmZone47Count,
    utmZone48Count,
    utmOtherCount,
    strippedPiiColumns,
  };
}
