import * as XLSX from 'xlsx';
import {
  SSK_OFFICES,
  isAgriRespArea,
  isAllowedAgriLandUseCode,
  normalizeProvinceName,
} from '../constants/sskMap';
import type { HotspotRecord } from '../types/hotspot';
import { formatThaiDateShort, THAI_MONTH_NAMES_SHORT } from './dateThai';

export type KpiRound = 'round1' | 'round2';
export type KpiCompareMode = 'full_round' | 'same_day_ytd';

export type KpiScoreCategory =
  | 'pending'
  | 'zero_both'
  | 'score_5'
  | 'score_4'
  | 'score_3'
  | 'score_2'
  | 'score_1'
  | 'increased';

export const FY70_START_DATE_BE = '2569-10-01';

export const KPI_PENDING_BANNER_TEXT =
  'ยังไม่พบข้อมูลปีงบประมาณ 2570 ในฐานข้อมูล (แสดงฐานปีงบ 2569 และโควตาเป้าหมายคะแนน 5 ล่วงหน้า — ยังไม่ประเมินคะแนน)';

export const KPI_AGRI_6_CLASSES_NOTE =
  'ประมวลผลข้อมูลพื้นที่รับผิดชอบเกษตร (รหัส 5) ครบทั้ง 6 ประเภทการใช้ที่ดิน (A101, A999, A202, A203, O000, F000)';

export interface KpiRoundMeta {
  id: KpiRound;
  roundNumber: 1 | 2;
  shortLabel: string;
  titleLabel: string;
  evaluationPeriodLabel: string;
  accumulationLabel: string;
  fy69Start: string; // YYYY-MM-DD (BE)
  fy69End: string;
  fy70Start: string;
  fy70End: string;
  submissionDeadlineNote: string;
}

export const KPI_ROUND_META: Record<KpiRound, KpiRoundMeta> = {
  round1: {
    id: 'round1',
    roundNumber: 1,
    shortLabel: 'รอบที่ 1',
    titleLabel: 'รอบที่ 1 (1 ต.ค. 69 – 31 มี.ค. 70)',
    evaluationPeriodLabel: 'รอบที่ 1: 1 ต.ค. 69 – 31 มี.ค. 70 (นับสะสม 1 ต.ค. 69 – 15 มี.ค. 70)',
    accumulationLabel: '1 ต.ค. 69 – 15 มี.ค. 70',
    fy69Start: '2568-10-01',
    fy69End: '2569-03-15',
    fy70Start: '2569-10-01',
    fy70End: '2570-03-15',
    submissionDeadlineNote:
      'กองวิจัยฯ สรุปผลคะแนนส่งให้กองการเจ้าหน้าที่ ภายในวันที่ 23 มี.ค. 70',
  },
  round2: {
    id: 'round2',
    roundNumber: 2,
    shortLabel: 'รอบที่ 2',
    titleLabel: 'รอบที่ 2 (1 เม.ย. – 30 ก.ย. 70)',
    evaluationPeriodLabel: 'รอบที่ 2: 1 เม.ย. – 30 ก.ย. 70 (นับสะสม 1 ต.ค. 69 – 15 ก.ย. 70)',
    accumulationLabel: '1 ต.ค. 69 – 15 ก.ย. 70',
    fy69Start: '2568-10-01',
    fy69End: '2569-09-15',
    fy70Start: '2569-10-01',
    fy70End: '2570-09-15',
    submissionDeadlineNote:
      'กองวิจัยฯ สรุปผลคะแนนส่งให้กองการเจ้าหน้าที่ ภายในวันที่ ....................................',
  },
};

export interface KpiCompareModeMeta {
  id: KpiCompareMode;
  label: string;
  shortLabel: string;
  description: string;
}

export const KPI_COMPARE_MODES: Record<KpiCompareMode, KpiCompareModeMeta> = {
  same_day_ytd: {
    id: 'same_day_ytd',
    label: 'เทียบช่วงวันเดียวกันถึงวันล่าสุด (YTD)',
    shortLabel: 'ช่วงวันเดียวกัน (YTD)',
    description:
      'ค่าเริ่มต้นแนะนำ: เปรียบเทียบสะสมตั้งแต่ 1 ต.ค. ถึงวันล่าสุดที่มีข้อมูลปีงบ 70 เทียบช่วงวันเดียวกันของปีงบ 69 เพื่อความเป็นธรรมระหว่างรอบ',
  },
  full_round: {
    id: 'full_round',
    label: 'เทียบสะสมเต็มรอบประเมิน',
    shortLabel: 'เต็มรอบ',
    description: 'เปรียบเทียบจำนวนจุดความร้อนสะสมเต็มช่วงเวลาตามกรอบรอบการประเมิน ปีงบ 70 เทียบฐานปีงบ 69',
  },
};

