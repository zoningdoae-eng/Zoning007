import {
  ALLOWED_AGRI_LAND_USE_CODES,
  LAND_USE_CATALOG,
  getLandUseColor,
  getLandUseDisplayLabel,
  getSskByProvince,
  isAllowedAgriLandUseCode,
  normalizeProvinceName,
  type AgriLandUseCode,
} from '../constants/sskMap';
import type { HotspotRecord } from '../types/hotspot';
import { THAI_MONTH_NAMES_SHORT, formatThaiDateShort } from './dateThai';
import type {
  MultiProvinceComparison,
  PeriodOption,
  Top10ProvinceItem,
  Top10Snapshot,
} from './top10Analytics';

export type ExecutiveReportMode = 'compare' | 'province';
export type ComparisonExportTarget = 'top10' | 'selected';
export type InfographicAspectRatio = '4:5' | '16:9';

export type LandUseCountMap = Record<AgriLandUseCode, number>;

export interface ComparisonExportRow {
  rank: number;
  province: string;
  sskShortName: string;
  sskName: string;
  countA: number;
  avgPerDayA: number;
  countB: number;
  avgPerDayB: number;
  diff: number;
  changePct: number | null;
  hasPrevBaselineData: boolean;
  sharePct: number;
  topAmphoe: string;
  topAmphoeCount: number;
  mainLandUseLabel: string;
  landUseCounts: LandUseCountMap;
}

export interface ComparisonExportBundle {
  target: ComparisonExportTarget;
  title: string;
  subtitle: string;
  scopeLabel: string;
  period: PeriodOption | null;
  compareEnabled: boolean;
  hasPrevPeriodData: boolean;
  daysA: number;
  daysB: number;
  totalA: number;
  totalB: number;
  avgPerDayA: number;
  avgPerDayB: number;
  diffTotal: number;
  changePctTotal: number | null;
  executiveSummary: string;
  rows: ComparisonExportRow[];
}

export interface ProvinceLandUseRow {
  code: AgriLandUseCode;
  label: string;
  color: string;
  count: number;
  sharePct: number;
}

export interface ProvinceAmphoeRow {
  rank: number;
  amphoe: string;
  count: number;
  sharePct: number;
}

export interface ProvinceExportBundle {
  province: string;
  sskShortName: string;
  sskName: string;
  scopeLabel: string;
  period: PeriodOption | null;
  compareEnabled: boolean;
  hasPrevPeriodData: boolean;
  rank: number | null;
  daysA: number;
  daysB: number;
  countA: number;
  avgPerDayA: number;
  countB: number;
  avgPerDayB: number;
  diff: number;
  changePct: number | null;
  sharePct: number;
  avgFrp: number;
  maxFrp: number;
  mainLandUseLabel: string;
  landUseBreakdown: ProvinceLandUseRow[];
  amphoeBreakdown: ProvinceAmphoeRow[];
  top10Amphoes: ProvinceAmphoeRow[];
  top5Amphoes: ProvinceAmphoeRow[];
  rawRangeARecords: HotspotRecord[];
}

export type ExecutiveInfographicPayload =
  | {
      kind: 'compare';
      bundle: ComparisonExportBundle;
      generatedAt: string;
    }
  | {
      kind: 'province';
      bundle: ProvinceExportBundle;
      generatedAt: string;
    };

function createEmptyLandUseCounts(): LandUseCountMap {
  return {
    A101: 0,
    A999: 0,
    A202: 0,
    A203: 0,
    O000: 0,
    F000: 0,
  };
}

function calcChangePct(current: number, prev: number): number | null {
  if (prev === 0) {
    return current === 0 ? 0 : null;
  }
  return Math.round(((current - prev) / prev) * 10000) / 100;
}

function stripMonthDots(monthShort: string): string {
  return monthShort.replace(/\./g, '').trim();
}

/**
 * Formats a compact filename-safe Thai BE date tag, e.g.:
 * - Same month: "10-24ธค69"
 * - Same day: "24ธค69"
 * - Different month same year: "25พย-9ธค69"
 * - Different years: "25ธค68-5มค69"
 */
