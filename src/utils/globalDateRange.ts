import type { HotspotRecord } from '../types/hotspot';
import {
  computeQuickRangeA,
  countInclusiveDaysBe,
  dateBeToCe,
  normalizeDateRangeBe,
  type CustomRangeAPreset,
} from './top10Analytics';

export type GlobalDatePreset = 'all' | CustomRangeAPreset;

export interface DatasetDateBounds {
  minDateBE: string;
  maxDateBE: string;
  minPickerCE: string;
  maxPickerCE: string;
  totalCalendarDays: number;
}

export interface GlobalDateRangeSummary {
  isFiltered: boolean;
  days: number;
  count: number;
  avgPerDay: number;
  text: string;
}

/**
 * Computes the earliest/latest BE dates in the dataset and safe CE picker bounds
 * (Jan 1 of earliest year through Dec 31 of latest year so full-year & full-month presets stay valid).
 */
export function getDatasetDateBounds(
  records: HotspotRecord[]
): DatasetDateBounds {
  let minDateBE = '';
  let maxDateBE = '';

  for (const r of records) {
    if (!r.dateBE) continue;
    if (!minDateBE || r.dateBE < minDateBE) minDateBE = r.dateBE;
    if (!maxDateBE || r.dateBE > maxDateBE) maxDateBE = r.dateBE;
  }

  if (!minDateBE || !maxDateBE) {
    return {
      minDateBE: '',
      maxDateBE: '',
      minPickerCE: '',
      maxPickerCE: '',
      totalCalendarDays: 0,
    };
  }

  const minYearBE = Number(minDateBE.slice(0, 4));
  const maxYearBE = Number(maxDateBE.slice(0, 4));
  const minPickerCE = dateBeToCe(`${minYearBE}-01-01`);
  const maxPickerCE = dateBeToCe(`${maxYearBE}-12-31`);

  return {
    minDateBE,
    maxDateBE,
    minPickerCE,
    maxPickerCE,
    totalCalendarDays: countInclusiveDaysBe(minDateBE, maxDateBE),
  };
}

/**
 * Resolves a quick preset for the Global Filter Bar custom date range mode.
 */
export function resolveGlobalDatePreset(
  records: HotspotRecord[],
  preset: GlobalDatePreset
): { startDate: string; endDate: string } {
  if (preset === 'all') {
    return { startDate: '', endDate: '' };
  }
  const { startA, endA } = computeQuickRangeA(records, preset);
  return { startDate: startA, endDate: endA };
}

/**
 * Detects which Global Filter Bar quick preset (if any) matches the current startDate/endDate.
 */
export function detectActiveGlobalDatePreset(
  records: HotspotRecord[],
  startDate: string,
  endDate: string
): GlobalDatePreset | null {
  if (!startDate && !endDate) {
    return 'all';
  }
  if (!startDate || !endDate || records.length === 0) {
    return null;
  }

  const presets: CustomRangeAPreset[] = [
    'latest_day',
    'last_7_days',
    'latest_month',
    'latest_year',
  ];
  for (const preset of presets) {
    const { startA, endA } = computeQuickRangeA(records, preset);
    if (startDate === startA && endDate === endA) {
      return preset;
    }
  }
  return null;
}

/**
 * Applies a start/end BE date edit and automatically swaps if endDate < startDate.
 */
export function applyGlobalDateChange(
  currentStartBE: string,
  currentEndBE: string,
  field: 'startDate' | 'endDate',
  nextBE: string
): { startDate: string; endDate: string; wasSwapped: boolean } {
  const rawStart = field === 'startDate' ? nextBE : currentStartBE;
  const rawEnd = field === 'endDate' ? nextBE : currentEndBE;
  const norm = normalizeDateRangeBe(rawStart, rawEnd);
  return {
    startDate: norm.startBE,
    endDate: norm.endBE,
    wasSwapped: norm.wasSwapped,
  };
}

/**
 * Computes the compact summary shown at the top-right of the Global Filter Bar date range card,
 * matching the Range A header format: "(15 วัน · 45 จุด · เฉลี่ย 3.0/วัน)".
 */
export function computeGlobalDateRangeSummary(
  bounds: DatasetDateBounds,
  startDate: string,
  endDate: string,
  filteredCount: number
): GlobalDateRangeSummary {
  const isFiltered = Boolean(startDate || endDate);

  if (!isFiltered) {
    const days = bounds.totalCalendarDays;
    const avgPerDay = days > 0 ? filteredCount / days : 0;
    const text =
      days > 0
        ? `(ทั้งหมด ${days.toLocaleString('th-TH')} วัน · ${filteredCount.toLocaleString('th-TH')} จุด · เฉลี่ย ${avgPerDay.toFixed(1)}/วัน)`
        : `(ทั้งหมด · ${filteredCount.toLocaleString('th-TH')} จุด)`;
    return {
      isFiltered: false,
      days,
      count: filteredCount,
      avgPerDay,
      text,
    };
  }

  const effStart = startDate || bounds.minDateBE || endDate;
  const effEnd = endDate || bounds.maxDateBE || startDate;
  const norm = normalizeDateRangeBe(effStart, effEnd);
  const days =
    norm.startBE && norm.endBE
      ? countInclusiveDaysBe(norm.startBE, norm.endBE)
      : 0;
  const avgPerDay = days > 0 ? filteredCount / days : 0;

  const text =
    days > 0
      ? `(${days.toLocaleString('th-TH')} วัน · ${filteredCount.toLocaleString('th-TH')} จุด · เฉลี่ย ${avgPerDay.toFixed(1)}/วัน)`
      : `(${filteredCount.toLocaleString('th-TH')} จุด)`;

  return {
    isFiltered: true,
    days,
    count: filteredCount,
    avgPerDay,
    text,
  };
}
