import {
  getLandUseDisplayLabel,
  getSskByProvince,
  isAllowedAgriLandUseCode,
  normalizeProvinceName,
  SSK_OFFICES,
} from '../constants/sskMap';
import type { HotspotRecord } from '../types/hotspot';
import { THAI_MONTH_NAMES_SHORT } from './dateThai';

export type CustomRangeAPreset =
  | 'latest_day'
  | 'last_7_days'
  | 'latest_month'
  | 'latest_year';
export type CustomRangeBPreset = 'yoy' | 'prev_contiguous';

export interface CustomDateRangeConfig {
  startA: string; // BE YYYY-MM-DD
  endA: string; // BE YYYY-MM-DD
  startB: string; // BE YYYY-MM-DD
  endB: string; // BE YYYY-MM-DD
  compareEnabled: boolean;
}

export interface PeriodOption {
  key: string;
  label: string;
  startBE: string;
  endBE: string;
  prevStartBE: string;
  prevEndBE: string;
  prevLabel: string;
  count: number;
  compareEnabled: boolean;
  daysA: number;
  daysB: number;
  compactLabelA: string;
  compactLabelB: string;
}

export interface Top10ProvinceItem {
  rank: number;
  province: string;
  sskId: number;
  sskShortName: string;
  sskName: string;
  count: number;
  prevCount: number;
  hasPrevBaselineData: boolean;
  diff: number;
  changePct: number | null; // positive = increased, negative = decreased
  sharePct: number; // % of total hotspots in scope during Range A
  mainLandUseCode: string;
  mainLandUseLabel: string;
  avgFrp: number;
  maxFrp: number;
  topAmphoe: string;
  topAmphoeCount: number;
}

export interface Top10Snapshot {
  period: PeriodOption | null;
  totalInPeriod: number;
  totalInPrevPeriod: number;
  hasPrevPeriodData: boolean;
  compareEnabled: boolean;
  daysA: number;
  daysB: number;
  avgPerDayA: number;
  avgPerDayB: number;
  hasUnequalDays: boolean;
  top10: Top10ProvinceItem[];
  allProvinceRows: Top10ProvinceItem[];
  top10Sum: number;
  top10SharePct: number;
  executiveHighlight: string;
}

export interface TrendBucket {
  key: string;
  label: string;
  count: number | null;
  countB?: number | null;
  dateLabelA?: string | null;
  dateLabelB?: string | null;
}

export interface ProvinceDrilldown {
  province: string;
  sskShortName: string;
  sskName: string;
  rank: number | null;
  totalProvincesInScope: number;
  count: number;
  prevCount: number;
  hasPrevPeriodData: boolean;
  compareEnabled: boolean;
  isAlignedComparison: boolean;
  daysA: number;
  daysB: number;
  avgPerDayA: number;
  avgPerDayB: number;
  diff: number;
  changePct: number | null;
  sharePct: number;
  avgFrp: number;
  maxFrp: number;
  mainLandUseLabel: string;
  trendTitle: string;
  trendSeries: TrendBucket[];
  topAmphoes: { amphoe: string; count: number; sharePct: number }[];
  landUseBreakdown: {
    code: string;
    label: string;
    count: number;
    sharePct: number;
  }[];
}

export interface MultiProvinceComparison {
  provinces: string[];
  trendTitle: string;
  isAlignedComparison: boolean;
  compareEnabled: boolean;
  labelA: string;
  labelB: string;
  daysA: number;
  daysB: number;
  trendPoints: Record<string, string | number | null>[];
  rows: Top10ProvinceItem[];
}

export const COMPARISON_PALETTE = [
  '#124E2A', // Deep DOAE Forest Green
  '#EA580C', // High-Contrast Burnt Orange
  '#0284C7', // Crisp Cerulean Blue
  '#B07C3C', // DOAE Institutional Gold
  '#7C3AED', // Distinct Executive Violet
];

export const ALL_PROVINCES_THAI: string[] = SSK_OFFICES.flatMap((o) =>
  o.provinces.map((p) => p)
).sort((a, b) => a.localeCompare(b, 'th'));

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function daysInMonthBe(yearBE: number, monthNum: number): number {
  const yearCE = yearBE - 543;
  return new Date(Date.UTC(yearCE, monthNum, 0)).getUTCDate();
}

/** Converts BE YYYY-MM-DD to UTC Date (Gregorian CE). */
export function dateBeToUtcDate(dateBE: string): Date | null {
  const m = dateBE.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const yearCE = Number(m[1]) - 543;
  const month = Number(m[2]) - 1;
  const day = Number(m[3]);
  const d = new Date(Date.UTC(yearCE, month, day));
  if (Number.isNaN(d.getTime())) return null;
  return d;
}

/** Converts UTC Date (Gregorian CE) to BE YYYY-MM-DD. */
export function utcDateToDateBe(d: Date): string {
  const yearBE = d.getUTCFullYear() + 543;
  const month = pad2(d.getUTCMonth() + 1);
  const day = pad2(d.getUTCDate());
  return `${yearBE}-${month}-${day}`;
}

export function addDaysBe(dateBE: string, deltaDays: number): string {
  const d = dateBeToUtcDate(dateBE);
  if (!d) return dateBE;
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return utcDateToDateBe(d);
}

/** Converts BE YYYY-MM-DD to Gregorian CE YYYY-MM-DD (for native <input type="date">). */
export function dateBeToCe(dateBE: string): string {
  const m = dateBE.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return '';
  const yearCE = Number(m[1]) - 543;
  if (yearCE < 1900 || yearCE > 2200) return '';
  return `${String(yearCE).padStart(4, '0')}-${m[2]}-${m[3]}`;
}

