import type { HotspotRecord } from '../types/hotspot';
import { THAI_MONTH_NAMES_FULL, formatThaiDateShort } from './dateThai';

export const THAI_WEEKDAY_SHORT = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'] as const;

export interface ThaiCalendarDayCell {
  dateBE: string; // YYYY-MM-DD (BE)
  day: number;
  inCurrentMonth: boolean;
  isDisabled: boolean;
}

export interface DatasetCalendarAvailability {
  /** Ascending CE years with >= 1 record in the dataset (e.g. [2025, 2026]) */
  availableYears: number[];
  /** Ascending BE years corresponding to availableYears (e.g. [2568, 2569]) */
  availableYearsBE: number[];
  /** Earliest date with actual data (BE YYYY-MM-DD) */
  minDataDate: string;
  /** Latest date with actual data (BE YYYY-MM-DD) */
  maxDataDate: string;
  /** CE year -> ascending list of month numbers (1..12) with >= 1 record */
  availableMonthsByYear: Record<number, number[]>;
  /** BE year -> ascending list of month numbers (1..12) with >= 1 record */
  availableMonthsByYearBE: Record<number, number[]>;
}

export interface YearMonthBE {
  yearBE: number;
  month: number;
}

export function parseDateBEParts(
  dateBE: string
): { yearBE: number; month: number; day: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateBE.trim());
  if (!m) return null;
  const yearBE = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { yearBE, month, day };
}