export interface KpiRubricItem {
  score: number;
  rangeLabel: string;
  description: string;
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
}

export const KPI_SCORE_RUBRIC: KpiRubricItem[] = [
  {
    score: 1,
    rangeLabel: 'ลดลง 0.00 – 2.49%',
    description: 'ลดลงน้อยกว่า 2.50% (รวมคงที่ 0.00%)',
    badgeBg: '#FEF2F2',
    badgeText: '#B91C1C',
    badgeBorder: '#FECACA',
  },
  {
    score: 2,
    rangeLabel: 'ลดลง 2.50 – 4.99%',
    description: 'ลดลงอยู่ในช่วง 2.50% ถึง 4.99%',
    badgeBg: '#FFF7ED',
    badgeText: '#C2410C',
    badgeBorder: '#FED7AA',
  },
  {
    score: 3,
    rangeLabel: 'ลดลง 5.00 – 7.49%',
    description: 'ลดลงอยู่ในช่วง 5.00% ถึง 7.49%',
    badgeBg: '#FEFCE8',
    badgeText: '#A16207',
    badgeBorder: '#FEF08A',
  },
  {
    score: 4,
    rangeLabel: 'ลดลง 7.50 – 10.00%',
    description: 'ลดลงอยู่ในช่วง 7.50% ถึง 10.00%',
    badgeBg: '#ECFDF5',
    badgeText: '#047857',
    badgeBorder: '#A7F3D0',
  },
  {
    score: 5,
    rangeLabel: 'ลดลงตั้งแต่ 10.01% ขึ้นไป',
    description: 'บรรลุเป้าหมายสูงสุด (รวมปลอดการเผาต่อเนื่อง 0 จุด)',
    badgeBg: '#EAF5EE',
    badgeText: '#124E2A',
    badgeBorder: '#88C588',
  },
];

export const KPI_THREE_MEASURES: { index: number; title: string; detail: string }[] = [
  {
    index: 1,
    title: 'การประชาสัมพันธ์สร้างการรับรู้และป้องปราม',
    detail: 'สื่อสารสร้างความเข้าใจแก่เกษตรกรและชุมชนเพื่อลดการเผาในพื้นที่เกษตรกรรม',
  },
  {
    index: 2,
    title: 'การตัดสิทธิความช่วยเหลือชดเชยภาครัฐ',
    detail: 'บังคับใช้มาตรการในเขตปฏิรูปที่ดิน นิคมสหกรณ์ และพื้นที่เกษตรทั่วไป',
  },
  {
    index: 3,
    title: 'การส่งเสริมการเกษตรที่ปลอดการเผา',
    detail: 'สนับสนุนเทคโนโลยีทดแทนการเผา การจัดการเศษวัสดุทางการเกษตร และเกษตรมูลค่าสูง',
  },
];

export interface KpiScoreEvaluation {
  isPending: boolean;
  diff: number | null; // current - base (negative = reduced, null when pending)
  changePct: number | null; // negative = reduced %, positive = increased %, null when pending or base=0 & current>0
  reductionPct: number | null; // positive = reduced %, negative = increased %, null when pending or base=0 & current>0
  score: number | null; // null (pending), 0 (increased), or 1..5
  category: KpiScoreCategory;
  statusLabel: string;
  quotaScore5: number; // max allowed FY70 hotspots to still achieve >= 10.01% reduction
}

export function computeQuotaScore5(baseCount: number): number {
  const safeBase = Math.max(0, Math.round(baseCount));
  return safeBase === 0 ? 0 : Math.floor(safeBase * 0.8999 + 1e-9);
}

/**
 * Returns a neutral pending evaluation when FY 2570 has 0 records nationwide,
 * keeping FY 2569 baseline and Score-5 quota visible for advance planning.
 */
export function buildPendingEvaluation(baseCount: number): KpiScoreEvaluation {
  return {
    isPending: true,
    diff: null,
    changePct: null,
    reductionPct: null,
    score: null,
    category: 'pending',
    statusLabel: 'รอข้อมูลปีงบ 70',
    quotaScore5: computeQuotaScore5(baseCount),
  };
}