/** Converts Gregorian CE YYYY-MM-DD to BE YYYY-MM-DD. */
export function dateCeToBe(dateCE: string): string {
  const m = dateCE.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return '';
  const yearBE = Number(m[1]) + 543;
  return `${yearBE}-${m[2]}-${m[3]}`;
}

/** Ensures startBE <= endBE, swapping automatically if reversed. */
export function normalizeDateRangeBe(
  startBE: string,
  endBE: string
): { startBE: string; endBE: string; wasSwapped: boolean } {
  if (startBE && endBE && endBE < startBE) {
    return { startBE: endBE, endBE: startBE, wasSwapped: true };
  }
  return { startBE, endBE, wasSwapped: false };
}

/** Counts inclusive calendar days between two BE YYYY-MM-DD dates (min 0). */
export function countInclusiveDaysBe(startBE: string, endBE: string): number {
  const s = dateBeToUtcDate(startBE);
  const e = dateBeToUtcDate(endBE);
  if (!s || !e) return 0;
  const diffMs = e.getTime() - s.getTime();
  if (diffMs < 0) return 0;
  return Math.floor(diffMs / 86_400_000) + 1;
}

/**
 * Shifts a BE YYYY-MM-DD date by deltaYears, clamping leap day (29 Feb -> 28 Feb) safely.
 */
export function shiftDateBeYears(dateBE: string, deltaYears: number): string {
  const m = dateBE.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return dateBE;
  const targetYearBE = Number(m[1]) + deltaYears;
  const monthNum = Number(m[2]);
  const dayNum = Number(m[3]);
  const maxDay = daysInMonthBe(targetYearBE, monthNum);
  const clampedDay = Math.min(dayNum, maxDay);
  return `${targetYearBE}-${pad2(monthNum)}-${pad2(clampedDay)}`;
}

/**
 * Formats a concise Thai BE date range (e.g. "1–15 ต.ค. 69", "25 ก.พ. – 11 มี.ค. 69", "25 ธ.ค. 68 – 8 ม.ค. 69").
 */
export function formatCompactThaiRangeBe(startBE: string, endBE: string): string {
  const s = startBE.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const e = endBE.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!s || !e) return `${startBE || '-'} – ${endBE || '-'}`;

  const sYearShort = s[1].slice(-2);
  const sMonth = THAI_MONTH_NAMES_SHORT[Number(s[2]) - 1] ?? s[2];
  const sDay = Number(s[3]);

  const eYearShort = e[1].slice(-2);
  const eMonth = THAI_MONTH_NAMES_SHORT[Number(e[2]) - 1] ?? e[2];
  const eDay = Number(e[3]);

  if (startBE === endBE) {
    return `${sDay} ${sMonth} ${sYearShort}`;
  }
  if (s[1] === e[1] && s[2] === e[2]) {
    return `${sDay}–${eDay} ${sMonth} ${sYearShort}`;
  }
  if (s[1] === e[1]) {
    return `${sDay} ${sMonth} – ${eDay} ${eMonth} ${sYearShort}`;
  }
  return `${sDay} ${sMonth} ${sYearShort} – ${eDay} ${eMonth} ${eYearShort}`;
}

/** Formats a compact single BE date with 2-digit year (e.g. "15 ต.ค. 69"). */
export function formatCompactThaiDateBe(dateBE: string): string {
  const m = dateBE.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return dateBE || '-';
  const yearShort = m[1].slice(-2);
  const monthShort = THAI_MONTH_NAMES_SHORT[Number(m[2]) - 1] ?? m[2];
  return `${Number(m[3])} ${monthShort} ${yearShort}`;
}

/** Finds the latest BE YYYY-MM-DD date present in the dataset (falling back to today in BE). */
export function getLatestDatasetDateBe(records: HotspotRecord[]): string {
  let maxDateBE = '';
  for (const r of records) {
    if (r.dateBE && r.dateBE > maxDateBE) {
      maxDateBE = r.dateBE;
    }
  }
  if (maxDateBE) return maxDateBE;
  const now = new Date();
  return utcDateToDateBe(
    new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()))
  );
}

/**
 * Computes quick shortcut ranges for Primary Range (A) based on the latest available date in the dataset:
 * - 'latest_day': latest day with data (1 day)
 * - 'last_7_days': 7 inclusive days ending on latest day with data
 * - 'latest_month': 1st through last day of the latest month with data
 * - 'latest_year': Jan 1 through Dec 31 of the latest BE year with data
 */
export function computeQuickRangeA(
  records: HotspotRecord[],
  preset: CustomRangeAPreset
): { startA: string; endA: string } {
  const latestBE = getLatestDatasetDateBe(records);
  const m = latestBE.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const yearBE = m ? Number(m[1]) : 2569;
  const monthNum = m ? Number(m[2]) : 1;

  if (preset === 'latest_day') {
    return { startA: latestBE, endA: latestBE };
  }
  if (preset === 'last_7_days') {
    return { startA: addDaysBe(latestBE, -6), endA: latestBE };
  }
  if (preset === 'latest_month') {
    const lastDay = daysInMonthBe(yearBE, monthNum);
    return {
      startA: `${yearBE}-${pad2(monthNum)}-01`,
      endA: `${yearBE}-${pad2(monthNum)}-${pad2(lastDay)}`,
    };
  }
  // 'latest_year'
  return {
    startA: `${yearBE}-01-01`,
    endA: `${yearBE}-12-31`,
  };
}

/**
 * Computes Range B automatically from Range A using quick presets:
 * - 'yoy': same day & month one year earlier (leap-safe: 29 Feb -> 28 Feb)
 * - 'prev_contiguous': immediately preceding range with identical inclusive day count
 */