export function formatCompactDateRangeTagBE(
  startBE: string,
  endBE: string
): string {
  const s = (startBE || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const e = (endBE || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!s || !e) return 'ล่าสุด';

  const sYear = s[1].slice(-2);
  const sMonth = stripMonthDots(THAI_MONTH_NAMES_SHORT[Number(s[2]) - 1] ?? s[2]);
  const sDay = Number(s[3]);

  const eYear = e[1].slice(-2);
  const eMonth = stripMonthDots(THAI_MONTH_NAMES_SHORT[Number(e[2]) - 1] ?? e[2]);
  const eDay = Number(e[3]);

  if (startBE === endBE) {
    return `${sDay}${sMonth}${sYear}`;
  }
  if (s[1] === e[1] && s[2] === e[2]) {
    return `${sDay}-${eDay}${sMonth}${sYear}`;
  }
  if (s[1] === e[1]) {
    return `${sDay}${sMonth}-${eDay}${eMonth}${sYear}`;
  }
  return `${sDay}${sMonth}${sYear}-${eDay}${eMonth}${eYear}`;
}

function sanitizeThaiFilenameSegment(raw: string): string {
  return (raw || '')
    .trim()
    .replace(/[\\/:*?"<>|]/g, '')
    .replace(/\s+/g, '_');
}

/**
 * Builds clean Thai executive filenames, e.g.:
 * - Hotspot_นครราชสีมา_10-24ธค69.csv
 * - Hotspot_นครราชสีมา_รายจุด_10-24ธค69.csv
 * - Hotspot_Top10_10-24ธค69.csv
 * - Hotspot_เปรียบเทียบ3จังหวัด_10-24ธค69.png
 */
export function buildExecutiveFilename(
  subject: string,
  startBE: string,
  endBE: string,
  ext: 'csv' | 'png' | 'pdf'
): string {
  const safeSubject = sanitizeThaiFilenameSegment(subject) || 'รายงาน';
  const dateTag = formatCompactDateRangeTagBE(startBE, endBE);
  const stem = `Hotspot_${safeSubject}_${dateTag}`;
  return ext === 'pdf' ? stem : `${stem}.${ext}`;
}

function computeLandUseCountsByProvinceInRangeA(
  records: HotspotRecord[],
  startBE: string,
  endBE: string
): Map<string, LandUseCountMap> {
  const map = new Map<string, LandUseCountMap>();
  if (!startBE || !endBE) return map;

  for (const r of records) {
    if (!r.dateBE || r.dateBE < startBE || r.dateBE > endBE) continue;
    const prov = normalizeProvinceName(r.province);
    if (!prov) continue;
    const luCode = (r.landUseCode || '').trim().toUpperCase();
    if (!isAllowedAgriLandUseCode(luCode)) continue;
    let counts = map.get(prov);
    if (!counts) {
      counts = createEmptyLandUseCounts();
      map.set(prov, counts);
    }
    counts[luCode] += 1;
  }
  return map;
}

export function buildComparisonExportBundle(
  scopedRecords: HotspotRecord[],
  period: PeriodOption | null,
  target: ComparisonExportTarget,
  snapshot: Top10Snapshot,
  comparison: MultiProvinceComparison,
  scopeLabel: string
): ComparisonExportBundle {
  const daysA = snapshot.daysA || period?.daysA || 0;
  const daysB = snapshot.compareEnabled ? snapshot.daysB || period?.daysB || 0 : 0;
  const startBE = period?.startBE || '';
  const endBE = period?.endBE || '';

  const luByProv = computeLandUseCountsByProvinceInRangeA(
    scopedRecords,
    startBE,
    endBE
  );

  const sourceItems: Top10ProvinceItem[] =
    target === 'top10'
      ? snapshot.top10
      : comparison.rows.length > 0
        ? comparison.rows
        : snapshot.top10.slice(0, 3);

  const rows: ComparisonExportRow[] = sourceItems.map((item, idx) => {
    const luCounts = luByProv.get(item.province) ?? createEmptyLandUseCounts();
    const countB = snapshot.compareEnabled ? item.prevCount : 0;
    const diff = snapshot.compareEnabled ? item.count - countB : 0;
    return {
      rank: target === 'top10' ? item.rank : idx + 1,
      province: item.province,
      sskShortName: item.sskShortName,
      sskName: item.sskName,
      countA: item.count,
      avgPerDayA: daysA > 0 ? item.count / daysA : 0,
      countB,
      avgPerDayB: snapshot.compareEnabled && daysB > 0 ? countB / daysB : 0,
      diff,
      changePct: snapshot.compareEnabled
        ? snapshot.hasPrevPeriodData
          ? item.changePct
          : null
        : null,
      hasPrevBaselineData: snapshot.hasPrevPeriodData,
      sharePct: item.sharePct,
      topAmphoe: item.topAmphoe,
      topAmphoeCount: item.topAmphoeCount,
      mainLandUseLabel: item.mainLandUseLabel,
      landUseCounts: { ...luCounts },
    };
  });

  const totalA =
    target === 'top10'
      ? snapshot.totalInPeriod
      : rows.reduce((sum, r) => sum + r.countA, 0);
  const totalB =
    target === 'top10'
      ? snapshot.compareEnabled
        ? snapshot.totalInPrevPeriod
        : 0
      : snapshot.compareEnabled
        ? rows.reduce((sum, r) => sum + r.countB, 0)
        : 0;

  const avgPerDayA = daysA > 0 ? totalA / daysA : 0;
  const avgPerDayB = snapshot.compareEnabled && daysB > 0 ? totalB / daysB : 0;
  const diffTotal = snapshot.compareEnabled ? totalA - totalB : 0;
  const hasPrevData = snapshot.compareEnabled && totalB > 0;
  const changePctTotal = hasPrevData ? calcChangePct(totalA, totalB) : null;

  const title =
    target === 'top10'
      ? `อันดับ 10 จังหวัดจุดความร้อนสูงสุด (Top 10)`
      : `เปรียบเทียบจุดความร้อน ${rows.length} จังหวัดที่เลือก`;

  const subtitle =
    target === 'top10'
      ? `ขอบเขต: ${scopeLabel}`
      : `จังหวัดที่เปรียบเทียบ: ${rows.map((r) => `จ.${r.province}`).join(', ') || '-'}`;

  const labelA = period?.compactLabelA || period?.label || '-';
  const labelB = period?.compactLabelB || period?.prevLabel || '-';
  const diffDir =
    diffTotal > 0 ? 'เพิ่มขึ้น' : diffTotal < 0 ? 'ลดลง' : 'เท่าเดิม';
  const pctTag =
    changePctTotal === null
      ? ''
      : ` (${changePctTotal > 0 ? '+' : ''}${changePctTotal.toFixed(1)}%)`;

  const executiveSummary =
    target === 'top10'
      ? snapshot.executiveHighlight
      : snapshot.compareEnabled
        ? `รวม ${rows.length} จังหวัด ช่วงหลัก ${labelA} พบ ${totalA.toLocaleString('th-TH')} จุด (เฉลี่ย ${avgPerDayA.toFixed(1)} จุด/วัน) เทียบช่วง ${labelB} (${totalB.toLocaleString('th-TH')} จุด) ${diffDir} ${Math.abs(diffTotal).toLocaleString('th-TH')} จุด${pctTag}`
        : `รวม ${rows.length} จังหวัด ช่วงหลัก ${labelA} พบ ${totalA.toLocaleString('th-TH')} จุด (เฉลี่ย ${avgPerDayA.toFixed(1)} จุด/วัน)`;

  return {
    target,
    title,
    subtitle,
    scopeLabel,
    period,
    compareEnabled: snapshot.compareEnabled,
    hasPrevPeriodData: hasPrevData,
    daysA,
    daysB,
    totalA,
    totalB,
    avgPerDayA,
    avgPerDayB,
    diffTotal,
    changePctTotal,
    executiveSummary,
    rows,
  };
}

export function buildProvinceExportBundle(
  scopedRecords: HotspotRecord[],
  province: string,
  snapshot: Top10Snapshot,
  period: PeriodOption | null,
  scopeLabel: string
): ProvinceExportBundle {
  const normalized = normalizeProvinceName(province);
  const ssk = getSskByProvince(normalized);
  const daysA = snapshot.daysA || period?.daysA || 0;
  const daysB = snapshot.compareEnabled ? snapshot.daysB || period?.daysB || 0 : 0;

  const startBE = period?.startBE || '';
  const endBE = period?.endBE || '';
  const prevStartBE = period?.prevStartBE || '';
  const prevEndBE = period?.prevEndBE || '';

  const rawRangeARecords: HotspotRecord[] = [];
  const luCounts = createEmptyLandUseCounts();
  const amphoeMap = new Map<string, number>();
  let countB = 0;
  let frpSum = 0;
  let maxFrp = 0;

  for (const r of scopedRecords) {
    if (normalizeProvinceName(r.province) !== normalized) continue;
    if (!r.dateBE) continue;

    if (startBE && endBE && r.dateBE >= startBE && r.dateBE <= endBE) {
      rawRangeARecords.push(r);
      frpSum += r.frp;
      if (r.frp > maxFrp) maxFrp = r.frp;

      const luCode = (r.landUseCode || '').trim().toUpperCase();
      if (isAllowedAgriLandUseCode(luCode)) {
        luCounts[luCode] += 1;
      }

      const amp = (r.amphoe || 'ไม่ระบุ').trim();
      amphoeMap.set(amp, (amphoeMap.get(amp) ?? 0) + 1);
    }

    if (
      snapshot.compareEnabled &&
      prevStartBE &&
      prevEndBE &&
      r.dateBE >= prevStartBE &&
      r.dateBE <= prevEndBE
    ) {
      countB += 1;
    }
  }

  rawRangeARecords.sort((a, b) => {
    if (b.dateBE !== a.dateBE) return b.dateBE.localeCompare(a.dateBE);
    return (b.thaiTime || b.acqTime || '').localeCompare(
      a.thaiTime || a.acqTime || ''
    );
  });

  const countA = rawRangeARecords.length;
  const landUseBreakdown: ProvinceLandUseRow[] = LAND_USE_CATALOG.map((meta) => {
    const cnt = luCounts[meta.code] ?? 0;
    return {
      code: meta.code,
      label: meta.label,
      color: meta.color,
      count: cnt,
      sharePct: countA > 0 ? (cnt / countA) * 100 : 0,
    };
  });

  const topLu = [...landUseBreakdown].sort((a, b) => b.count - a.count)[0];
  const mainLandUseLabel = topLu && topLu.count > 0 ? topLu.label : '-';

  const amphoeBreakdown: ProvinceAmphoeRow[] = Array.from(amphoeMap.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'th'))
    .map(([amphoe, cnt], idx) => ({
      rank: idx + 1,
      amphoe,
      count: cnt,
      sharePct: countA > 0 ? (cnt / countA) * 100 : 0,
    }));

  const existingRow = snapshot.allProvinceRows.find(
    (r) => r.province === normalized
  );
  const diff = snapshot.compareEnabled ? countA - countB : 0;
  const hasPrevData = snapshot.compareEnabled && snapshot.hasPrevPeriodData;

  return {
    province: normalized,
    sskShortName: ssk.shortName,
    sskName: ssk.name,
    scopeLabel,
    period,
    compareEnabled: snapshot.compareEnabled,
    hasPrevPeriodData: hasPrevData,
    rank: existingRow && existingRow.count > 0 ? existingRow.rank : null,
    daysA,
    daysB,
    countA,
    avgPerDayA: daysA > 0 ? countA / daysA : 0,
    countB,
    avgPerDayB: snapshot.compareEnabled && daysB > 0 ? countB / daysB : 0,
    diff,
    changePct: hasPrevData ? calcChangePct(countA, countB) : null,
    sharePct:
      snapshot.totalInPeriod > 0 ? (countA / snapshot.totalInPeriod) * 100 : 0,
    avgFrp: countA > 0 ? frpSum / countA : 0,
    maxFrp,
    mainLandUseLabel,
    landUseBreakdown,
    amphoeBreakdown,
    top10Amphoes: amphoeBreakdown.slice(0, 10),
    top5Amphoes: amphoeBreakdown.slice(0, 5),
    rawRangeARecords,
  };
}

function escapeCsvCell(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function formatChangePctCsv(
  diff: number,
  changePct: number | null,
  compareEnabled: boolean,
  hasPrevBaselineData: boolean
): string {
  if (!compareEnabled) return '-';
  if (!hasPrevBaselineData) return diff === 0 ? '0.00%' : 'ช่วง B เป็น 0';
  if (changePct === null) return 'ช่วง B เป็น 0';
  return `${changePct > 0 ? '+' : ''}${changePct.toFixed(2)}%`;
}

/**
 * Generates UTF-8 BOM CSV for Comparison reports (Top 10 or Selected 2-5 provinces)
 * including all 6 agricultural land-use columns (A101, A999, A202, A203, O000, F000).
 */
export function generateComparisonCsvContent(
  bundle: ComparisonExportBundle
): { filename: string; content: string; headers: string[] } {
  const headers = [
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
  ];

  const rowsCsv = bundle.rows.map((row) => {
    const diffStr = bundle.compareEnabled
      ? `${row.diff > 0 ? '+' : ''}${row.diff}`
      : '-';
    const pctStr = formatChangePctCsv(
      row.diff,
      row.changePct,
      bundle.compareEnabled,
      row.hasPrevBaselineData
    );

    const cells: (string | number)[] = [
      row.rank,
      row.province,
      row.sskShortName,
      row.countA,
      row.avgPerDayA.toFixed(2),
      bundle.compareEnabled ? row.countB : '-',
      diffStr,
      pctStr,
      ...ALLOWED_AGRI_LAND_USE_CODES.map((code) => row.landUseCounts[code] ?? 0),
    ];
    return cells.map(escapeCsvCell).join(',');
  });

  const content = `\uFEFF${[headers.map(escapeCsvCell).join(','), ...rowsCsv].join('\r\n')}`;
  const subject =
    bundle.target === 'top10'
      ? 'Top10'
      : `เปรียบเทียบ${bundle.rows.length}จังหวัด`;
  const filename = buildExecutiveFilename(
    subject,
    bundle.period?.startBE || '',
    bundle.period?.endBE || '',
    'csv'
  );

  return { filename, content, headers };
}

/**
 * Generates UTF-8 BOM CSV for Province Summary (Overview A vs B + 6 Land-Use Classes + Amphoe breakdown).
 */
export function generateProvinceSummaryCsvContent(
  bundle: ProvinceExportBundle
): { filename: string; content: string } {
  const labelA = bundle.period?.compactLabelA || bundle.period?.label || '-';
  const labelB = bundle.compareEnabled
    ? bundle.period?.compactLabelB || bundle.period?.prevLabel || '-'
    : 'ไม่เปรียบเทียบ';

  const lines: (string | number)[][] = [
    ['รายงานสรุปจุดความร้อนในพื้นที่เกษตร รายจังหวัด | กรมส่งเสริมการเกษตร'],
    ['จังหวัด', bundle.province, 'เขต สสก.', bundle.sskName],
    ['ขอบเขตข้อมูล', bundle.scopeLabel],
    ['ช่วงหลัก (A)', `${labelA} (${bundle.daysA} วัน)`, 'ยอดช่วงหลัก (A)', bundle.countA],
    [
      'ช่วงเปรียบเทียบ (B)',
      bundle.compareEnabled ? `${labelB} (${bundle.daysB} วัน)` : 'ไม่เปรียบเทียบ',
      'ยอดช่วงเปรียบเทียบ (B)',
      bundle.compareEnabled ? bundle.countB : '-',
    ],
    [
      'เฉลี่ย/วัน (A)',
      bundle.avgPerDayA.toFixed(2),
      'ส่วนต่าง (+/-)',
      bundle.compareEnabled
        ? `${bundle.diff > 0 ? '+' : ''}${bundle.diff}`
        : '-',
    ],
    [
      'ร้อยละเปลี่ยนแปลง (%)',
      formatChangePctCsv(
        bundle.diff,
        bundle.changePct,
        bundle.compareEnabled,
        bundle.hasPrevPeriodData
      ),
      'อันดับประเทศ (ช่วง A)',
      bundle.rank ? `อันดับ ${bundle.rank}` : 'ไม่พบจุด',
    ],
    ['FRP เฉลี่ย (MW)', bundle.avgFrp.toFixed(2), 'FRP สูงสุด (MW)', bundle.maxFrp.toFixed(2)],
    [],
    ['สัดส่วนตามประเภทการใช้ที่ดินในพื้นที่เกษตร (6 ประเภท)'],
    ['รหัส', 'ประเภทการใช้ที่ดิน', 'จำนวนจุด (ช่วง A)', 'สัดส่วน (%)'],
    ...bundle.landUseBreakdown.map((lu) => [
      lu.code,
      lu.label,
      lu.count,
      `${lu.sharePct.toFixed(2)}%`,
    ]),
    [],
    ['ตารางแยกตามอำเภอในจังหวัด (ช่วงหลัก A)'],
    ['อันดับ', 'อำเภอ', 'จำนวนจุด (ช่วง A)', 'สัดส่วนในจังหวัด (%)'],
    ...(bundle.amphoeBreakdown.length > 0
      ? bundle.amphoeBreakdown.map((a) => [
          a.rank,
          a.amphoe,
          a.count,
          `${a.sharePct.toFixed(2)}%`,
        ])
      : [['-', 'ไม่พบจุดความร้อนในช่วงเวลาที่เลือก', 0, '0.00%']]),
  ];

  const content = `\uFEFF${lines
    .map((row) => row.map(escapeCsvCell).join(','))
    .join('\r\n')}`;

  const filename = buildExecutiveFilename(
    bundle.province,
    bundle.period?.startBE || '',
    bundle.period?.endBE || '',
    'csv'
  );

  return { filename, content };
}

/**
 * Generates UTF-8 BOM CSV for Province Raw Hotspots during Range A.
 */
export function generateProvinceRawCsvContent(
  bundle: ProvinceExportBundle
): { filename: string; content: string; headers: string[] } {
  const headers = [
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
  ];

  const rowsCsv = bundle.rawRangeARecords.map((r) => {
    const luLabel = r.landUseCode
      ? `${getLandUseDisplayLabel(r.landUseCode, r.landUse)} (${r.landUseCode})`
      : r.landUse || '-';
    const mapUrl =
      r.googleMapLink ||
      (Number.isFinite(r.latitude) && Number.isFinite(r.longitude)
        ? `https://www.google.com/maps?q=${r.latitude},${r.longitude}`
        : '');

    const cells: (string | number)[] = [
      r.hotSpotId,
      r.dateBE ? formatThaiDateShort(r.dateBE) : r.thaiDateRaw || '-',
      r.thaiTime || r.acqTime || '-',
      r.amphoe || '-',
      r.tambon || '-',
      r.nearVillage || '-',
      luLabel,
      r.confidence || '-',
      Number.isFinite(r.frp) ? r.frp.toFixed(2) : '',
      Number.isFinite(r.latitude) ? r.latitude.toFixed(5) : '',
      Number.isFinite(r.longitude) ? r.longitude.toFixed(5) : '',
      mapUrl,
    ];
    return cells.map(escapeCsvCell).join(',');
  });

  const content = `\uFEFF${[headers.map(escapeCsvCell).join(','), ...rowsCsv].join('\r\n')}`;
  const filename = buildExecutiveFilename(
    `${bundle.province}_รายจุด`,
    bundle.period?.startBE || '',
    bundle.period?.endBE || '',
    'csv'
  );

  return { filename, content, headers };
}

export function downloadUtf8BomCsv(filename: string, content: string): void {
  const normalized = content.startsWith('\uFEFF') ? content : `\uFEFF${content}`;
  const blob = new Blob([normalized], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function buildExecutiveInfographicCaption(
  payload: ExecutiveInfographicPayload
): string {
  if (payload.kind === 'province') {
    const b = payload.bundle;
    const labelA = b.period?.compactLabelA || b.period?.label || '-';
    const labelB = b.period?.compactLabelB || b.period?.prevLabel || '-';
    const deltaStr = b.compareEnabled
      ? b.hasPrevPeriodData && b.changePct !== null
        ? `เทียบช่วง ${labelB} (${b.countB.toLocaleString('th-TH')} จุด) ${b.diff >= 0 ? 'เพิ่มขึ้น' : 'ลดลง'} ${Math.abs(b.diff).toLocaleString('th-TH')} จุด (${b.changePct > 0 ? '+' : ''}${b.changePct.toFixed(1)}%)`
        : `ช่วงเปรียบเทียบ ${labelB}: ${b.countB.toLocaleString('th-TH')} จุด`
      : 'แสดงข้อมูลเฉพาะช่วงหลัก';

    const top3Amp = b.top5Amphoes
      .slice(0, 3)
      .map((a, i) => `${i + 1}. อ.${a.amphoe} (${a.count.toLocaleString('th-TH')} จุด)`)
      .join(' | ');

    return [
      `รายงานสรุปจุดความร้อนในพื้นที่เกษตร จ.${b.province} (${b.sskName})`,
      `ช่วงเวลา: ${labelA} (${b.daysA} วัน)`,
      `ยอดรวม: ${b.countA.toLocaleString('th-TH')} จุด (เฉลี่ย ${b.avgPerDayA.toFixed(1)} จุด/วัน) · ${deltaStr}`,
      `การใช้ที่ดินหลัก: ${b.mainLandUseLabel}`,
      top3Amp ? `อำเภอสูงสุด: ${top3Amp}` : '',
      `แหล่งข้อมูล: กรมส่งเสริมการเกษตร | GISTDA (VIIRS)`,
    ]
      .filter(Boolean)
      .join('\n');
  }

  const b = payload.bundle;
  const top3 = b.rows
    .slice(0, 3)
    .map(
      (r) =>
        `${r.rank}. จ.${r.province} (${r.sskShortName}): ${r.countA.toLocaleString('th-TH')} จุด`
    )
    .join('\n');

  return [
    `${b.title} | กรมส่งเสริมการเกษตร`,
    b.executiveSummary,
    top3 ? `อันดับสูงสุด:\n${top3}` : '',
    `แหล่งข้อมูล: กรมส่งเสริมการเกษตร | GISTDA (VIIRS)`,
  ]
    .filter(Boolean)
    .join('\n');
}

/* ============================================================================
 * High-Resolution 2x Canvas 2D Infographic Renderer (4:5 LINE & 16:9 Slide)
 * ========================================================================== */

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function truncateTextToWidth(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let out = text;
  while (out.length > 1 && ctx.measureText(`${out}…`).width > maxWidth) {
    out = out.slice(0, -1);
  }
  return `${out}…`;
}

function formatBadgeDelta(
  diff: number,
  changePct: number | null,
  compareEnabled: boolean,
  hasPrev: boolean
): { text: string; bg: string; fg: string; border: string } {
  if (!compareEnabled) {
    return {
      text: 'แสดงเฉพาะช่วงหลัก (A)',
      bg: '#F1F5F9',
      fg: '#334155',
      border: '#CBD5E1',
    };
  }
  if (!hasPrev) {
    return {
      text: diff === 0 ? 'ช่วง B: 0 จุด' : `+${diff.toLocaleString('th-TH')} (ช่วง B: 0)`,
      bg: '#FEF6E7',
      fg: '#92400E',
      border: '#F5D08A',
    };
  }
  if (diff === 0) {
    return {
      text: 'คงที่ 0 จุด (0.0%)',
      bg: '#F1F5F9',
      fg: '#475569',
      border: '#CBD5E1',
    };
  }
  if (diff > 0) {
    const pct =
      changePct === null ? 'ช่วง B: 0' : `+${changePct.toFixed(1)}%`;
    return {
      text: `▲ +${diff.toLocaleString('th-TH')} จุด (${pct})`,
      bg: '#FEF2F2',
      fg: '#B91C1C',
      border: '#FECACA',
    };
  }
  const pct = changePct === null ? '' : `${changePct.toFixed(1)}%`;
  return {
    text: `▼ ${diff.toLocaleString('th-TH')} จุด (${pct})`,
    bg: '#EAF5EE',
    fg: '#124E2A',
    border: '#A7D7B7',
  };
}

function drawDoaeHeaderBanner(
  ctx: CanvasRenderingContext2D,
  w: number,
  headerH: number,
  title: string,
  subtitle: string,
  badgeText: string,
  isWide: boolean
) {
  const grad = ctx.createLinearGradient(0, 0, w, headerH);
  grad.addColorStop(0, '#124E2A');
  grad.addColorStop(0.58, '#15532E');
  grad.addColorStop(1, '#226A3B');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, headerH);

  // Subtle decorative contour arcs on right
  ctx.save();
  ctx.strokeStyle = 'rgba(136, 197, 136, 0.16)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(w - 60, headerH + 40, 120 + i * 52, Math.PI, Math.PI * 1.65);
    ctx.stroke();
  }
  ctx.restore();

  // Institutional gold + teal accent stripe
  const stripeGrad = ctx.createLinearGradient(0, 0, w, 0);
  stripeGrad.addColorStop(0, '#56C1AF');
  stripeGrad.addColorStop(0.5, '#F4D55E');
  stripeGrad.addColorStop(1, '#B07C3C');
  ctx.fillStyle = stripeGrad;
  ctx.fillRect(0, headerH, w, 6);

  const padX = isWide ? 56 : 48;

  // Institutional eyebrow badge
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  drawRoundedRect(ctx, padX, 24, isWide ? 360 : 340, 32, 8);
  ctx.fill();
  ctx.fillStyle = '#F4D55E';
  ctx.font = '700 15px "Prompt", "IBM Plex Sans Thai", sans-serif';
  ctx.fillText('HOTSPOT REPORT  |  กรมส่งเสริมการเกษตร', padX + 14, 46);

  // Right-side scope/date badge
  ctx.font = '600 15px "IBM Plex Sans Thai", sans-serif';
  const badgeW = Math.min(440, ctx.measureText(badgeText).width + 32);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
  drawRoundedRect(ctx, w - padX - badgeW, 24, badgeW, 32, 8);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(
    truncateTextToWidth(ctx, badgeText, badgeW - 24),
    w - padX - badgeW + 14,
    45
  );

  // Main Title
  ctx.fillStyle = '#FFFFFF';
  ctx.font = isWide
    ? '700 32px "Prompt", "IBM Plex Sans Thai", sans-serif'
    : '700 30px "Prompt", "IBM Plex Sans Thai", sans-serif';
  ctx.fillText(
    truncateTextToWidth(ctx, title, w - padX * 2),
    padX,
    headerH - 52
  );

  // Subtitle
  ctx.fillStyle = '#E8F5EC';
  ctx.font = isWide
    ? '500 18px "IBM Plex Sans Thai", sans-serif'
    : '500 17px "IBM Plex Sans Thai", sans-serif';
  ctx.fillText(
    truncateTextToWidth(ctx, subtitle, w - padX * 2),
    padX,
    headerH - 20
  );
}

function drawDoaeFooterBar(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  generatedAt: string,
  isWide: boolean
) {
  const footerH = 54;
  const y = h - footerH;
  ctx.fillStyle = '#124E2A';
  ctx.fillRect(0, y, w, footerH);

  const padX = isWide ? 56 : 48;
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '600 15px "Prompt", "IBM Plex Sans Thai", sans-serif';
  ctx.fillText(
    'กรมส่งเสริมการเกษตร | แหล่งข้อมูล: GISTDA (VIIRS)',
    padX,
    y + 33
  );

  ctx.fillStyle = '#C8E6D2';
  ctx.font = '500 14px "IBM Plex Sans Thai", sans-serif';
  const rightText = `จัดทำเมื่อ ${generatedAt} · ระบบติดตามจุดความร้อนพื้นที่เกษตร (สสก. 1–6)`;
  const tw = ctx.measureText(rightText).width;
  ctx.fillText(rightText, w - padX - tw, y + 33);
}

function drawProvinceInfographic(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  bundle: ProvinceExportBundle,
  generatedAt: string,
  isWide: boolean
) {
  ctx.fillStyle = '#F4F7F5';
  ctx.fillRect(0, 0, w, h);

  const headerH = isWide ? 142 : 162;
  const labelA = bundle.period?.compactLabelA || bundle.period?.label || '-';
  const labelB = bundle.period?.compactLabelB || bundle.period?.prevLabel || '-';

  drawDoaeHeaderBanner(
    ctx,
    w,
    headerH,
    `สรุปจุดความร้อนพื้นที่เกษตร จ.${bundle.province}`,
    `${bundle.sskName} · ช่วงหลัก (A): ${labelA} (${bundle.daysA} วัน)${
      bundle.compareEnabled ? ` เทียบช่วง (B): ${labelB} (${bundle.daysB} วัน)` : ''
    }`,
    bundle.rank ? `อันดับที่ ${bundle.rank} ของประเทศ` : 'รายงานผู้บริหารรายจังหวัด',
    isWide
  );

  const padX = isWide ? 56 : 48;
  const contentTop = headerH + 26;
  const contentW = w - padX * 2;

  // Hero KPI Card
  const heroH = isWide ? 148 : 206;
  ctx.fillStyle = '#FFFFFF';
  drawRoundedRect(ctx, padX, contentTop, contentW, heroH, 18);
  ctx.fill();
  ctx.strokeStyle = '#DCE6E0';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Left accent strip on Hero Card
  ctx.fillStyle = '#124E2A';
  drawRoundedRect(ctx, padX, contentTop, 10, heroH, 6);
  ctx.fill();

  const deltaBadge = formatBadgeDelta(
    bundle.diff,
    bundle.changePct,
    bundle.compareEnabled,
    bundle.hasPrevPeriodData
  );

  // Main total number
  ctx.fillStyle = '#52606D';
  ctx.font = '600 16px "IBM Plex Sans Thai", sans-serif';
  ctx.fillText(
    `จุดความร้อนรวมช่วงหลัก (${labelA})`,
    padX + 32,
    contentTop + 36
  );

  ctx.fillStyle = '#124E2A';
  ctx.font = isWide
    ? '700 58px "Prompt", "IBM Plex Mono", sans-serif'
    : '700 64px "Prompt", "IBM Plex Mono", sans-serif';
  const countStr = bundle.countA.toLocaleString('th-TH');
  ctx.fillText(countStr, padX + 32, contentTop + (isWide ? 102 : 112));
  const countW = ctx.measureText(countStr).width;

  ctx.fillStyle = '#52606D';
  ctx.font = '600 22px "Prompt", "IBM Plex Sans Thai", sans-serif';
  ctx.fillText('จุด', padX + 42 + countW, contentTop + (isWide ? 100 : 110));

  // Delta badge pill
  ctx.font = '700 16px "IBM Plex Sans Thai", sans-serif';
  const dBadgeW = ctx.measureText(deltaBadge.text).width + 28;
  const dBadgeX = isWide ? padX + 360 : padX + 32;
  const dBadgeY = isWide ? contentTop + 58 : contentTop + 134;
  ctx.fillStyle = deltaBadge.bg;
  drawRoundedRect(ctx, dBadgeX, dBadgeY, dBadgeW, 38, 10);
  ctx.fill();
  ctx.strokeStyle = deltaBadge.border;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = deltaBadge.fg;
  ctx.fillText(deltaBadge.text, dBadgeX + 14, dBadgeY + 25);

  // Right mini-metrics inside Hero card
  const miniMetrics = [
    {
      label: 'เฉลี่ยต่อวัน (A)',
      value: `${bundle.avgPerDayA.toFixed(1)} จุด/วัน`,
      color: '#183526',
    },
    {
      label: bundle.compareEnabled ? `ยอดช่วง B (${labelB})` : 'สัดส่วนทั้งประเทศ',
      value: bundle.compareEnabled
        ? `${bundle.countB.toLocaleString('th-TH')} จุด`
        : `${bundle.sharePct.toFixed(1)}%`,
      color: '#B07C3C',
    },
    {
      label: 'FRP เฉลี่ย / สูงสุด',
      value: `${bundle.avgFrp.toFixed(1)} / ${bundle.maxFrp.toFixed(1)} MW`,
      color: '#EA580C',
    },
  ];

  const miniStartX = isWide ? padX + contentW - 640 : padX + contentW - 440;
  const miniBoxW = isWide ? 198 : 136;
  const miniGap = 14;
  miniMetrics.forEach((m, idx) => {
    const mx = miniStartX + idx * (miniBoxW + miniGap);
    const my = isWide ? contentTop + 26 : contentTop + 34;
    const mh = isWide ? 96 : 136;
    ctx.fillStyle = '#F8FAF9';
    drawRoundedRect(ctx, mx, my, miniBoxW, mh, 12);
    ctx.fill();
    ctx.strokeStyle = '#E2E8E4';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#52606D';
    ctx.font = '600 13px "IBM Plex Sans Thai", sans-serif';
    ctx.fillText(
      truncateTextToWidth(ctx, m.label, miniBoxW - 20),
      mx + 12,
      my + 28
    );

    ctx.fillStyle = m.color;
    ctx.font = isWide
      ? '700 20px "Prompt", "IBM Plex Sans Thai", sans-serif'
      : '700 17px "Prompt", "IBM Plex Sans Thai", sans-serif';
    ctx.fillText(
      truncateTextToWidth(ctx, m.value, miniBoxW - 20),
      mx + 12,
      my + (isWide ? 66 : 74)
    );
  });

  // Lower Panels: 6-Class Land Use + Top 5 Amphoes
  const lowerTop = contentTop + heroH + 22;
  const footerH = 54;
  const lowerAvailH = h - footerH - lowerTop - 20;

  const luCardX = padX;
  const luCardY = lowerTop;
  const luCardW = isWide ? Math.floor(contentW * 0.54) : contentW;
  const luCardH = isWide ? lowerAvailH : Math.floor(lowerAvailH * 0.52);

  const ampCardX = isWide ? padX + luCardW + 24 : padX;
  const ampCardY = isWide ? lowerTop : lowerTop + luCardH + 20;
  const ampCardW = isWide ? contentW - luCardW - 24 : contentW;
  const ampCardH = isWide ? lowerAvailH : lowerAvailH - luCardH - 20;

  // --- Card 1: 6-Class Land Use Horizontal Bar Chart ---
  ctx.fillStyle = '#FFFFFF';
  drawRoundedRect(ctx, luCardX, luCardY, luCardW, luCardH, 18);
  ctx.fill();
  ctx.strokeStyle = '#DCE6E0';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#183526';
  ctx.font = '700 21px "Prompt", "IBM Plex Sans Thai", sans-serif';
  ctx.fillText(
    'สัดส่วนจุดความร้อนตามประเภทการใช้ที่ดิน (6 ประเภท)',
    luCardX + 26,
    luCardY + 38
  );

  ctx.fillStyle = '#52606D';
  ctx.font = '500 14px "IBM Plex Sans Thai", sans-serif';
  ctx.fillText(
    'พื้นที่รับผิดชอบ = พื้นที่เกษตร (A101, A999, A202, A203, O000, F000)',
    luCardX + 26,
    luCardY + 62
  );

  const maxLu = Math.max(1, ...bundle.landUseBreakdown.map((l) => l.count));
  const luRowStartY = luCardY + 86;
  const luRowStep = Math.floor((luCardH - 102) / 6);
  const labelColW = isWide ? 245 : 265;
  const valColW = 148;
  const barTrackW = Math.max(120, luCardW - labelColW - valColW - 60);

  bundle.landUseBreakdown.forEach((lu, idx) => {
    const ry = luRowStartY + idx * luRowStep;
    const barH = Math.min(26, Math.max(18, luRowStep - 18));
    const barY = ry + Math.floor((luRowStep - barH) / 2) - 4;

    // Color swatch dot
    ctx.fillStyle = getLandUseColor(lu.code);
    drawRoundedRect(ctx, luCardX + 26, barY + 4, 14, 14, 4);
    ctx.fill();

    // Label
    ctx.fillStyle = '#183526';
    ctx.font = '600 15.5px "IBM Plex Sans Thai", sans-serif';
    ctx.fillText(
      truncateTextToWidth(ctx, `${lu.label} (${lu.code})`, labelColW - 30),
      luCardX + 48,
      barY + barH - 4
    );

    // Track
    const trackX = luCardX + 26 + labelColW;
    ctx.fillStyle = '#EEF3F0';
    drawRoundedRect(ctx, trackX, barY, barTrackW, barH, 6);
    ctx.fill();

    // Filled bar
    if (lu.count > 0) {
      const fillW = Math.max(10, (lu.count / maxLu) * barTrackW);
      ctx.fillStyle = lu.color;
      drawRoundedRect(ctx, trackX, barY, fillW, barH, 6);
      ctx.fill();
    }

    // Value + %
    ctx.fillStyle = '#183526';
    ctx.font = '700 15px "IBM Plex Mono", "IBM Plex Sans Thai", sans-serif';
    ctx.fillText(
      `${lu.count.toLocaleString('th-TH')} (${lu.sharePct.toFixed(1)}%)`,
      trackX + barTrackW + 12,
      barY + barH - 4
    );
  });

  // --- Card 2: Top 5 Amphoes in Province ---
  ctx.fillStyle = '#FFFFFF';
  drawRoundedRect(ctx, ampCardX, ampCardY, ampCardW, ampCardH, 18);
  ctx.fill();
  ctx.strokeStyle = '#DCE6E0';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#183526';
  ctx.font = '700 21px "Prompt", "IBM Plex Sans Thai", sans-serif';
  ctx.fillText(
    `5 อำเภอที่พบจุดความร้อนสูงสุด (จ.${bundle.province})`,
    ampCardX + 26,
    ampCardY + 38
  );

  ctx.fillStyle = '#52606D';
  ctx.font = '500 14px "IBM Plex Sans Thai", sans-serif';
  ctx.fillText(
    `รวมพบจุดความร้อนใน ${bundle.amphoeBreakdown.length.toLocaleString('th-TH')} อำเภอ`,
    ampCardX + 26,
    ampCardY + 62
  );

  if (bundle.top5Amphoes.length === 0) {
    ctx.fillStyle = '#64748B';
    ctx.font = '500 17px "IBM Plex Sans Thai", sans-serif';
    ctx.fillText(
      'ไม่พบจุดความร้อนในจังหวัดนี้ในช่วงเวลาที่เลือก',
      ampCardX + 26,
      ampCardY + 126
    );
  } else {
    const maxAmp = Math.max(1, bundle.top5Amphoes[0].count);
    const ampStartY = ampCardY + 84;
    const ampStep = Math.floor((ampCardH - 100) / 5);
    const ampLabelW = isWide ? 185 : 220;
    const ampValW = 148;
    const ampTrackW = Math.max(100, ampCardW - ampLabelW - ampValW - 76);

    bundle.top5Amphoes.forEach((amp, idx) => {
      const ay = ampStartY + idx * ampStep;
      const barH = Math.min(26, Math.max(18, ampStep - 20));
      const barY = ay + Math.floor((ampStep - barH) / 2) - 4;

      // Rank badge
      const badgeColor =
        idx === 0
          ? '#EA580C'
          : idx === 1
            ? '#D97706'
            : idx === 2
              ? '#B07C3C'
              : '#347638';
      ctx.fillStyle = badgeColor;
      drawRoundedRect(ctx, ampCardX + 26, barY, 26, barH, 6);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 14px "Prompt", sans-serif';
      ctx.fillText(String(amp.rank), ampCardX + 35, barY + barH - 5);

      // Amphoe name
      ctx.fillStyle = '#183526';
      ctx.font = '600 16px "IBM Plex Sans Thai", sans-serif';
      ctx.fillText(
        truncateTextToWidth(ctx, `อ.${amp.amphoe}`, ampLabelW - 12),
        ampCardX + 62,
        barY + barH - 4
      );

      // Track & bar
      const trackX = ampCardX + 62 + ampLabelW;
      ctx.fillStyle = '#EEF3F0';
      drawRoundedRect(ctx, trackX, barY, ampTrackW, barH, 6);
      ctx.fill();

      const fillW = Math.max(10, (amp.count / maxAmp) * ampTrackW);
      ctx.fillStyle = idx === 0 ? '#EA580C' : '#124E2A';
      drawRoundedRect(ctx, trackX, barY, fillW, barH, 6);
      ctx.fill();

      // Count + share
      ctx.fillStyle = '#183526';
      ctx.font = '700 15px "IBM Plex Mono", "IBM Plex Sans Thai", sans-serif';
      ctx.fillText(
        `${amp.count.toLocaleString('th-TH')} (${amp.sharePct.toFixed(1)}%)`,
        trackX + ampTrackW + 12,
        barY + barH - 4
      );
    });
  }

  drawDoaeFooterBar(ctx, w, h, generatedAt, isWide);
}

function drawComparisonInfographic(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  bundle: ComparisonExportBundle,
  generatedAt: string,
  isWide: boolean
) {
  ctx.fillStyle = '#F4F7F5';
  ctx.fillRect(0, 0, w, h);

  const headerH = isWide ? 140 : 158;
  const labelA = bundle.period?.compactLabelA || bundle.period?.label || '-';
  const labelB = bundle.period?.compactLabelB || bundle.period?.prevLabel || '-';

  drawDoaeHeaderBanner(
    ctx,
    w,
    headerH,
    bundle.title,
    `${bundle.subtitle} · ช่วง A: ${labelA}${
      bundle.compareEnabled ? ` vs ช่วง B: ${labelB}` : ''
    }`,
    bundle.target === 'top10' ? 'รายงานอันดับ Top 10' : `เปรียบเทียบ ${bundle.rows.length} จังหวัด`,
    isWide
  );

  const padX = isWide ? 56 : 48;
  const contentW = w - padX * 2;
  const kpiTop = headerH + 22;
  const kpiH = isWide ? 94 : 114;

  // Executive KPI Summary Banner
  ctx.fillStyle = '#FFFFFF';
  drawRoundedRect(ctx, padX, kpiTop, contentW, kpiH, 16);
  ctx.fill();
  ctx.strokeStyle = '#CFE2D5';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const deltaBadge = formatBadgeDelta(
    bundle.diffTotal,
    bundle.changePctTotal,
    bundle.compareEnabled,
    bundle.hasPrevPeriodData
  );

  // Left: Range A Total
  ctx.fillStyle = '#52606D';
  ctx.font = '600 14px "IBM Plex Sans Thai", sans-serif';
  ctx.fillText(`รวมช่วงหลัก (A): ${labelA}`, padX + 24, kpiTop + 30);
  ctx.fillStyle = '#124E2A';
  ctx.font = '700 34px "Prompt", "IBM Plex Mono", sans-serif';
  ctx.fillText(
    `${bundle.totalA.toLocaleString('th-TH')} จุด`,
    padX + 24,
    kpiTop + 72
  );

  // Middle: Range B Total
  const midX = padX + (isWide ? 390 : 310);
  ctx.fillStyle = '#52606D';
  ctx.font = '600 14px "IBM Plex Sans Thai", sans-serif';
  ctx.fillText(
    bundle.compareEnabled ? `รวมช่วงเปรียบเทียบ (B): ${labelB}` : 'เฉลี่ยต่อวัน (A)',
    midX,
    kpiTop + 30
  );
  ctx.fillStyle = '#475569';
  ctx.font = '700 30px "Prompt", "IBM Plex Mono", sans-serif';
  ctx.fillText(
    bundle.compareEnabled
      ? `${bundle.totalB.toLocaleString('th-TH')} จุด`
      : `${bundle.avgPerDayA.toFixed(1)} จุด/วัน`,
    midX,
    kpiTop + 72
  );

  // Right: Change Badge
  ctx.font = '700 16px "IBM Plex Sans Thai", sans-serif';
  const bW = Math.min(360, ctx.measureText(deltaBadge.text).width + 32);
  const bX = padX + contentW - bW - 24;
  const bY = kpiTop + Math.floor((kpiH - 42) / 2);
  ctx.fillStyle = deltaBadge.bg;
  drawRoundedRect(ctx, bX, bY, bW, 42, 10);
  ctx.fill();
  ctx.strokeStyle = deltaBadge.border;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = deltaBadge.fg;
  ctx.fillText(
    truncateTextToWidth(ctx, deltaBadge.text, bW - 24),
    bX + 16,
    bY + 27
  );

  // Main Paired Horizontal Bar Chart Card
  const chartTop = kpiTop + kpiH + 20;
  const footerH = 54;
  const chartH = h - footerH - chartTop - 20;

  ctx.fillStyle = '#FFFFFF';
  drawRoundedRect(ctx, padX, chartTop, contentW, chartH, 18);
  ctx.fill();
  ctx.strokeStyle = '#DCE6E0';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Chart Header + Legend
  ctx.fillStyle = '#183526';
  ctx.font = '700 20px "Prompt", "IBM Plex Sans Thai", sans-serif';
  ctx.fillText(
    bundle.compareEnabled
      ? 'กราฟแท่งเปรียบเทียบจำนวนจุดความร้อน ช่วงหลัก (A) vs ช่วงเปรียบเทียบ (B)'
      : 'กราฟแท่งจำนวนจุดความร้อนรายจังหวัด ช่วงหลัก (A)',
    padX + 26,
    chartTop + 36
  );

  // Legend badges on right of chart header
  const legendY = chartTop + 20;
  const legRight = padX + contentW - 26;
  ctx.font = '600 14px "IBM Plex Sans Thai", sans-serif';
  if (bundle.compareEnabled) {
    const lblB = `ช่วง B (${labelB})`;
    const lblBW = ctx.measureText(lblB).width;
    ctx.fillStyle = '#CBD5E1';
    drawRoundedRect(ctx, legRight - lblBW - 24, legendY, 16, 16, 4);
    ctx.fill();
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#475569';
    ctx.fillText(lblB, legRight - lblBW, legendY + 13);

    const lblA = `ช่วง A (${labelA})`;
    const lblAW = ctx.measureText(lblA).width;
    const legAX = legRight - lblBW - 54 - lblAW;
    ctx.fillStyle = '#124E2A';
    drawRoundedRect(ctx, legAX - 24, legendY, 16, 16, 4);
    ctx.fill();
    ctx.fillStyle = '#124E2A';
    ctx.fillText(lblA, legAX, legendY + 13);
  } else {
    const lblA = `ช่วง A (${labelA})`;
    const lblAW = ctx.measureText(lblA).width;
    ctx.fillStyle = '#124E2A';
    drawRoundedRect(ctx, legRight - lblAW - 24, legendY, 16, 16, 4);
    ctx.fill();
    ctx.fillStyle = '#124E2A';
    ctx.fillText(lblA, legRight - lblAW, legendY + 13);
  }

  // Divider line
  ctx.strokeStyle = '#E2E8E4';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padX + 24, chartTop + 54);
  ctx.lineTo(padX + contentW - 24, chartTop + 54);
  ctx.stroke();

  if (bundle.rows.length === 0) {
    ctx.fillStyle = '#64748B';
    ctx.font = '500 18px "IBM Plex Sans Thai", sans-serif';
    ctx.fillText(
      'ไม่พบข้อมูลจังหวัดในช่วงเวลาและขอบเขตที่เลือก',
      padX + 32,
      chartTop + 120
    );
  } else {
    const rowsToDraw = bundle.rows.slice(0, 10);
    const maxVal = Math.max(
      1,
      ...rowsToDraw.flatMap((r) =>
        bundle.compareEnabled ? [r.countA, r.countB] : [r.countA]
      )
    );

    const listTop = chartTop + 66;
    const listAvailH = chartH - 82;
    const rowStep = Math.floor(listAvailH / Math.max(1, rowsToDraw.length));
    const provColW = isWide ? 280 : 245;
    const endLabelW = isWide ? 290 : 250;
    const barMaxW = Math.max(180, contentW - provColW - endLabelW - 76);

    rowsToDraw.forEach((row, idx) => {
      const ry = listTop + idx * rowStep;

      // Subtle alternating row tint
      if (idx % 2 === 1) {
        ctx.fillStyle = '#F9FBFA';
        drawRoundedRect(ctx, padX + 16, ry + 2, contentW - 32, rowStep - 4, 8);
        ctx.fill();
      }

      // Rank badge
      const rankBg =
        row.rank === 1
          ? '#EA580C'
          : row.rank === 2
            ? '#D97706'
            : row.rank === 3
              ? '#B07C3C'
              : '#E2ECE6';
      const rankFg = row.rank <= 3 ? '#FFFFFF' : '#183526';
      const centerY = ry + Math.floor(rowStep / 2);

      ctx.fillStyle = rankBg;
      drawRoundedRect(ctx, padX + 26, centerY - 13, 28, 26, 6);
      ctx.fill();
      ctx.fillStyle = rankFg;
      ctx.font = '700 14px "Prompt", sans-serif';
      const rankStr = String(row.rank);
      const rw = ctx.measureText(rankStr).width;
      ctx.fillText(rankStr, padX + 26 + (28 - rw) / 2, centerY + 5);

      // Province + SSK name
      ctx.fillStyle = '#183526';
      ctx.font = '700 16px "IBM Plex Sans Thai", sans-serif';
      ctx.fillText(
        truncateTextToWidth(
          ctx,
          `${row.province} (${row.sskShortName})`,
          provColW - 46
        ),
        padX + 64,
        centerY + 6
      );

      const barX = padX + 34 + provColW;

      if (bundle.compareEnabled) {
        const barH = Math.min(18, Math.max(11, Math.floor((rowStep - 16) / 2)));
        const barAY = centerY - barH - 2;
        const barBY = centerY + 2;

        // Range A bar (dark DOAE green)
        const wA = row.countA > 0 ? Math.max(6, (row.countA / maxVal) * barMaxW) : 0;
        ctx.fillStyle = '#EEF3F0';
        drawRoundedRect(ctx, barX, barAY, barMaxW, barH, 4);
        ctx.fill();
        if (wA > 0) {
          ctx.fillStyle = row.rank === 1 ? '#124E2A' : '#1F6B3B';
          drawRoundedRect(ctx, barX, barAY, wA, barH, 4);
          ctx.fill();
        }

        // Range B bar (neutral slate/amber muted)
        const wB = row.countB > 0 ? Math.max(6, (row.countB / maxVal) * barMaxW) : 0;
        ctx.fillStyle = '#F1F5F9';
        drawRoundedRect(ctx, barX, barBY, barMaxW, barH, 4);
        ctx.fill();
        if (wB > 0) {
          ctx.fillStyle = '#CBD5E1';
          drawRoundedRect(ctx, barX, barBY, wB, barH, 4);
          ctx.fill();
        }

        // Right-side numbers + % change
        const textX = barX + barMaxW + 14;
        ctx.fillStyle = '#124E2A';
        ctx.font = '700 14.5px "IBM Plex Mono", "IBM Plex Sans Thai", sans-serif';
        ctx.fillText(
          `A: ${row.countA.toLocaleString('th-TH')}`,
          textX,
          barAY + barH - 2
        );

        ctx.fillStyle = '#64748B';
        ctx.font = '600 13px "IBM Plex Mono", "IBM Plex Sans Thai", sans-serif';
        ctx.fillText(
          `B: ${row.countB.toLocaleString('th-TH')}`,
          textX,
          barBY + barH - 1
        );

        // Delta % badge
        let pctLabel = '0.0%';
        let pctColor = '#475569';
        if (!row.hasPrevBaselineData) {
          pctLabel = row.diff > 0 ? `+${row.diff}` : '-';
          pctColor = row.diff > 0 ? '#B91C1C' : '#64748B';
        } else if (row.changePct === null) {
          pctLabel = '▲ ใหม่';
          pctColor = '#B91C1C';
        } else if (row.diff > 0) {
          pctLabel = `▲ +${row.changePct.toFixed(1)}%`;
          pctColor = '#B91C1C';
        } else if (row.diff < 0) {
          pctLabel = `▼ ${row.changePct.toFixed(1)}%`;
          pctColor = '#124E2A';
        }
        ctx.fillStyle = pctColor;
        ctx.font = '700 14.5px "IBM Plex Sans Thai", sans-serif';
        ctx.fillText(pctLabel, textX + 118, centerY + 5);
      } else {
        const barH = Math.min(24, Math.max(14, rowStep - 18));
        const barY = centerY - Math.floor(barH / 2);
        ctx.fillStyle = '#EEF3F0';
        drawRoundedRect(ctx, barX, barY, barMaxW, barH, 6);
        ctx.fill();

        const wA = row.countA > 0 ? Math.max(8, (row.countA / maxVal) * barMaxW) : 0;
        if (wA > 0) {
          ctx.fillStyle = row.rank === 1 ? '#EA580C' : '#124E2A';
          drawRoundedRect(ctx, barX, barY, wA, barH, 6);
          ctx.fill();
        }

        const textX = barX + barMaxW + 14;
        ctx.fillStyle = '#124E2A';
        ctx.font = '700 15.5px "IBM Plex Mono", "IBM Plex Sans Thai", sans-serif';
        ctx.fillText(
          `${row.countA.toLocaleString('th-TH')} จุด (${row.sharePct.toFixed(1)}%)`,
          textX,
          centerY + 5
        );
      }
    });
  }

  drawDoaeFooterBar(ctx, w, h, generatedAt, isWide);
}

/**
 * Renders the executive infographic onto an HTML5 Canvas at crisp 2x resolution
 * (1080x1350 -> 2160x2700 for 4:5 LINE, or 1600x900 -> 3200x1800 for 16:9 PowerPoint).
 */
export async function renderExecutiveInfographicToCanvas(
  canvas: HTMLCanvasElement,
  payload: ExecutiveInfographicPayload,
  ratio: InfographicAspectRatio
): Promise<void> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Fallback safely if font loading API rejects
    }
  }

  const isWide = ratio === '16:9';
  const logicalW = isWide ? 1600 : 1080;
  const logicalH = isWide ? 900 : 1350;
  const scale = 2;

  canvas.width = logicalW * scale;
  canvas.height = logicalH * scale;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.save();
  ctx.setTransform(scale, 0, 0, scale, 0, 0);

  if (payload.kind === 'province') {
    drawProvinceInfographic(
      ctx,
      logicalW,
      logicalH,
      payload.bundle,
      payload.generatedAt,
      isWide
    );
  } else {
    drawComparisonInfographic(
      ctx,
      logicalW,
      logicalH,
      payload.bundle,
      payload.generatedAt,
      isWide
    );
  }

  ctx.restore();
}