/**
 * Evaluates official DOAE KPI 1.2.4 score (1–5) from FY 2569 baseline and FY 2570 cumulative count.
 * Exact official thresholds:
 * - Both 0: score 5 ("ปลอดการเผาต่อเนื่อง")
 * - Increased (current > base): score 0 ("เพิ่มขึ้น")
 * - Reduced 0.00% – 2.49%: score 1
 * - Reduced 2.50% – 4.99%: score 2
 * - Reduced 5.00% – 7.49%: score 3
 * - Reduced 7.50% – 10.00%: score 4
 * - Reduced >= 10.01%: score 5
 */
export function evaluateKpiScore(
  baseCount: number,
  currentCount: number
): KpiScoreEvaluation {
  const safeBase = Math.max(0, Math.round(baseCount));
  const safeCurrent = Math.max(0, Math.round(currentCount));
  const diff = safeCurrent - safeBase;
  const quotaScore5 = computeQuotaScore5(safeBase);

  if (safeBase === 0 && safeCurrent === 0) {
    return {
      isPending: false,
      diff: 0,
      changePct: 0,
      reductionPct: 0,
      score: 5,
      category: 'zero_both',
      statusLabel: 'ปลอดการเผาต่อเนื่อง',
      quotaScore5: 0,
    };
  }

  if (safeBase === 0 && safeCurrent > 0) {
    return {
      isPending: false,
      diff,
      changePct: null,
      reductionPct: null,
      score: 0,
      category: 'increased',
      statusLabel: 'เพิ่มขึ้น (เกินฐาน 0)',
      quotaScore5: 0,
    };
  }

  const rawReductionPct = ((safeBase - safeCurrent) / safeBase) * 100;
  // Round to 2 decimals for clean threshold classification matching official 0.01% rubric granularity
  const roundedReductionPct = Math.round(rawReductionPct * 100) / 100;
  const roundedChangePct = roundedReductionPct === 0 ? 0 : -roundedReductionPct;

  if (safeCurrent > safeBase) {
    return {
      isPending: false,
      diff,
      changePct: roundedChangePct,
      reductionPct: roundedReductionPct,
      score: 0,
      category: 'increased',
      statusLabel: 'เพิ่มขึ้น',
      quotaScore5,
    };
  }

  if (roundedReductionPct >= 10.01) {
    return {
      isPending: false,
      diff,
      changePct: roundedChangePct,
      reductionPct: roundedReductionPct,
      score: 5,
      category: 'score_5',
      statusLabel: 'ผ่านเกณฑ์คะแนน 5',
      quotaScore5,
    };
  }
  if (roundedReductionPct >= 7.5) {
    return {
      isPending: false,
      diff,
      changePct: roundedChangePct,
      reductionPct: roundedReductionPct,
      score: 4,
      category: 'score_4',
      statusLabel: 'ระดับคะแนน 4',
      quotaScore5,
    };
  }
  if (roundedReductionPct >= 5.0) {
    return {
      isPending: false,
      diff,
      changePct: roundedChangePct,
      reductionPct: roundedReductionPct,
      score: 3,
      category: 'score_3',
      statusLabel: 'ระดับคะแนน 3',
      quotaScore5,
    };
  }
  if (roundedReductionPct >= 2.5) {
    return {
      isPending: false,
      diff,
      changePct: roundedChangePct,
      reductionPct: roundedReductionPct,
      score: 2,
      category: 'score_2',
      statusLabel: 'ระดับคะแนน 2',
      quotaScore5,
    };
  }

  return {
    isPending: false,
    diff,
    changePct: roundedChangePct,
    reductionPct: roundedReductionPct,
    score: 1,
    category: 'score_1',
    statusLabel: 'ระดับคะแนน 1',
    quotaScore5,
  };
}

export interface KpiProvinceRow extends KpiScoreEvaluation {
  rank: number;
  province: string;
  sskId: number;
  sskShortName: string;
  sskName: string;
  baseCount: number;
  currentCount: number | null; // null when waiting for FY 2570 data
}

export interface KpiScoreDistribution {
  score5: number;
  score4: number;
  score3: number;
  score2: number;
  score1: number;
  increased: number;
  zeroBoth: number;
  pending: number;
}