export function computeCustomPresetRangeB(
  startA: string,
  endA: string,
  preset: CustomRangeBPreset
): { startB: string; endB: string } {
  const normA = normalizeDateRangeBe(startA, endA);
  if (preset === 'yoy') {
    return {
      startB: shiftDateBeYears(normA.startBE, -1),
      endB: shiftDateBeYears(normA.endBE, -1),
    };
  }
  const daysA = Math.max(1, countInclusiveDaysBe(normA.startBE, normA.endBE));
  const endB = addDaysBe(normA.startBE, -1);
  const startB = addDaysBe(normA.startBE, -daysA);
  return { startB, endB };
}

/**
 * Computes default Range A (latest 15 days in dataset) and Range B (preceding 15 days).
 */
export function getDefaultCustomDateRanges(
  records: HotspotRecord[]
): CustomDateRangeConfig {
  const endA = getLatestDatasetDateBe(records);
  const startA = addDaysBe(endA, -14); // 15 days inclusive
  const { startB, endB } = computeCustomPresetRangeB(
    startA,
    endA,
    'prev_contiguous'
  );
  return {
    startA,
    endA,
    startB,
    endB,
    compareEnabled: true,
  };
}

/**
 * Builds a PeriodOption for the custom date range A vs B configuration.
 */
export function buildCustomPeriodOption(
  records: HotspotRecord[],
  config: CustomDateRangeConfig
): PeriodOption {
  const normA = normalizeDateRangeBe(config.startA, config.endA);
  const normB = normalizeDateRangeBe(config.startB, config.endB);
  const daysA = countInclusiveDaysBe(normA.startBE, normA.endBE);
  const daysB = config.compareEnabled
    ? countInclusiveDaysBe(normB.startBE, normB.endBE)
    : 0;
  const compactLabelA = formatCompactThaiRangeBe(normA.startBE, normA.endBE);
  const compactLabelB = config.compareEnabled
    ? formatCompactThaiRangeBe(normB.startBE, normB.endBE)
    : '';

  let countA = 0;
  for (const r of records) {
    if (r.dateBE && r.dateBE >= normA.startBE && r.dateBE <= normA.endBE) {
      countA += 1;
    }
  }

  return {
    key: config.compareEnabled
      ? `CUSTOM_${normA.startBE}_${normA.endBE}_VS_${normB.startBE}_${normB.endBE}`
      : `CUSTOM_${normA.startBE}_${normA.endBE}`,
    label: compactLabelA,
    startBE: normA.startBE,
    endBE: normA.endBE,
    prevStartBE: config.compareEnabled ? normB.startBE : '',
    prevEndBE: config.compareEnabled ? normB.endBE : '',
    prevLabel: config.compareEnabled ? compactLabelB : 'ไม่เปรียบเทียบ',
    count: countA,
    compareEnabled: config.compareEnabled,
    daysA,
    daysB,
    compactLabelA,
    compactLabelB,
  };
}

function calcChangePct(current: number, prev: number): number | null {
  if (prev === 0) {
    return current === 0 ? 0 : null;
  }
  return Math.round(((current - prev) / prev) * 10000) / 100;
}

/**
 * Computes Top 10 ranking & full province summary for Range A compared with Range B.
 */
