const THAI_FULL_MONTHS: Record<string, number> = {
  'มกราคม': 1,
  'กุมภาพันธ์': 2,
  'มีนาคม': 3,
  'เมษายน': 4,
  'พฤษภาคม': 5,
  'มิถุนายน': 6,
  'กรกฎาคม': 7,
  'สิงหาคม': 8,
  'กันยายน': 9,
  'ตุลาคม': 10,
  'พฤศจิกายน': 11,
  'ธันวาคม': 12,
};

const THAI_SHORT_MONTHS: Record<string, number> = {
  'ม.ค.': 1,
  'ก.พ.': 2,
  'มี.ค.': 3,
  'เม.ย.': 4,
  'พ.ค.': 5,
  'มิ.ย.': 6,
  'ก.ค.': 7,
  'ส.ค.': 8,
  'ก.ย.': 9,
  'ต.ค.': 10,
  'พ.ย.': 11,
  'ธ.ค.': 12,
};

export const THAI_MONTH_NAMES_FULL = [
  'มกราคม',
  'กุมภาพันธ์',
  'มีนาคม',
  'เมษายน',
  'พฤษภาคม',
  'มิถุนายน',
  'กรกฎาคม',
  'สิงหาคม',
  'กันยายน',
  'ตุลาคม',
  'พฤศจิกายน',
  'ธันวาคม',
];

export const THAI_MONTH_NAMES_SHORT = [
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.',
];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function toBE(year: number): number {
  return year < 2400 ? year + 543 : year;
}

export interface ParsedThaiDate {
  dateBE: string; // 2568-10-02
  monthBE: string; // 2568-10
  yearBE: number;
  monthNum: number;
  dayNum: number;
}

/**
 * Parses date strings in multiple formats into canonical BE YYYY-MM-DD:
 * - "2026-01-01 0:00:00", "2026-01-01T00:00:00Z", "2026-01-01", "2568-10-02", "2568/10/02"
 * - "2 ตุลาคม 2568" or "02 ต.ค. 2568"
 * - "02/10/2568", "02/10/2025", "02/10/2025 0:00:00" (DD/MM/YYYY)
 * Converts AD years (< 2400) to Buddhist Era (+543).
 * Falls back to acqDate if `วัน` is missing/unparseable.
 */
export function parseThaiDate(rawDay: string, fallbackAcqDate = ''): ParsedThaiDate {
  const input = (rawDay || '').trim();

  // 1. ISO-like YYYY-MM-DD or YYYY/MM/DD with optional time (e.g. "2026-01-01 0:00:00" or "2026-01-01T00:00:00Z")
  const isoMatch = input.match(
    /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T\s]+\d{1,2}:\d{2}(?::\d{2})?(?:\.\d+)?Z?)?$/
  );
  if (isoMatch) {
    const yearBE = toBE(Number(isoMatch[1]));
    const monthNum = Number(isoMatch[2]);
    const dayNum = Number(isoMatch[3]);
    if (monthNum >= 1 && monthNum <= 12 && dayNum >= 1 && dayNum <= 31) {
      return {
        dateBE: `${yearBE}-${pad2(monthNum)}-${pad2(dayNum)}`,
        monthBE: `${yearBE}-${pad2(monthNum)}`,
        yearBE,
        monthNum,
        dayNum,
      };
    }
  }

  // 2. Thai text date: "2 ตุลาคม 2568" or "02 ต.ค. 2568"
  const thaiMatch = input.match(/^(\d{1,2})\s+([^\s]+)\s+(\d{4})$/);
  if (thaiMatch) {
    const dayNum = Number(thaiMatch[1]);
    const monthToken = thaiMatch[2].trim();
    const yearBE = toBE(Number(thaiMatch[3]));
    const monthNum =
      THAI_FULL_MONTHS[monthToken] ??
      THAI_SHORT_MONTHS[monthToken] ??
      THAI_SHORT_MONTHS[`${monthToken}.`] ??
      0;
    if (monthNum >= 1 && monthNum <= 12 && dayNum >= 1 && dayNum <= 31) {
      return {
        dateBE: `${yearBE}-${pad2(monthNum)}-${pad2(dayNum)}`,
        monthBE: `${yearBE}-${pad2(monthNum)}`,
        yearBE,
        monthNum,
        dayNum,
      };
    }
  }

  // 3. DD/MM/YYYY or DD-MM-YYYY with optional time (e.g. "01/01/2026 0:00:00")
  const dmyMatch = input.match(
    /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})(?:[T\s]+\d{1,2}:\d{2}(?::\d{2})?)?$/
  );
  if (dmyMatch) {
    const dayNum = Number(dmyMatch[1]);
    const monthNum = Number(dmyMatch[2]);
    const yearBE = toBE(Number(dmyMatch[3]));
    if (monthNum >= 1 && monthNum <= 12 && dayNum >= 1 && dayNum <= 31) {
      return {
        dateBE: `${yearBE}-${pad2(monthNum)}-${pad2(dayNum)}`,
        monthBE: `${yearBE}-${pad2(monthNum)}`,
        yearBE,
        monthNum,
        dayNum,
      };
    }
  }

  // 4. Fallback to ACQ_DATE (typically YYYY-MM-DD 0:00:00, DD/MM/YYYY, or YYYY-MM-DD)
  if (fallbackAcqDate) {
    return parseThaiDate(fallbackAcqDate, '');
  }

  return {
    dateBE: '',
    monthBE: '',
    yearBE: 0,
    monthNum: 0,
    dayNum: 0,
  };
}