export interface Kpi124Report {
  round: KpiRound;
  roundMeta: KpiRoundMeta;
  compareMode: KpiCompareMode;
  compareModeMeta: KpiCompareModeMeta;
  sskIds: number[];
  scopeLabel: string;
  effectiveFy69Start: string;
  effectiveFy69End: string;
  effectiveFy70Start: string;
  effectiveFy70End: string;
  hasFy70Data: boolean;
  nationwideFy70Count: number;
  latestFy70Date: string | null;
  rows: KpiProvinceRow[];
  totalBase: number;
  totalCurrent: number | null;
  overall: KpiScoreEvaluation;
  distribution: KpiScoreDistribution;
}

function shiftDateBeByYears(dateBE: string, deltaYears: number): string {
  const m = dateBE.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return dateBE;
  const nextYear = Number(m[1]) + deltaYears;
  return `${nextYear}-${m[2]}-${m[3]}`;
}

export interface ComputeKpi124Options {
  round: KpiRound;
  compareMode: KpiCompareMode;
  sskIds: number[];
}

export function computeKpi124Report(
  records: HotspotRecord[],
  options: ComputeKpi124Options
): Kpi124Report {
  const { round, compareMode, sskIds } = options;
  const roundMeta = KPI_ROUND_META[round];
  const compareModeMeta = KPI_COMPARE_MODES[compareMode];

  // Include all 6 land-use classes (A101, A999, A202, A203, O000, F000) inside agricultural responsibility area (respCode = 5)
  const agriRecords = records.filter(
    (r) =>
      isAgriRespArea(r.respCode, r.respArea) &&
      isAllowedAgriLandUseCode(r.landUseCode)
  );

  // Guard condition: count nationwide FY 2570 records (from 1 Oct 2569 onward)
  let nationwideFy70Count = 0;
  let latestFy70Date: string | null = null;
  for (const r of agriRecords) {
    if (!r.dateBE) continue;
    if (r.dateBE >= FY70_START_DATE_BE) {
      nationwideFy70Count += 1;
    }
    if (r.dateBE >= roundMeta.fy70Start && r.dateBE <= roundMeta.fy70End) {
      if (!latestFy70Date || r.dateBE > latestFy70Date) {
        latestFy70Date = r.dateBE;
      }
    }
  }

  const hasFy70Data = nationwideFy70Count > 0;

  // Effective comparison windows
  let effectiveFy69End = roundMeta.fy69End;
  let effectiveFy70End = roundMeta.fy70End;
  if (hasFy70Data && compareMode === 'same_day_ytd' && latestFy70Date) {
    effectiveFy70End = latestFy70Date;
    effectiveFy69End = shiftDateBeByYears(latestFy70Date, -1);
  }

  // Scope provinces from canonical 77-province SSK_OFFICES
  const activeSskOffices =
    sskIds.length > 0
      ? SSK_OFFICES.filter((office) => sskIds.includes(office.id))
      : SSK_OFFICES;

  const scopeLabel =
    sskIds.length === 0
      ? 'ทั้งประเทศ (77 จังหวัด · สสก. 1–6)'
      : activeSskOffices.map((o) => o.name).join(', ');

  const allowedProvinces = new Set<string>();
  const baseCounts = new Map<string, number>();
  const currentCounts = new Map<string, number>();

  for (const office of activeSskOffices) {
    for (const province of office.provinces) {
      allowedProvinces.add(province);
      baseCounts.set(province, 0);
      currentCounts.set(province, 0);
    }
  }

  for (const r of agriRecords) {
    if (!r.dateBE) continue;
    const prov = normalizeProvinceName(r.province);
    if (!allowedProvinces.has(prov)) continue;

    if (r.dateBE >= roundMeta.fy69Start && r.dateBE <= effectiveFy69End) {
      baseCounts.set(prov, (baseCounts.get(prov) ?? 0) + 1);
    } else if (
      hasFy70Data &&
      r.dateBE >= roundMeta.fy70Start &&
      r.dateBE <= effectiveFy70End
    ) {
      currentCounts.set(prov, (currentCounts.get(prov) ?? 0) + 1);
    }
  }

  const unsortedRows: Omit<KpiProvinceRow, 'rank'>[] = [];
  for (const office of activeSskOffices) {
    for (const province of office.provinces) {
      const baseCount = baseCounts.get(province) ?? 0;
      if (!hasFy70Data) {
        unsortedRows.push({
          province,
          sskId: office.id,
          sskShortName: office.shortName,
          sskName: office.name,
          baseCount,
          currentCount: null,
          ...buildPendingEvaluation(baseCount),
        });
      } else {
        const currentCount = currentCounts.get(province) ?? 0;
        const evalResult = evaluateKpiScore(baseCount, currentCount);
        unsortedRows.push({
          province,
          sskId: office.id,
          sskShortName: office.shortName,
          sskName: office.name,
          baseCount,
          currentCount,
          ...evalResult,
        });
      }
    }
  }

  // Sort:
  // - When pending (no FY 2570 data): highest FY 2569 baseline first, then Thai alphabetical
  // - When active (FY 2570 data present): highest score first, then largest reduction, then highest base, then Thai alphabetical
  unsortedRows.sort((a, b) => {
    if (!hasFy70Data) {
      if (b.baseCount !== a.baseCount) return b.baseCount - a.baseCount;
      return a.province.localeCompare(b.province, 'th');
    }
    const aScore = a.score ?? -1;
    const bScore = b.score ?? -1;
    if (bScore !== aScore) return bScore - aScore;
    const aPct = a.reductionPct ?? -9999;
    const bPct = b.reductionPct ?? -9999;
    if (bPct !== aPct) return bPct - aPct;
    if (b.baseCount !== a.baseCount) return b.baseCount - a.baseCount;
    return a.province.localeCompare(b.province, 'th');
  });

  const distribution: KpiScoreDistribution = {
    score5: 0,
    score4: 0,
    score3: 0,
    score2: 0,
    score1: 0,
    increased: 0,
    zeroBoth: 0,
    pending: 0,
  };

  let totalBase = 0;
  let totalCurrentAccum = 0;

  const rows: KpiProvinceRow[] = unsortedRows.map((row, index) => {
    totalBase += row.baseCount;
    if (row.currentCount !== null) {
      totalCurrentAccum += row.currentCount;
    }

    switch (row.category) {
      case 'pending':
        distribution.pending += 1;
        break;
      case 'score_5':
        distribution.score5 += 1;
        break;
      case 'score_4':
        distribution.score4 += 1;
        break;
      case 'score_3':
        distribution.score3 += 1;
        break;
      case 'score_2':
        distribution.score2 += 1;
        break;
      case 'score_1':
        distribution.score1 += 1;
        break;
      case 'increased':
        distribution.increased += 1;
        break;
      case 'zero_both':
        distribution.zeroBoth += 1;
        break;
    }

    return {
      ...row,
      rank: index + 1,
    };
  });

  const totalCurrent = hasFy70Data ? totalCurrentAccum : null;
  const overall = hasFy70Data
    ? evaluateKpiScore(totalBase, totalCurrentAccum)
    : buildPendingEvaluation(totalBase);

  return {
    round,
    roundMeta,
    compareMode,
    compareModeMeta,
    sskIds,
    scopeLabel,
    effectiveFy69Start: roundMeta.fy69Start,
    effectiveFy69End,
    effectiveFy70Start: roundMeta.fy70Start,
    effectiveFy70End,
    hasFy70Data,
    nationwideFy70Count,
    latestFy70Date,
    rows,
    totalBase,
    totalCurrent,
    overall,
    distribution,
  };
}