export function computeTop10Snapshot(
  records: HotspotRecord[],
  period: PeriodOption | null,
  scopeLabel: string
): Top10Snapshot {
  if (!period) {
    return {
      period: null,
      totalInPeriod: 0,
      totalInPrevPeriod: 0,
      hasPrevPeriodData: false,
      compareEnabled: true,
      daysA: 0,
      daysB: 0,
      avgPerDayA: 0,
      avgPerDayB: 0,
      hasUnequalDays: false,
      top10: [],
      allProvinceRows: [],
      top10Sum: 0,
      top10SharePct: 0,
      executiveHighlight:
        'ไม่พบข้อมูลจุดความร้อนในช่วงเวลาและเงื่อนไขตัวกรองที่เลือก',
    };
  }

  const compareEnabled = period.compareEnabled;
  const daysA = period.daysA;
  const daysB = compareEnabled ? period.daysB : 0;

  interface ProvAgg {
    count: number;
    prevCount: number;
    frpSum: number;
    maxFrp: number;
    landUseCounts: Map<string, number>;
    amphoeCounts: Map<string, number>;
  }

  const map = new Map<string, ProvAgg>();
  let totalInPeriod = 0;
  let totalInPrevPeriod = 0;

  const ensureProv = (prov: string): ProvAgg => {
    let agg = map.get(prov);
    if (!agg) {
      agg = {
        count: 0,
        prevCount: 0,
        frpSum: 0,
        maxFrp: 0,
        landUseCounts: new Map(),
        amphoeCounts: new Map(),
      };
      map.set(prov, agg);
    }
    return agg;
  };

  for (const r of records) {
    if (!r.dateBE) continue;
    const prov = normalizeProvinceName(r.province);
    if (!prov) continue;

    // Evaluate A and B independently so overlapping ranges count accurately in both
    if (r.dateBE >= period.startBE && r.dateBE <= period.endBE) {
      totalInPeriod += 1;
      const agg = ensureProv(prov);
      agg.count += 1;
      agg.frpSum += r.frp;
      if (r.frp > agg.maxFrp) agg.maxFrp = r.frp;
      const luCode = (r.landUseCode || '').trim().toUpperCase();
      if (isAllowedAgriLandUseCode(luCode)) {
        agg.landUseCounts.set(luCode, (agg.landUseCounts.get(luCode) ?? 0) + 1);
      }
      const amp = (r.amphoe || 'ไม่ระบุ').trim();
      agg.amphoeCounts.set(amp, (agg.amphoeCounts.get(amp) ?? 0) + 1);
    }

    if (
      compareEnabled &&
      period.prevStartBE &&
      period.prevEndBE &&
      r.dateBE >= period.prevStartBE &&
      r.dateBE <= period.prevEndBE
    ) {
      totalInPrevPeriod += 1;
      const agg = ensureProv(prov);
      agg.prevCount += 1;
    }
  }

  const hasPrevPeriodData = compareEnabled && totalInPrevPeriod > 0;
  const avgPerDayA = daysA > 0 ? totalInPeriod / daysA : 0;
  const avgPerDayB = compareEnabled && daysB > 0 ? totalInPrevPeriod / daysB : 0;
  const hasUnequalDays = Boolean(
    compareEnabled && daysA > 0 && daysB > 0 && daysA !== daysB
  );

  const rows: Omit<Top10ProvinceItem, 'rank'>[] = [];
  for (const [province, agg] of map.entries()) {
    if (agg.count === 0 && agg.prevCount === 0) continue;
    const ssk = getSskByProvince(province);
    let mainLandUseCode = '';
    let maxLuCount = -1;
    for (const [code, cnt] of agg.landUseCounts.entries()) {
      if (cnt > maxLuCount) {
        maxLuCount = cnt;
        mainLandUseCode = code;
      }
    }

    let topAmphoe = '-';
    let topAmphoeCount = 0;
    for (const [amp, cnt] of agg.amphoeCounts.entries()) {
      if (cnt > topAmphoeCount) {
        topAmphoeCount = cnt;
        topAmphoe = amp;
      }
    }

    rows.push({
      province,
      sskId: ssk.id,
      sskShortName: ssk.shortName,
      sskName: ssk.name,
      count: agg.count,
      prevCount: compareEnabled ? agg.prevCount : 0,
      hasPrevBaselineData: hasPrevPeriodData,
      diff: compareEnabled ? agg.count - agg.prevCount : 0,
      changePct: hasPrevPeriodData ? calcChangePct(agg.count, agg.prevCount) : null,
      sharePct: totalInPeriod > 0 ? (agg.count / totalInPeriod) * 100 : 0,
      mainLandUseCode,
      mainLandUseLabel: mainLandUseCode
        ? getLandUseDisplayLabel(mainLandUseCode)
        : '-',
      avgFrp: agg.count > 0 ? agg.frpSum / agg.count : 0,
      maxFrp: agg.maxFrp,
      topAmphoe,
      topAmphoeCount,
    });
  }

  rows.sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    if (b.prevCount !== a.prevCount) return b.prevCount - a.prevCount;
    return a.province.localeCompare(b.province, 'th');
  });

  const rankedRows: Top10ProvinceItem[] = rows.map((row, idx) => ({
    ...row,
    rank: idx + 1,
  }));

  const top10 = rankedRows.filter((r) => r.count > 0).slice(0, 10);
  const top10Sum = top10.reduce((sum, r) => sum + r.count, 0);
  const top10SharePct = totalInPeriod > 0 ? (top10Sum / totalInPeriod) * 100 : 0;

  const labelA = period.compactLabelA || period.label;
  const labelB = period.compactLabelB || period.prevLabel;
  let executiveHighlight: string;

  if (compareEnabled) {
    const totalDiff = totalInPeriod - totalInPrevPeriod;
    const totalPct = hasPrevPeriodData
      ? calcChangePct(totalInPeriod, totalInPrevPeriod)
      : null;
    let diffSummary: string;
    if (!hasPrevPeriodData && totalInPeriod === 0) {
      diffSummary = 'ไม่มีจุดความร้อนทั้งสองช่วง';
    } else if (!hasPrevPeriodData) {
      diffSummary = `เพิ่มขึ้น ${totalInPeriod.toLocaleString('th-TH')} จุด (ช่วง B ไม่มีข้อมูล)`;
    } else if (totalDiff === 0) {
      diffSummary = 'เท่าเดิม 0 จุด (0.0%)';
    } else {
      const dir = totalDiff > 0 ? 'เพิ่มขึ้น' : 'ลดลง';
      const pctStr =
        totalPct === null
          ? ''
          : ` (${totalPct > 0 ? '+' : ''}${totalPct.toFixed(1)}%)`;
      diffSummary = `${dir} ${Math.abs(totalDiff).toLocaleString('th-TH')} จุด${pctStr}`;
    }
    const topPart =
      top10.length > 0
        ? ` · Top ${top10.length} รวม ${top10Sum.toLocaleString('th-TH')} จุด (${top10SharePct.toFixed(1)}%)`
        : '';
    executiveHighlight = `ช่วงหลัก ${labelA} รวม ${totalInPeriod.toLocaleString('th-TH')} จุด เทียบกับ ${labelB} (${totalInPrevPeriod.toLocaleString('th-TH')} จุด) : ${diffSummary}${topPart}`;
  } else if (top10.length === 0) {
    executiveHighlight = `ช่วงหลัก ${labelA} ไม่พบจุดความร้อน (${scopeLabel})`;
  } else {
    const leader = top10[0];
    executiveHighlight = `ช่วงหลัก ${labelA} รวม ${totalInPeriod.toLocaleString('th-TH')} จุด (เฉลี่ย ${avgPerDayA.toFixed(1)} จุด/วัน) · Top ${top10.length} รวม ${top10Sum.toLocaleString('th-TH')} จุด (${top10SharePct.toFixed(1)}%) — สูงสุดคือ จ.${leader.province} (${leader.count.toLocaleString('th-TH')} จุด)`;
  }

  return {
    period,
    totalInPeriod,
    totalInPrevPeriod,
    hasPrevPeriodData,
    compareEnabled,
    daysA,
    daysB,
    avgPerDayA,
    avgPerDayB,
    hasUnequalDays,
    top10,
    allProvinceRows: rankedRows,
    top10Sum,
    top10SharePct,
    executiveHighlight,
  };
}