export function formatThaiDateShort(dateBE: string): string {
  const m = dateBE.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return dateBE || '-';
  const year = m[1];
  const monthIdx = Number(m[2]) - 1;
  const day = Number(m[3]);
  const monthName = THAI_MONTH_NAMES_SHORT[monthIdx] ?? m[2];
  return `${day} ${monthName} ${year}`;
}

export function formatThaiDateShortNoYear(dateBE: string): string {
  const m = dateBE.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return dateBE || '-';
  const monthIdx = Number(m[2]) - 1;
  const day = Number(m[3]);
  const monthName = THAI_MONTH_NAMES_SHORT[monthIdx] ?? m[2];
  return `${day} ${monthName}`;
}

export function formatThaiMonthLabel(monthBE: string): string {
  const m = monthBE.match(/^(\d{4})-(\d{2})$/);
  if (!m) return monthBE || '-';
  const year = m[1];
  const monthIdx = Number(m[2]) - 1;
  const monthName = THAI_MONTH_NAMES_SHORT[monthIdx] ?? m[2];
  return `${monthName} ${year}`;
}

export function formatThaiMonthFull(monthBE: string): string {
  const m = monthBE.match(/^(\d{4})-(\d{2})$/);
  if (!m) return monthBE || '-';
  const year = m[1];
  const monthIdx = Number(m[2]) - 1;
  const monthName = THAI_MONTH_NAMES_FULL[monthIdx] ?? m[2];
  return `${monthName} ${year}`;
}

/**
 * Normalizes numeric or colon-delimited hotspot time values to HH:mm:
 * - "151" -> "01:51"
 * - "720" -> "07:20"
 * - "1420" -> "14:20"
 * - "53" -> "00:53"
 * - "7:20" or "07:20:00" -> "07:20"
 */
export function normalizeHotspotTime(rawTime: string): string {
  const trimmed = (rawTime || '').trim();
  if (!trimmed) return '';

  const colonMatch = trimmed.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (colonMatch) {
    const hh = Number(colonMatch[1]);
    const mm = Number(colonMatch[2]);
    if (hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59) {
      return `${pad2(hh)}:${pad2(mm)}`;
    }
  }

  const digits = trimmed.replace(/[^0-9]/g, '');
  if (!digits) return '';
  const hhmm = digits.length >= 5 ? digits.slice(0, 4) : digits.padStart(4, '0');
  return `${hhmm.slice(0, 2)}:${hhmm.slice(2, 4)}`;
}

export function formatThaiTime(rawTime: string): string {
  const normalized = normalizeHotspotTime(rawTime);
  if (!normalized) return '-';
  return `${normalized} น.`;
}

export function formatThaiSyncTimestamp(isoString: string): string {
  if (!isoString) return '-';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  const day = date.getDate();
  const month = THAI_MONTH_NAMES_SHORT[date.getMonth()];
  const yearBE = date.getFullYear() + 543;
  const hours = pad2(date.getHours());
  const minutes = pad2(date.getMinutes());
  return `${day} ${month} ${yearBE} เวลา ${hours}:${minutes} น.`;
}