/**
 * Formats temporary document.title for Save-as-PDF filename, e.g.:
 * "สรุปผลตัวชี้วัด_1.2.4_รอบที่1_ปีงบ2570_25691222"
 */
export function buildKpi124PrintTitle(round: KpiRound, now = new Date()): string {
  const roundNum = KPI_ROUND_META[round].roundNumber;
  const yearBE = now.getFullYear() + 543;
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `สรุปผลตัวชี้วัด_1.2.4_รอบที่${roundNum}_ปีงบ2570_${yearBE}${month}${day}`;
}

export function formatThaiDateTimeNow(now = new Date()): string {
  const day = now.getDate();
  const month = THAI_MONTH_NAMES_SHORT[now.getMonth()] ?? '';
  const yearBE = now.getFullYear() + 543;
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${day} ${month} ${yearBE} เวลา ${hh}:${mm} น.`;
}

export function formatSignedDiff(diff: number | null): string {
  if (diff === null) return '-';
  if (diff > 0) return `+${diff.toLocaleString('th-TH')}`;
  if (diff < 0) return diff.toLocaleString('th-TH');
  return '0';
}

/**
 * Formats signed percentage change for the "เปลี่ยนแปลง (%)" column:
 * - pending -> "-"
 * - reduced 15.20% -> "-15.20%"
 * - increased 10.50% -> "+10.50%"
 * - unchanged / zero_both -> "0.00%"
 * - increased from base 0 -> "เกินฐาน 0"
 */
export function formatChangePctCell(
  changePct: number | null,
  category: KpiScoreCategory
): string {
  if (category === 'pending') return '-';
  if (category === 'zero_both') return '0.00%';
  if (changePct === null) return 'เกินฐาน 0';
  if (changePct > 0) return `+${changePct.toFixed(2)}%`;
  if (changePct < 0) return `${changePct.toFixed(2)}%`;
  return '0.00%';
}

/**
 * Formats human-readable summary percentage phrase for KPI cards.
 */
export function formatChangePctSummary(
  changePct: number | null,
  category: KpiScoreCategory
): string {
  if (category === 'pending') return 'รอข้อมูลปีงบ 70';
  if (category === 'zero_both') return '0.00% (ปลอดการเผาต่อเนื่อง)';
  if (changePct === null) return 'เพิ่มขึ้น (ฐาน 0)';
  if (changePct > 0) return `+${changePct.toFixed(2)}% (เพิ่มขึ้น)`;
  if (changePct < 0) return `${changePct.toFixed(2)}% (ลดลง ${Math.abs(changePct).toFixed(2)}%)`;
  return '0.00% (คงที่)';
}

export function formatCompareWindowText(report: Kpi124Report): string {
  const fy70Window = `${formatThaiDateShort(report.effectiveFy70Start)} – ${formatThaiDateShort(report.effectiveFy70End)}`;
  const fy69Window = `${formatThaiDateShort(report.effectiveFy69Start)} – ${formatThaiDateShort(report.effectiveFy69End)}`;
  if (!report.hasFy70Data) {
    return `ฐานปีงบ 69 (${fy69Window}) · รอข้อมูลปีงบ 70 (${fy70Window})`;
  }
  return `ปีงบ 70 (${fy70Window}) เทียบฐานปีงบ 69 (${fy69Window})`;
}

function escapeCsvCell(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function formatScoreForExport(score: number | null, category: KpiScoreCategory): string | number {
  if (category === 'pending' || score === null) return 'รอข้อมูล';
  if (score === 0) return 'ไม่ผ่าน (เพิ่มขึ้น)';
  return score;
}

export function exportKpi124Csv(report: Kpi124Report): void {
  const headers = [
    'ลำดับ',
    'จังหวัด / กทม.',
    'เขต สสก.',
    'ฐานปีงบ 69 (จุด)',
    'ผลปีงบ 70 (จุด)',
    'เปลี่ยนแปลง (จุด)',
    'เปลี่ยนแปลง (%)',
    'คะแนน (1-5)',
    'โควตาคะแนน 5 (จุด)',
    'สถานะ',
  ];

  const dataLines = report.rows.map((row) =>
    [
      row.rank,
      row.province,
      row.sskShortName,
      row.baseCount,
      row.currentCount === null ? '-' : row.currentCount,
      row.diff === null ? '-' : row.diff,
      formatChangePctCell(row.changePct, row.category),
      formatScoreForExport(row.score, row.category),
      row.quotaScore5,
      row.statusLabel,
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  const totalLine = [
    'รวมทั้งหมด',
    `${report.rows.length} จังหวัด`,
    report.scopeLabel,
    report.totalBase,
    report.totalCurrent === null ? '-' : report.totalCurrent,
    report.overall.diff === null ? '-' : report.overall.diff,
    formatChangePctCell(report.overall.changePct, report.overall.category),
    formatScoreForExport(report.overall.score, report.overall.category),
    report.overall.quotaScore5,
    report.overall.statusLabel,
  ]
    .map(escapeCsvCell)
    .join(',');

  const csvContent = `\uFEFF${[headers.map(escapeCsvCell).join(','), ...dataLines, totalLine].join('\r\n')}`;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  downloadBlob(blob, `${buildKpi124PrintTitle(report.round)}.csv`);
}

export function exportKpi124Excel(report: Kpi124Report): void {
  const wb = XLSX.utils.book_new();

  const tableRows = report.rows.map((row) => ({
    ลำดับ: row.rank,
    'จังหวัด / กทม.': row.province,
    'เขต สสก.': row.sskShortName,
    'ฐานปีงบ 69 (จุด)': row.baseCount,
    'ผลปีงบ 70 (จุด)': row.currentCount === null ? '-' : row.currentCount,
    'เปลี่ยนแปลง (จุด)': row.diff === null ? '-' : row.diff,
    'เปลี่ยนแปลง (%)': formatChangePctCell(row.changePct, row.category),
    'คะแนน (1-5)': formatScoreForExport(row.score, row.category),
    'โควตาคะแนน 5 (จุด)': row.quotaScore5,
    สถานะ: row.statusLabel,
  }));

  tableRows.push({
    ลำดับ: 0,
    'จังหวัด / กทม.': `รวมทั้งหมด (${report.rows.length} จังหวัด)`,
    'เขต สสก.': report.scopeLabel,
    'ฐานปีงบ 69 (จุด)': report.totalBase,
    'ผลปีงบ 70 (จุด)': report.totalCurrent === null ? '-' : report.totalCurrent,
    'เปลี่ยนแปลง (จุด)': report.overall.diff === null ? '-' : report.overall.diff,
    'เปลี่ยนแปลง (%)': formatChangePctCell(report.overall.changePct, report.overall.category),
    'คะแนน (1-5)': formatScoreForExport(report.overall.score, report.overall.category),
    'โควตาคะแนน 5 (จุด)': report.overall.quotaScore5,
    สถานะ: report.overall.statusLabel,
  });

  const wsScores = XLSX.utils.json_to_sheet(tableRows);
  XLSX.utils.book_append_sheet(wb, wsScores, 'สรุปคะแนน_1.2.4');

  const summaryRows = [
    { รายการ: 'ตัวชี้วัด', รายละเอียด: 'ตัวชี้วัด 1.2.4 ร้อยละที่ลดลงของจำนวนจุดความร้อน (Hotspot) ในพื้นที่เกษตรกรรม' },
    { รายการ: 'กรอบการประเมิน', รายละเอียด: 'กรอบตัวชี้วัดของเกษตรจังหวัด และเกษตรกรุงเทพมหานคร ประจำปีงบประมาณ พ.ศ. 2570' },
    { รายการ: 'รอบการประเมิน', รายละเอียด: report.roundMeta.evaluationPeriodLabel },
    { รายการ: 'โหมดเปรียบเทียบ', รายละเอียด: report.compareModeMeta.label },
    { รายการ: 'ช่วงเวลาที่เปรียบเทียบ', รายละเอียด: formatCompareWindowText(report) },
    { รายการ: 'ขอบเขตพื้นที่', รายละเอียด: report.scopeLabel },
    { รายการ: 'สถานะข้อมูลปีงบ 2570', รายละเอียด: report.hasFy70Data ? `มีข้อมูลแล้ว (${report.nationwideFy70Count.toLocaleString('th-TH')} จุดทั่วประเทศ)` : KPI_PENDING_BANNER_TEXT },
    { รายการ: 'ฐานปีงบ 2569 (จุด)', รายละเอียด: report.totalBase },
    { รายการ: 'ผลสะสมปีงบ 2570 (จุด)', รายละเอียด: report.totalCurrent === null ? '-' : report.totalCurrent },
    { รายการ: 'เปลี่ยนแปลง (จุด)', รายละเอียด: report.overall.diff === null ? '-' : report.overall.diff },
    {
      รายการ: 'เปลี่ยนแปลง (%)',
      รายละเอียด: formatChangePctSummary(report.overall.changePct, report.overall.category),
    },
    {
      รายการ: 'ระดับคะแนนภาพรวม',
      รายละเอียด:
        report.overall.category === 'pending'
          ? 'รอข้อมูลปีงบ 70'
          : report.overall.score === 0
            ? 'เพิ่มขึ้น'
            : `คะแนน ${report.overall.score}`,
    },
    { รายการ: 'หน่วยงานตรวจสอบหลักฐาน', รายละเอียด: 'กพร.' },
    { รายการ: 'กำหนดส่งผลให้กองการเจ้าหน้าที่', รายละเอียด: report.roundMeta.submissionDeadlineNote },
  ];
  const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
  XLSX.utils.book_append_sheet(wb, wsSummary, 'ภาพรวมและเกณฑ์');

  XLSX.writeFile(wb, `${buildKpi124PrintTitle(report.round)}.xlsx`);
}
