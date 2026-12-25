import { THAI_MONTH_NAMES_FULL, formatThaiDateShort } from './dateThai';

export const THAI_WEEKDAY_SHORT = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'] as const;

export interface ThaiCalendarDayCell {
  dateBE: string; // YYYY-MM-DD (BE)
  day: number;
  inCurrentMonth: boolean;
  isDisabled: boolean;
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
): { yearBE: number; month: number } {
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
 * Build a 42-cell (6-week) Sunday-first calendar grid for a Buddhist Era year and month.
 */
export function buildThaiCalendarGrid(
  yearBE: number,
  month: number,
  minDateBE?: string,
  maxDateBE?: string
): ThaiCalendarDayCell[] {
  const firstWeekday = getFirstWeekdayOfMonthBE(yearBE, month);
  const daysInCurr = getDaysInMonthBE(yearBE, month);
  const prev = shiftMonthBE(yearBE, month, -1);
  const daysInPrev = getDaysInMonthBE(prev.yearBE, prev.month);
  const next = shiftMonthBE(yearBE, month, 1);

  const cells: ThaiCalendarDayCell[] = [];

  for (let i = firstWeekday - 1; i >= 0; i--) {
    const day = daysInPrev - i;
    const dateBE = formatDateBEParts(prev.yearBE, prev.month, day);
    cells.push({
      dateBE,
      day,
      inCurrentMonth: false,
      isDisabled: isDateBEOutOfBounds(dateBE, minDateBE, maxDateBE),
    });
  }

  for (let day = 1; day <= daysInCurr; day++) {
    const dateBE = formatDateBEParts(yearBE, month, day);
    cells.push({
      dateBE,
      day,
      inCurrentMonth: true,
      isDisabled: isDateBEOutOfBounds(dateBE, minDateBE, maxDateBE),
    });
  }

  let nextDay = 1;
  while (cells.length < 42) {
    const dateBE = formatDateBEParts(next.yearBE, next.month, nextDay);
    cells.push({
      dateBE,
      day: nextDay,
      inCurrentMonth: false,
      isDisabled: isDateBEOutOfBounds(dateBE, minDateBE, maxDateBE),
    });
    nextDay += 1;
  }

  return cells;
}

export function buildThaiYearOptionsBE(
  currentYearBE: number,
  minDateBE?: string,
  maxDateBE?: string
): number[] {
  const minParsed = minDateBE ? parseDateBEParts(minDateBE) : null;
  const maxParsed = maxDateBE ? parseDateBEParts(maxDateBE) : null;
  const startYear = Math.min(
    currentYearBE - 3,
    minParsed ? minParsed.yearBE : currentYearBE - 3
  );
  const endYear = Math.max(
    currentYearBE + 2,
    maxParsed ? maxParsed.yearBE : currentYearBE + 2
  );
  const years: number[] = [];
  for (let y = startYear; y <= endYear; y++) {
    years.push(y);
  }
  return years;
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