export function formatDateBEParts(
  yearBE: number,
  month: number,
  day: number
): string {
  return `${String(yearBE).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function getTodayDateBE(now: Date = new Date()): string {
  return formatDateBEParts(
    now.getFullYear() + 543,
    now.getMonth() + 1,
    now.getDate()
  );
}

export function getDaysInMonthBE(yearBE: number, month: number): number {
  const yearCE = yearBE - 543;
  return new Date(Date.UTC(yearCE, month, 0)).getUTCDate();
}

export function getFirstWeekdayOfMonthBE(yearBE: number, month: number): number {
  const yearCE = yearBE - 543;
  return new Date(Date.UTC(yearCE, month - 1, 1)).getUTCDay();
}

export function shiftMonthBE(
  yearBE: number,
  month: number,
  deltaMonths: number
): YearMonthBE {
  const total = yearBE * 12 + (month - 1) + deltaMonths;
  const nextYearBE = Math.floor(total / 12);
  const nextMonth = ((total % 12) + 12) % 12 + 1;
  return { yearBE: nextYearBE, month: nextMonth };
}

export function isDateBEOutOfBounds(
  dateBE: string,
  minDateBE?: string,
  maxDateBE?: string
): boolean {
  if (minDateBE && dateBE < minDateBE) return true;
  if (maxDateBE && dateBE > maxDateBE) return true;
  return false;
}

/**
 * Dynamically compute available CE/BE years, min/max dates, and available months per year
 * directly from the loaded Google Sheets / dataset records (zero hardcoding).
 */
export function computeDatasetCalendarAvailability(
  records: HotspotRecord[]
): DatasetCalendarAvailability {
  const yearCeSet = new Set<number>();
  const monthsByCe = new Map<number, Set<number>>();
  let minDataDate = '';
  let maxDataDate = '';

  for (const r of records) {
    const parsed = parseDateBEParts(r.dateBE || '');
    if (!parsed) continue;
    const { yearBE, month } = parsed;
    const yearCE = yearBE - 543;
    yearCeSet.add(yearCE);

    let monthSet = monthsByCe.get(yearCE);
    if (!monthSet) {
      monthSet = new Set<number>();
      monthsByCe.set(yearCE, monthSet);
    }
    monthSet.add(month);

    if (!minDataDate || r.dateBE < minDataDate) minDataDate = r.dateBE;
    if (!maxDataDate || r.dateBE > maxDataDate) maxDataDate = r.dateBE;
  }

  const availableYears = Array.from(yearCeSet).sort((a, b) => a - b);
  const availableYearsBE = availableYears.map((y) => y + 543);
  const availableMonthsByYear: Record<number, number[]> = {};
  const availableMonthsByYearBE: Record<number, number[]> = {};

  for (const yearCE of availableYears) {
    const sortedMonths = Array.from(monthsByCe.get(yearCE) ?? []).sort(
      (a, b) => a - b
    );
    availableMonthsByYear[yearCE] = sortedMonths;
    availableMonthsByYearBE[yearCE + 543] = sortedMonths;
  }

  return {
    availableYears,
    availableYearsBE,
    minDataDate,
    maxDataDate,
    availableMonthsByYear,
    availableMonthsByYearBE,
  };
}

/**
 * Resolve the list of selectable BE years for ThaiDatePicker.
 * When `availableYears` (CE) is non-empty, returns ONLY those years converted to BE (+543),
 * strictly excluding years with no data.
 */
export function resolvePickerYearsBE(
  availableYearsCE: number[] | undefined,
  currentYearBE: number,
  minDateBE?: string,
  maxDateBE?: string
): number[] {
  if (availableYearsCE && availableYearsCE.length > 0) {
    const uniqueSorted = Array.from(new Set(availableYearsCE)).sort(
      (a, b) => a - b
    );
    return uniqueSorted.map((y) => y + 543);
  }
  const minParsed = minDateBE ? parseDateBEParts(minDateBE) : null;
  const maxParsed = maxDateBE ? parseDateBEParts(maxDateBE) : null;
  if (minParsed && maxParsed && minParsed.yearBE <= maxParsed.yearBE) {
    const years: number[] = [];
    for (let y = minParsed.yearBE; y <= maxParsed.yearBE; y++) {
      years.push(y);
    }
    return years;
  }
  return [currentYearBE];
}

/**
 * Resolve selectable month numbers (1..12) for a given BE year,
 * honoring `availableMonthsByYear` (CE-keyed) and [minDateBE, maxDateBE] bounds.
 */
export function resolveAvailableMonthsForYearBE(
  yearBE: number,
  availableMonthsByYearCE?: Record<number, number[]>,
  minDateBE?: string,
  maxDateBE?: string
): number[] {
  const yearCE = yearBE - 543;
  const minParsed = minDateBE ? parseDateBEParts(minDateBE) : null;
  const maxParsed = maxDateBE ? parseDateBEParts(maxDateBE) : null;

  let baseMonths: number[];
  if (
    availableMonthsByYearCE &&
    Array.isArray(availableMonthsByYearCE[yearCE]) &&
    availableMonthsByYearCE[yearCE].length > 0
  ) {
    baseMonths = Array.from(new Set(availableMonthsByYearCE[yearCE])).sort(
      (a, b) => a - b
    );
  } else {
    baseMonths = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  }

  return baseMonths.filter((m) => {
    if (minParsed) {
      if (yearBE < minParsed.yearBE) return false;
      if (yearBE === minParsed.yearBE && m < minParsed.month) return false;
    }
    if (maxParsed) {
      if (yearBE > maxParsed.yearBE) return false;
      if (yearBE === maxParsed.yearBE && m > maxParsed.month) return false;
    }
    return true;
  });
}

/**
 * Build the ordered list of all navigable (yearBE, month) pairs across selectable years.
 */
export function buildNavigableYearMonthsBE(
  yearsBE: number[],
  availableMonthsByYearCE?: Record<number, number[]>,
  minDateBE?: string,
  maxDateBE?: string
): YearMonthBE[] {
  const list: YearMonthBE[] = [];
  for (const yearBE of yearsBE) {
    const months = resolveAvailableMonthsForYearBE(
      yearBE,
      availableMonthsByYearCE,
      minDateBE,
      maxDateBE
    );
    for (const month of months) {
      list.push({ yearBE, month });
    }
  }
  return list;
}

/**
 * Find the previous (-1) or next (+1) navigable month within real data bounds.
 * Returns null when already at the first/last available month (locking the arrow button).
 */
export function findAdjacentAvailableMonthBE(
  currentYearBE: number,
  currentMonth: number,
  direction: -1 | 1,
  navigableMonths: YearMonthBE[]
): YearMonthBE | null {
  if (navigableMonths.length === 0) return null;
  const currKey = currentYearBE * 12 + currentMonth;
  if (direction === -1) {
    for (let i = navigableMonths.length - 1; i >= 0; i--) {
      const item = navigableMonths[i];
      if (item.yearBE * 12 + item.month < currKey) {
        return item;
      }
    }
    return null;
  }
  for (let i = 0; i < navigableMonths.length; i++) {
    const item = navigableMonths[i];
    if (item.yearBE * 12 + item.month > currKey) {
      return item;
    }
  }
  return null;
}

/**
 * When the user switches to `targetYearBE`, keep `currentMonth` if available in that year;
 * otherwise snap smoothly to the first or last available month in `targetYearBE`.
 */
export function resolveMonthForYearChange(
  targetYearBE: number,
  currentMonth: number,
  availableMonthsByYearCE?: Record<number, number[]>,
  minDateBE?: string,
  maxDateBE?: string
): number {
  const months = resolveAvailableMonthsForYearBE(
    targetYearBE,
    availableMonthsByYearCE,
    minDateBE,
    maxDateBE
  );
  if (months.length === 0) return currentMonth;
  if (months.includes(currentMonth)) return currentMonth;
  if (currentMonth < months[0]) return months[0];
  if (currentMonth > months[months.length - 1]) {
    return months[months.length - 1];
  }
  // Pick closest available month
  let best = months[0];
  let bestDist = Math.abs(currentMonth - best);
  for (const m of months) {
    const dist = Math.abs(currentMonth - m);
    if (dist < bestDist) {
      best = m;
      bestDist = dist;
    }
  }
  return best;
}

/**
 * Resolve the initial (yearBE, month) when opening ThaiDatePicker, clamped into valid available months.
 */
export function resolveInitialCalendarViewBE(
  valueBE: string,
  navigableMonths: YearMonthBE[],
  maxDateBE?: string
): YearMonthBE {
  const parsedVal = parseDateBEParts(valueBE);
  if (navigableMonths.length > 0) {
    if (parsedVal) {
      const exact = navigableMonths.find(
        (m) => m.yearBE === parsedVal.yearBE && m.month === parsedVal.month
      );
      if (exact) return exact;
      const valKey = parsedVal.yearBE * 12 + parsedVal.month;
      const firstKey =
        navigableMonths[0].yearBE * 12 + navigableMonths[0].month;
      const last = navigableMonths[navigableMonths.length - 1];
      if (valKey < firstKey) return navigableMonths[0];
      return last;
    }
    return navigableMonths[navigableMonths.length - 1];
  }
  if (parsedVal) return { yearBE: parsedVal.yearBE, month: parsedVal.month };
  const parsedMax = maxDateBE ? parseDateBEParts(maxDateBE) : null;
  if (parsedMax) return { yearBE: parsedMax.yearBE, month: parsedMax.month };
  const parsedToday = parseDateBEParts(getTodayDateBE());
  return parsedToday
    ? { yearBE: parsedToday.yearBE, month: parsedToday.month }
    : { yearBE: 2569, month: 1 };
}

/**
 * Determine the quick-jump footer button target and label:
 * - If today is within [minDateBE, maxDateBE], jumps to today ("วันนี้ (...)")
 * - If today has no data yet (outside bounds), jumps to maxDateBE ("วันล่าสุดที่มีข้อมูล (...)")
 */
export function resolveQuickFooterDate(
  todayBE: string,
  minDateBE?: string,
  maxDateBE?: string
): { dateBE: string; label: string; isLatestFallback: boolean } | null {
  if (!isDateBEOutOfBounds(todayBE, minDateBE, maxDateBE)) {
    return {
      dateBE: todayBE,
      label: `วันนี้ (${formatThaiDateDisplayLabel(todayBE)})`,
      isLatestFallback: false,
    };
  }
  if (maxDateBE && parseDateBEParts(maxDateBE)) {
    return {
      dateBE: maxDateBE,
      label: `วันล่าสุดที่มีข้อมูล (${formatThaiDateDisplayLabel(maxDateBE)})`,
      isLatestFallback: true,
    };
  }
  return null;
}

/**
 * Build a 42-cell (6-week) Sunday-first calendar grid for a Buddhist Era year and month.
 * Dates outside [minDateBE, maxDateBE] or in unavailable months are disabled.
 */
export function buildThaiCalendarGrid(
  yearBE: number,
  month: number,
  minDateBE?: string,
  maxDateBE?: string,
  availableMonthsByYearCE?: Record<number, number[]>
): ThaiCalendarDayCell[] {
  const firstWeekday = getFirstWeekdayOfMonthBE(yearBE, month);
  const daysInCurr = getDaysInMonthBE(yearBE, month);
  const prev = shiftMonthBE(yearBE, month, -1);
  const daysInPrev = getDaysInMonthBE(prev.yearBE, prev.month);
  const next = shiftMonthBE(yearBE, month, 1);

  const isCellDisabled = (
    cellYearBE: number,
    cellMonth: number,
    dateBE: string
  ): boolean => {
    if (isDateBEOutOfBounds(dateBE, minDateBE, maxDateBE)) return true;
    if (availableMonthsByYearCE) {
      const monthsForYr = availableMonthsByYearCE[cellYearBE - 543];
      if (!monthsForYr || !monthsForYr.includes(cellMonth)) {
        return true;
      }
    }
    return false;
  };

  const cells: ThaiCalendarDayCell[] = [];

  for (let i = firstWeekday - 1; i >= 0; i--) {
    const day = daysInPrev - i;
    const dateBE = formatDateBEParts(prev.yearBE, prev.month, day);
    cells.push({
      dateBE,
      day,
      inCurrentMonth: false,
      isDisabled: isCellDisabled(prev.yearBE, prev.month, dateBE),
    });
  }

  for (let day = 1; day <= daysInCurr; day++) {
    const dateBE = formatDateBEParts(yearBE, month, day);
    cells.push({
      dateBE,
      day,
      inCurrentMonth: true,
      isDisabled: isCellDisabled(yearBE, month, dateBE),
    });
  }

  let nextDay = 1;
  while (cells.length < 42) {
    const dateBE = formatDateBEParts(next.yearBE, next.month, nextDay);
    cells.push({
      dateBE,
      day: nextDay,
      inCurrentMonth: false,
      isDisabled: isCellDisabled(next.yearBE, next.month, dateBE),
    });
    nextDay += 1;
  }

  return cells;
}

export function formatThaiDateDisplayLabel(
  dateBE: string,
  placeholder = 'เลือกวันที่ (พ.ศ.)'
): string {
  if (!dateBE) return placeholder;
  return formatThaiDateShort(dateBE);
}

export function getThaiMonthFullLabel(month: number): string {
  return THAI_MONTH_NAMES_FULL[month - 1] ?? '';
}