interface AxisSlot {
  key: string;
  label: string;
  dateA: string | null;
  dateB: string | null;
  dateLabelA: string | null;
  dateLabelB: string | null;
}

function buildCustomTrendAxis(period: PeriodOption): {
  title: string;
  isAlignedComparison: boolean;
  slots: AxisSlot[];
} {
  const compareEnabled = period.compareEnabled;
  const daysA = Math.min(366, Math.max(1, period.daysA));
  const daysB = compareEnabled ? Math.min(366, Math.max(0, period.daysB)) : 0;

  if (compareEnabled && period.prevStartBE && period.prevEndBE) {
    const maxDays = Math.max(daysA, daysB);
    const compactPrefix = maxDays > 18 ? 'D' : 'วันที่ ';
    const slots: AxisSlot[] = [];
    for (let i = 0; i < maxDays; i++) {
      const dA = i < daysA ? addDaysBe(period.startBE, i) : null;
      const dB = i < daysB ? addDaysBe(period.prevStartBE, i) : null;
      slots.push({
        key: `DAY_${i + 1}`,
        label: `${compactPrefix}${i + 1}`,
        dateA: dA,
        dateB: dB,
        dateLabelA: dA ? formatCompactThaiDateBe(dA) : null,
        dateLabelB: dB ? formatCompactThaiDateBe(dB) : null,
      });
    }
    return {
      title: `แนวโน้มรายวันเทียบลำดับวัน (ช่วง A: ${period.compactLabelA} vs ช่วง B: ${period.compactLabelB})`,
      isAlignedComparison: true,
      slots,
    };
  }

  const slots: AxisSlot[] = [];
  for (let i = 0; i < daysA; i++) {
    const dA = addDaysBe(period.startBE, i);
    const parts = dA.split('-');
    const dayNum = Number(parts[2]);
    const monthShort = THAI_MONTH_NAMES_SHORT[Number(parts[1]) - 1] ?? parts[1];
    slots.push({
      key: dA,
      label: `${dayNum} ${monthShort}`,
      dateA: dA,
      dateB: null,
      dateLabelA: formatCompactThaiDateBe(dA),
      dateLabelB: null,
    });
  }
  return {
    title: `แนวโน้มรายวันในช่วงหลัก (${period.compactLabelA})`,
    isAlignedComparison: false,
    slots,
  };
}

/**
 * Computes deep executive drill-down metrics for a single province.
 */
export function computeProvinceDrilldown(
  records: HotspotRecord[],
  province: string,
  snapshot: Top10Snapshot
): ProvinceDrilldown | null {
  const normalized = normalizeProvinceName(province);
  if (!normalized || !snapshot.period) return null;
  const period = snapshot.period;
  const ssk = getSskByProvince(normalized);

  const existingRow = snapshot.allProvinceRows.find(
    (r) => r.province === normalized
  );

  const provRecordsInPeriod: HotspotRecord[] = [];
  const dailyCounts = new Map<string, number>();

  for (const r of records) {
    if (normalizeProvinceName(r.province) !== normalized) continue;
    if (r.dateBE) {
      dailyCounts.set(r.dateBE, (dailyCounts.get(r.dateBE) ?? 0) + 1);
    }
    if (r.dateBE >= period.startBE && r.dateBE <= period.endBE) {
      provRecordsInPeriod.push(r);
    }
  }

  const axis = buildCustomTrendAxis(period);
  const trendSeries: TrendBucket[] = axis.slots.map((slot) => {
    const countA = slot.dateA ? (dailyCounts.get(slot.dateA) ?? 0) : null;
    if (axis.isAlignedComparison) {
      const countB = slot.dateB ? (dailyCounts.get(slot.dateB) ?? 0) : null;
      return {
        key: slot.key,
        label: slot.label,
        count: countA,
        countB,
        dateLabelA: slot.dateLabelA,
        dateLabelB: slot.dateLabelB,
      };
    }
    return {
      key: slot.key,
      label: slot.label,
      count: countA ?? 0,
      dateLabelA: slot.dateLabelA,
    };
  });

  const amphoeMap = new Map<string, number>();
  const luMap = new Map<string, number>();
  let frpSum = 0;
  let maxFrp = 0;

  for (const r of provRecordsInPeriod) {
    const amp = (r.amphoe || 'ไม่ระบุ').trim();
    amphoeMap.set(amp, (amphoeMap.get(amp) ?? 0) + 1);
    const code = (r.landUseCode || '').trim().toUpperCase();
    if (isAllowedAgriLandUseCode(code)) {
      luMap.set(code, (luMap.get(code) ?? 0) + 1);
    }
    frpSum += r.frp;
    if (r.frp > maxFrp) maxFrp = r.frp;
  }

  const count = provRecordsInPeriod.length;
  const topAmphoes = Array.from(amphoeMap.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'th'))
    .slice(0, 5)
    .map(([amphoe, cnt]) => ({
      amphoe,
      count: cnt,
      sharePct: count > 0 ? (cnt / count) * 100 : 0,
    }));

  const landUseBreakdown = Array.from(luMap.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([code, cnt]) => ({
      code,
      label: getLandUseDisplayLabel(code),
      count: cnt,
      sharePct: count > 0 ? (cnt / count) * 100 : 0,
    }));

  const prevCount = snapshot.compareEnabled ? (existingRow?.prevCount ?? 0) : 0;

  return {
    province: normalized,
    sskShortName: ssk.shortName,
    sskName: ssk.name,
    rank: existingRow && existingRow.count > 0 ? existingRow.rank : null,
    totalProvincesInScope: 77,
    count,
    prevCount,
    hasPrevPeriodData: snapshot.hasPrevPeriodData,
    compareEnabled: snapshot.compareEnabled,
    isAlignedComparison: axis.isAlignedComparison,
    daysA: snapshot.daysA,
    daysB: snapshot.daysB,
    avgPerDayA: snapshot.daysA > 0 ? count / snapshot.daysA : 0,
    avgPerDayB:
      snapshot.compareEnabled && snapshot.daysB > 0
        ? prevCount / snapshot.daysB
        : 0,
    diff: snapshot.compareEnabled ? count - prevCount : 0,
    changePct: snapshot.hasPrevPeriodData ? calcChangePct(count, prevCount) : null,
    sharePct:
      snapshot.totalInPeriod > 0 ? (count / snapshot.totalInPeriod) * 100 : 0,
    avgFrp: count > 0 ? frpSum / count : 0,
    maxFrp,
    mainLandUseLabel: landUseBreakdown[0]?.label ?? '-',
    trendTitle: axis.title,
    trendSeries,
    topAmphoes,
    landUseBreakdown,
  };
}

/**
 * Computes multi-province (2–5) trend series and side-by-side executive table.
 */
export function computeMultiProvinceComparison(
  records: HotspotRecord[],
  provinces: string[],
  snapshot: Top10Snapshot
): MultiProvinceComparison {
  const uniqueProvs = Array.from(
    new Set(provinces.map(normalizeProvinceName).filter(Boolean))
  ).slice(0, 5);

  if (!snapshot.period || uniqueProvs.length === 0) {
    return {
      provinces: uniqueProvs,
      trendTitle: 'แนวโน้มเปรียบเทียบรายจังหวัด',
      isAlignedComparison: false,
      compareEnabled: snapshot.compareEnabled,
      labelA: snapshot.period?.compactLabelA || '-',
      labelB: snapshot.period?.compactLabelB || '-',
      daysA: snapshot.daysA,
      daysB: snapshot.daysB,
      trendPoints: [],
      rows: [],
    };
  }

  const axis = buildCustomTrendAxis(snapshot.period);
  const dailyByProv = new Map<string, Map<string, number>>();
  for (const p of uniqueProvs) {
    dailyByProv.set(p, new Map());
  }
  for (const r of records) {
    const p = normalizeProvinceName(r.province);
    const dMap = dailyByProv.get(p);
    if (dMap && r.dateBE) {
      dMap.set(r.dateBE, (dMap.get(r.dateBE) ?? 0) + 1);
    }
  }

  const trendPoints: Record<string, string | number | null>[] = axis.slots.map(
    (slot) => {
      const entry: Record<string, string | number | null> = {
        label: slot.label,
        key: slot.key,
        dateLabelA: slot.dateLabelA,
        dateLabelB: slot.dateLabelB,
      };
      for (const p of uniqueProvs) {
        const dMap = dailyByProv.get(p)!;
        if (axis.isAlignedComparison) {
          entry[p] = slot.dateA ? (dMap.get(slot.dateA) ?? 0) : null;
          entry[`${p}__B`] = slot.dateB ? (dMap.get(slot.dateB) ?? 0) : null;
        } else {
          entry[p] = slot.dateA ? (dMap.get(slot.dateA) ?? 0) : 0;
        }
      }
      return entry;
    }
  );

  const rows: Top10ProvinceItem[] = uniqueProvs.map((p) => {
    const found = snapshot.allProvinceRows.find((r) => r.province === p);
    if (found) return found;
    const ssk = getSskByProvince(p);
    return {
      rank: 0,
      province: p,
      sskId: ssk.id,
      sskShortName: ssk.shortName,
      sskName: ssk.name,
      count: 0,
      prevCount: 0,
      hasPrevBaselineData: snapshot.hasPrevPeriodData,
      diff: 0,
      changePct: snapshot.hasPrevPeriodData ? 0 : null,
      sharePct: 0,
      mainLandUseCode: '',
      mainLandUseLabel: '-',
      avgFrp: 0,
      maxFrp: 0,
      topAmphoe: '-',
      topAmphoeCount: 0,
    };
  });

  return {
    provinces: uniqueProvs,
    trendTitle: axis.title,
    isAlignedComparison: axis.isAlignedComparison,
    compareEnabled: snapshot.compareEnabled,
    labelA: snapshot.period.compactLabelA,
    labelB: snapshot.period.compactLabelB,
    daysA: snapshot.daysA,
    daysB: snapshot.daysB,
    trendPoints,
    rows,
  };
}

export function formatCustomDiffText(
  diff: number,
  changePct: number | null,
  hasPrevBaselineData: boolean
): string {
  const signedDiff = `${diff > 0 ? '+' : ''}${diff.toLocaleString('th-TH')}`;
  if (!hasPrevBaselineData) {
    return diff === 0 ? '0 (-)' : `${signedDiff} (ช่วง B: 0)`;
  }
  if (diff === 0) return '0 (0.0%)';
  if (changePct === null) {
    return `${signedDiff} (▲ ช่วง B: 0)`;
  }
  const arrow = diff > 0 ? '▲' : '▼';
  const sign = changePct > 0 ? '+' : '';
  return `${signedDiff} (${arrow} ${sign}${changePct.toFixed(1)}%)`;
}

function escapeCsvCell(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildComparisonCsvPayload(
  comparison: MultiProvinceComparison,
  period: PeriodOption | null
): { filename: string; content: string; headers: string[] } {
  const compareOn = period?.compareEnabled !== false;
  const labelA = period?.compactLabelA || period?.label || '-';
  const labelB = compareOn
    ? period?.compactLabelB || period?.prevLabel || '-'
    : 'ไม่เปรียบเทียบ';
  const daysA = comparison.daysA || period?.daysA || 0;
  const daysB = comparison.daysB || period?.daysB || 0;

  const headers = compareOn
    ? [
        'จังหวัด',
        'เขต สสก.',
        `ช่วงหลัก A (${labelA} · ${daysA} วัน)`,
        'เฉลี่ย/วัน ช่วง A',
        `ช่วงเปรียบเทียบ B (${labelB} · ${daysB} วัน)`,
        'เฉลี่ย/วัน ช่วง B',
        'ผลต่าง (จุด)',
        'เปลี่ยนแปลง (%)',
        'สัดส่วนต่อพื้นที่รวม (%)',
        'ค่า FRP เฉลี่ย (MW)',
        'ค่า FRP สูงสุด (MW)',
        'อำเภอที่พบสูงสุด',
        'จุดในอำเภอสูงสุด',
        'การใช้ที่ดินหลัก',
      ]
    : [
        'จังหวัด',
        'เขต สสก.',
        `ช่วงหลัก A (${labelA} · ${daysA} วัน)`,
        'เฉลี่ย/วัน ช่วง A',
        'สัดส่วนต่อพื้นที่รวม (%)',
        'ค่า FRP เฉลี่ย (MW)',
        'ค่า FRP สูงสุด (MW)',
        'อำเภอที่พบสูงสุด',
        'จุดในอำเภอสูงสุด',
        'การใช้ที่ดินหลัก',
      ];

  const lines = comparison.rows.map((row) => {
    const avgA = daysA > 0 ? (row.count / daysA).toFixed(2) : '0.00';
    const avgB = daysB > 0 ? (row.prevCount / daysB).toFixed(2) : '0.00';
    const cells = compareOn
      ? [
          row.province,
          row.sskShortName,
          row.count,
          avgA,
          row.prevCount,
          avgB,
          row.diff,
          row.hasPrevBaselineData
            ? row.changePct === null
              ? 'ช่วง B เป็น 0'
              : `${row.changePct > 0 ? '+' : ''}${row.changePct.toFixed(2)}%`
            : '-',
          `${row.sharePct.toFixed(2)}%`,
          row.avgFrp.toFixed(2),
          row.maxFrp.toFixed(2),
          row.topAmphoe,
          row.topAmphoeCount,
          row.mainLandUseLabel,
        ]
      : [
          row.province,
          row.sskShortName,
          row.count,
          avgA,
          `${row.sharePct.toFixed(2)}%`,
          row.avgFrp.toFixed(2),
          row.maxFrp.toFixed(2),
          row.topAmphoe,
          row.topAmphoeCount,
          row.mainLandUseLabel,
        ];
    return cells.map(escapeCsvCell).join(',');
  });

  const content = `\uFEFF${[headers.map(escapeCsvCell).join(','), ...lines].join('\r\n')}`;

  let filename: string;
  if (period) {
    const tagA = `${period.startBE}_${period.endBE}`;
    filename =
      compareOn && period.prevStartBE && period.prevEndBE
        ? `DOAE_เปรียบเทียบจังหวัด_${tagA}_vs_${period.prevStartBE}_${period.prevEndBE}.csv`
        : `DOAE_เปรียบเทียบจังหวัด_${tagA}.csv`;
  } else {
    const now = new Date();
    const y = now.getFullYear() + 543;
    const m = pad2(now.getMonth() + 1);
    const d = pad2(now.getDate());
    filename = `DOAE_เปรียบเทียบจังหวัด_${y}${m}${d}.csv`;
  }

  return { filename, content, headers };
}

export function exportComparisonCsv(
  comparison: MultiProvinceComparison,
  period: PeriodOption | null
): void {
  if (comparison.rows.length === 0) return;

  const { filename, content } = buildComparisonCsvPayload(comparison, period);
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Generates a crisp 16:9 Executive Slide PNG (1600x900) summarizing Top 10 & Selected Comparison Provinces.
 */
export function downloadExecutiveComparisonSlidePng(
  snapshot: Top10Snapshot,
  comparison: MultiProvinceComparison,
  scopeLabel: string
): void {
  const width = 1600;
  const height = 900;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = '#F5F7F6';
  ctx.fillRect(0, 0, width, height);

  const grad = ctx.createLinearGradient(0, 0, width, 128);
  grad.addColorStop(0, '#124E2A');
  grad.addColorStop(1, '#226A3B');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, 128);

  ctx.fillStyle = '#88C588';
  ctx.fillRect(0, 128, width, 5);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 32px "Prompt", "IBM Plex Sans Thai", sans-serif';
  ctx.fillText(
    'HOTSPOT REPORT | รายงานจัดอันดับ Top 10 และเปรียบเทียบรายจังหวัด',
    48,
    56
  );

  ctx.fillStyle = '#E8F5EC';
  ctx.font = '500 20px "IBM Plex Sans Thai", sans-serif';
  const periodLabel = snapshot.period
    ? snapshot.compareEnabled
      ? `ช่วง A: ${snapshot.period.compactLabelA} vs ช่วง B: ${snapshot.period.compactLabelB}`
      : `ช่วง A: ${snapshot.period.compactLabelA}`
    : '-';
  ctx.fillText(
    `กรมส่งเสริมการเกษตร (สสก. 1–6) · ช่วงเวลา: ${periodLabel} · ขอบเขต: ${scopeLabel}`,
    48,
    96
  );

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(48, 156, width - 96, 68);
  ctx.strokeStyle = '#CFE2D5';
  ctx.lineWidth = 2;
  ctx.strokeRect(48, 156, width - 96, 68);

  ctx.fillStyle = '#124E2A';
  ctx.font = '700 20px "IBM Plex Sans Thai", sans-serif';
  ctx.fillText(snapshot.executiveHighlight, 72, 198);

  const leftX = 48;
  const cardY = 248;
  const leftW = 720;
  const cardH = 576;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(leftX, cardY, leftW, cardH);
  ctx.strokeStyle = '#E2E8E4';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(leftX, cardY, leftW, cardH);

  ctx.fillStyle = '#183526';
  ctx.font = '700 22px "Prompt", "IBM Plex Sans Thai", sans-serif';
  ctx.fillText('10 จังหวัดที่มีจุด Hotspot สูงสุด (Top 10)', leftX + 28, cardY + 42);

  const maxCount = Math.max(1, snapshot.top10[0]?.count ?? 1);
  snapshot.top10.forEach((item, idx) => {
    const rowY = cardY + 72 + idx * 48;
    const barMaxW = 360;
    const barW = Math.max(8, (item.count / maxCount) * barMaxW);

    ctx.fillStyle = '#334155';
    ctx.font = '600 17px "IBM Plex Sans Thai", sans-serif';
    ctx.fillText(
      `${item.rank}. ${item.province} (${item.sskShortName})`,
      leftX + 28,
      rowY + 22
    );

    ctx.fillStyle =
      idx === 0
        ? '#EA580C'
        : idx === 1
          ? '#D97706'
          : idx === 2
            ? '#B07C3C'
            : '#347638';
    ctx.fillRect(leftX + 250, rowY + 4, barW, 26);

    ctx.fillStyle = '#183526';
    ctx.font = '700 17px "IBM Plex Mono", "IBM Plex Sans Thai", sans-serif';
    ctx.fillText(
      `${item.count.toLocaleString('th-TH')} (${item.sharePct.toFixed(1)}%)`,
      leftX + 260 + barW,
      rowY + 22
    );
  });

  const rightX = 796;
  const rightW = width - rightX - 48;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(rightX, cardY, rightW, cardH);
  ctx.strokeStyle = '#E2E8E4';
  ctx.strokeRect(rightX, cardY, rightW, cardH);

  ctx.fillStyle = '#183526';
  ctx.font = '700 22px "Prompt", "IBM Plex Sans Thai", sans-serif';
  ctx.fillText(
    `เปรียบเทียบรายจังหวัด (${comparison.rows.length} จังหวัด)`,
    rightX + 28,
    cardY + 42
  );

  const compRows =
    comparison.rows.length > 0 ? comparison.rows : snapshot.top10.slice(0, 5);
  compRows.forEach((row, idx) => {
    const boxY = cardY + 68 + idx * 96;
    ctx.fillStyle = '#F8FAF9';
    ctx.fillRect(rightX + 24, boxY, rightW - 48, 82);
    ctx.strokeStyle = '#E2E8E4';
    ctx.strokeRect(rightX + 24, boxY, rightW - 48, 82);

    ctx.fillStyle = COMPARISON_PALETTE[idx % COMPARISON_PALETTE.length];
    ctx.fillRect(rightX + 24, boxY, 8, 82);

    ctx.fillStyle = '#183526';
    ctx.font = '700 20px "Prompt", "IBM Plex Sans Thai", sans-serif';
    ctx.fillText(
      `จ.${row.province} (${row.sskShortName})`,
      rightX + 46,
      boxY + 30
    );

    ctx.fillStyle = '#124E2A';
    ctx.font = '700 22px "IBM Plex Mono", sans-serif';
    ctx.fillText(
      `${row.count.toLocaleString('th-TH')} จุด`,
      rightX + rightW - 210,
      boxY + 32
    );

    ctx.fillStyle = '#52606D';
    ctx.font = '500 15px "IBM Plex Sans Thai", sans-serif';
    const deltaStr = snapshot.compareEnabled
      ? formatCustomDiffText(row.diff, row.changePct, row.hasPrevBaselineData)
      : 'ไม่เปรียบเทียบ';
    ctx.fillText(
      `สัดส่วน ${row.sharePct.toFixed(1)}% · เทียบช่วง B ${deltaStr} · FRP เฉลี่ย ${row.avgFrp.toFixed(1)} MW`,
      rightX + 46,
      boxY + 56
    );
    ctx.fillText(
      `อำเภอสูงสุด: อ.${row.topAmphoe} (${row.topAmphoeCount}) · การใช้ที่ดินหลัก: ${row.mainLandUseLabel}`,
      rightX + 46,
      boxY + 75
    );
  });

  ctx.fillStyle = '#52606D';
  ctx.font = '500 15px "IBM Plex Sans Thai", sans-serif';
  ctx.fillText(
    'แหล่งข้อมูล: ดาวเทียม VIIRS (GISTDA) ผ่านระบบติดตามจุดความร้อน กรมส่งเสริมการเกษตร',
    48,
    height - 28
  );

  const now = new Date();
  const y = now.getFullYear() + 543;
  const m = pad2(now.getMonth() + 1);
  const d = pad2(now.getDate());
  const link = document.createElement('a');
  link.download = `DOAE_Executive_Top10_Compare_${y}${m}${d}.png`;
  link.href = canvas.toDataURL('image/png');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
