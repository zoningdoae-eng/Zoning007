import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowUpDown,
  Award,
  BookOpen,
  ChevronDown,
  Download,
  FileSpreadsheet,
  FileText,
  Printer,
  Search,
} from 'lucide-react';
import { SSK_OFFICES, getLandUseDisplayLabel } from '../constants/sskMap';
import type { HotspotRecord } from '../types/hotspot';
import {
  buildKpi124PrintTitle,
  computeKpi124Report,
  exportKpi124Csv,
  exportKpi124Excel,
  formatChangePctCell,
  formatChangePctSummary,
  formatCompareWindowText,
  formatSignedDiff,
  KPI_COMPARE_MODES,
  KPI_PENDING_BANNER_TEXT,
  KPI_ROUND_META,
  KPI_SCORE_RUBRIC,
  KPI_THREE_MEASURES,
  type KpiCompareMode,
  type KpiRound,
  type KpiScoreCategory,
} from '../utils/kpi124';
import { Kpi124PrintReport } from './Kpi124PrintReport';

interface TabKpi124Props {
  records: HotspotRecord[];
  selectedSskIds: number[];
  onChangeSskIds: (sskIds: number[]) => void;
  hideLowConfidence: boolean;
  landUseCode: string;
}

type SortKey =
  | 'rank'
  | 'province'
  | 'sskId'
  | 'baseCount'
  | 'currentCount'
  | 'diff'
  | 'changePct'
  | 'score'
  | 'quotaScore5';

const PAGE_SIZE = 20;

function getScoreBadgeClasses(category: KpiScoreCategory): {
  bg: string;
  text: string;
  border: string;
  shortLabel: string;
} {
  switch (category) {
    case 'pending':
      return {
        bg: '#F1F5F9',
        text: '#475569',
        border: '#CBD5E1',
        shortLabel: 'รอข้อมูล',
      };
    case 'zero_both':
      return {
        bg: '#E0F2FE',
        text: '#0369A1',
        border: '#7DD3FC',
        shortLabel: '5 · ปลอดเผา',
      };
    case 'score_5':
      return {
        bg: '#EAF5EE',
        text: '#124E2A',
        border: '#88C588',
        shortLabel: 'คะแนน 5',
      };
    case 'score_4':
      return {
        bg: '#ECFDF5',
        text: '#047857',
        border: '#A7F3D0',
        shortLabel: 'คะแนน 4',
      };
    case 'score_3':
      return {
        bg: '#FEFCE8',
        text: '#A16207',
        border: '#FDE047',
        shortLabel: 'คะแนน 3',
      };
    case 'score_2':
      return {
        bg: '#FFF7ED',
        text: '#C2410C',
        border: '#FDBA74',
        shortLabel: 'คะแนน 2',
      };
    case 'score_1':
      return {
        bg: '#FEF2F2',
        text: '#B91C1C',
        border: '#FCA5A5',
        shortLabel: 'คะแนน 1',
      };
    case 'increased':
    default:
      return {
        bg: '#FEE2E2',
        text: '#991B1B',
        border: '#F87171',
        shortLabel: 'เพิ่มขึ้น',
      };
  }
}

export function TabKpi124({
  records,
  selectedSskIds,
  onChangeSskIds,
  hideLowConfidence,
  landUseCode,
}: TabKpi124Props) {
  const [round, setRound] = useState<KpiRound>('round1');
  // Default to same_day_ytd so mid-round evaluations compare fair date cutoffs automatically once FY 2570 data arrives
  const [compareMode, setCompareMode] = useState<KpiCompareMode>('same_day_ytd');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('rank');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);
  const [showAllRows, setShowAllRows] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [processedAt, setProcessedAt] = useState<Date>(() => new Date());

  const exportMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (
        exportMenuRef.current &&
        !exportMenuRef.current.contains(e.target as Node)
      ) {
        setExportMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const report = useMemo(
    () =>
      computeKpi124Report(records, {
        round,
        compareMode,
        sskIds: selectedSskIds,
      }),
    [records, round, compareMode, selectedSskIds]
  );

  // Reset pagination when filters/round/search change
  useEffect(() => {
    setPage(1);
  }, [round, compareMode, selectedSskIds, searchQuery, showAllRows]);

  const displayedRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = q
      ? report.rows.filter(
          (r) =>
            r.province.toLowerCase().includes(q) ||
            r.sskName.toLowerCase().includes(q) ||
            r.statusLabel.toLowerCase().includes(q)
        )
      : report.rows;

    const sorted = [...filtered].sort((a, b) => {
      const dir = sortDir === 'asc' ? 1 : -1;
      switch (sortKey) {
        case 'rank':
          return (a.rank - b.rank) * dir;
        case 'province':
          return a.province.localeCompare(b.province, 'th') * dir;
        case 'sskId':
          return (a.sskId - b.sskId) * dir;
        case 'baseCount':
          return (a.baseCount - b.baseCount) * dir;
        case 'currentCount': {
          const av = a.currentCount ?? -1;
          const bv = b.currentCount ?? -1;
          return (av - bv) * dir;
        }
        case 'diff': {
          const av = a.diff ?? 999999;
          const bv = b.diff ?? 999999;
          return (av - bv) * dir;
        }
        case 'changePct': {
          const av = a.changePct ?? 999999;
          const bv = b.changePct ?? 999999;
          return (av - bv) * dir;
        }
        case 'score': {
          const av = a.score ?? -1;
          const bv = b.score ?? -1;
          return (av - bv) * dir;
        }
        case 'quotaScore5':
          return (a.quotaScore5 - b.quotaScore5) * dir;
      }
    });

    return sorted;
  }, [report.rows, searchQuery, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(displayedRows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedRows = showAllRows
    ? displayedRows
    : displayedRows.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(
        key === 'province' || key === 'rank' || key === 'sskId' || key === 'changePct'
          ? 'asc'
          : 'desc'
      );
    }
  };

  const handlePrintPdf = () => {
    const now = new Date();
    setProcessedAt(now);
    const originalTitle = document.title;
    const printTitle = buildKpi124PrintTitle(round, now);
    document.title = printTitle;

    let restored = false;
    const restoreTitle = () => {
      if (restored) return;
      restored = true;
      document.title = originalTitle;
      window.removeEventListener('afterprint', restoreTitle);
    };

    window.addEventListener('afterprint', restoreTitle);

    window.requestAnimationFrame(() => {
      window.print();
      window.setTimeout(restoreTitle, 1500);
    });
  };

  const overallBadge = getScoreBadgeClasses(report.overall.category);
  const landUseFilterLabel = landUseCode
    ? `${getLandUseDisplayLabel(landUseCode)} (${landUseCode})`
    : undefined;

  return (
    <>
      {/* Interactive Screen UI (Hidden automatically during @media print) */}
      <div className="space-y-4 kpi124-screen-only">
        {/* Top Control & Action Banner */}
        <section className="doae-card p-4 sm:p-5 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#347638]">
                <Award className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>กรอบตัวชี้วัดเกษตรจังหวัด และเกษตรกรุงเทพมหานคร · ปีงบประมาณ พ.ศ. 2570</span>
              </div>
              <h2 className="font-display text-base sm:text-lg font-bold text-[#183526] mt-1">
                ตัวชี้วัด 1.2.4 ร้อยละที่ลดลงของจำนวนจุดความร้อน (Hotspot) ในพื้นที่เกษตรกรรม
              </h2>
              <p className="text-xs text-[#52606D] mt-0.5">
                {formatCompareWindowText(report)} · หน่วยงานตรวจสอบหลักฐาน: กพร.
              </p>
            </div>

            {/* Action Buttons: Export CSV/Excel + Print / Save PDF */}
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {/* Export Score Table Dropdown (CSV/Excel) */}
              <div className="relative" ref={exportMenuRef}>
                <button
                  type="button"
                  data-testid="kpi124-export-btn"
                  onClick={() => setExportMenuOpen((o) => !o)}
                  aria-expanded={exportMenuOpen}
                  aria-haspopup="menu"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-white hover:bg-[#EAF5EE]/70 text-[#183526] border border-[#CBD5E1] shadow-2xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-4 h-4 text-[#347638]" aria-hidden="true" />
                  <span>ส่งออกตารางคะแนน (CSV/Excel)</span>
                  <ChevronDown className="w-3.5 h-3.5 text-[#52606D]" aria-hidden="true" />
                </button>

                {exportMenuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-1.5 w-60 rounded-xl bg-white text-[#183526] shadow-xl border border-[#E2E8E4] py-1.5 z-40"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setExportMenuOpen(false);
                        exportKpi124Csv(report);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-left text-xs sm:text-sm hover:bg-[#EAF5EE]/60 cursor-pointer"
                    >
                      <FileText className="w-4 h-4 text-[#347638] shrink-0" />
                      <div>
                        <div className="font-semibold">ส่งออก CSV (.csv)</div>
                        <div className="text-[11px] text-[#52606D]">
                          UTF-8 BOM รองรับภาษาไทย
                        </div>
                      </div>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setExportMenuOpen(false);
                        exportKpi124Excel(report);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-left text-xs sm:text-sm hover:bg-[#EAF5EE]/60 cursor-pointer"
                    >
                      <FileSpreadsheet className="w-4 h-4 text-[#15532E] shrink-0" />
                      <div>
                        <div className="font-semibold">ส่งออก Excel (.xlsx)</div>
                        <div className="text-[11px] text-[#52606D]">
                          ตารางคะแนน + สรุปภาพรวม
                        </div>
                      </div>
                    </button>
                  </div>
                )}
              </div>

              {/* Print / Save PDF Button (DOAE Dark Forest Green Theme) */}
              <button
                type="button"
                data-testid="kpi124-print-pdf-btn"
                onClick={handlePrintPdf}
                title="พิมพ์หรือบันทึกไฟล์ PDF รายงานสรุปผลตัวชี้วัด 1.2.4 (ขนาด A4 พร้อมช่องลงนาม)"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-[#124E2A] hover:bg-[#15532E] active:bg-[#0E3F22] text-white shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Printer className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>พิมพ์ / บันทึก PDF</span>
              </button>
            </div>
          </div>

          {/* Round, Compare Mode, and SSK Scope Controls */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 pt-3 border-t border-[#E2E8E4]">
            {/* Evaluation Round */}
            <div className="lg:col-span-5">
              <div className="text-[11px] font-semibold text-[#52606D] mb-1.5">
                รอบการประเมิน ปีงบประมาณ พ.ศ. 2570
              </div>
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#F1F5F3] border border-[#E2E8E4]">
                {(['round1', 'round2'] as KpiRound[]).map((r) => {
                  const meta = KPI_ROUND_META[r];
                  const active = round === r;
                  return (
                    <button
                      key={r}
                      type="button"
                      data-testid={`kpi124-round-${r}`}
                      aria-pressed={active}
                      onClick={() => setRound(r)}
                      className={`px-2.5 py-2 rounded-lg text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#124E2A] text-white shadow-xs'
                          : 'text-[#334155] hover:bg-white/80'
                      }`}
                    >
                      <div className="text-xs font-bold leading-tight">
                        {meta.shortLabel}
                      </div>
                      <div
                        className={`text-[10.5px] leading-tight mt-0.5 ${
                          active ? 'text-[#E8F5EC]' : 'text-[#52606D]'
                        }`}
                      >
                        สะสม {meta.accumulationLabel}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Compare Mode (YTD first as recommended default) */}
            <div className="lg:col-span-4">
              <div className="text-[11px] font-semibold text-[#52606D] mb-1.5">
                โหมดการเปรียบเทียบ
              </div>
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#F1F5F3] border border-[#E2E8E4]">
                {(['same_day_ytd', 'full_round'] as KpiCompareMode[]).map((mode) => {
                  const meta = KPI_COMPARE_MODES[mode];
                  const active = compareMode === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      data-testid={`kpi124-compare-${mode}`}
                      aria-pressed={active}
                      onClick={() => setCompareMode(mode)}
                      className={`px-2.5 py-2 rounded-lg text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-white text-[#124E2A] font-bold shadow-xs border border-[#CFE2D5]'
                          : 'text-[#52606D] hover:bg-white/70'
                      }`}
                    >
                      <div className="text-xs font-semibold leading-tight">
                        {meta.shortLabel}
                      </div>
                      <div className="text-[10px] text-[#52606D] leading-tight mt-0.5 truncate">
                        {mode === 'same_day_ytd'
                          ? 'แนะนำระหว่างรอบประเมิน'
                          : 'เต็มช่วงรอบประเมิน'}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* SSK Scope Quick Dropdown */}
            <div className="lg:col-span-3">
              <label
                htmlFor="kpi124-ssk-select"
                className="block text-[11px] font-semibold text-[#52606D] mb-1.5"
              >
                ขอบเขตพื้นที่ (เขต สสก. 1–6)
              </label>
              <select
                id="kpi124-ssk-select"
                value={selectedSskIds.length === 1 ? String(selectedSskIds[0]) : 'all'}
                onChange={(e) => {
                  const val = e.target.value;
                  onChangeSskIds(val === 'all' ? [] : [Number(val)]);
                }}
                className="w-full h-[50px] px-3 rounded-xl bg-white border border-[#CBD5E1] text-xs sm:text-sm font-medium text-[#183526] focus:outline-none focus:ring-2 focus:ring-[#459E51]/30 focus:border-[#459E51]"
              >
                <option value="all">ทั้งประเทศ (77 จังหวัด · สสก. 1–6)</option>
                {SSK_OFFICES.map((office) => (
                  <option key={office.id} value={office.id}>
                    {office.name} ({office.provinces.length} จังหวัด)
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        {/* KPI Summary Cards */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="doae-card p-4">
            <div className="text-xs font-medium text-[#52606D]">ฐานปีงบประมาณ 2569</div>
            <div className="font-display text-2xl font-bold text-[#183526] tabular-nums mt-1">
              {report.totalBase.toLocaleString('th-TH')}{' '}
              <span className="text-xs font-medium text-[#52606D]">จุด</span>
            </div>
            <div className="text-[11px] text-[#52606D] mt-1">
              ขอบเขต: {report.scopeLabel}
            </div>
          </div>

          <div className="doae-card p-4">
            <div className="text-xs font-medium text-[#52606D]">ผลสะสมปีงบประมาณ 2570</div>
            <div className="font-display text-2xl font-bold text-[#124E2A] tabular-nums mt-1">
              {report.totalCurrent === null ? (
                <span className="text-[#64748B]">-</span>
              ) : (
                <>
                  {report.totalCurrent.toLocaleString('th-TH')}{' '}
                  <span className="text-xs font-medium text-[#52606D]">จุด</span>
                </>
              )}
            </div>
            <div className="text-[11px] text-[#52606D] mt-1">
              โควตาคะแนน 5 รวม:{' '}
              <strong className="text-[#183526] tabular-nums">
                {report.overall.quotaScore5.toLocaleString('th-TH')} จุด
              </strong>
            </div>
          </div>

          <div className="doae-card p-4">
            <div className="text-xs font-medium text-[#52606D]">เปลี่ยนแปลง (จุด และ %)</div>
            <div
              className={`font-display text-2xl font-bold tabular-nums mt-1 ${
                report.overall.category === 'pending'
                  ? 'text-[#64748B]'
                  : report.overall.category === 'increased'
                    ? 'text-[#B91C1C]'
                    : 'text-[#124E2A]'
              }`}
            >
              {report.overall.diff === null ? (
                '-'
              ) : (
                <>
                  {formatSignedDiff(report.overall.diff)}{' '}
                  <span className="text-xs font-medium text-[#52606D]">จุด</span>
                </>
              )}
            </div>
            <div
              className={`text-xs font-semibold tabular-nums mt-1 ${
                report.overall.category === 'pending'
                  ? 'text-[#64748B]'
                  : report.overall.category === 'increased'
                    ? 'text-[#B91C1C]'
                    : 'text-[#347638]'
              }`}
            >
              {formatChangePctSummary(
                report.overall.changePct,
                report.overall.category
              )}
            </div>
          </div>

          <div className="doae-card p-4 flex flex-col justify-between">
            <div className="text-xs font-medium text-[#52606D]">ระดับคะแนนภาพรวม</div>
            <div className="flex items-center justify-between gap-2 mt-1.5">
              <div
                className={`font-display text-lg font-bold ${
                  report.overall.category === 'pending'
                    ? 'text-[#475569]'
                    : 'text-[#183526]'
                }`}
              >
                {report.overall.statusLabel}
              </div>
              <span
                className="inline-flex items-center px-2.5 py-1 rounded-lg border text-xs font-bold tabular-nums whitespace-nowrap shrink-0"
                style={{
                  backgroundColor: overallBadge.bg,
                  color: overallBadge.text,
                  borderColor: overallBadge.border,
                }}
              >
                {overallBadge.shortLabel}
              </span>
            </div>
            <div className="text-[11px] text-[#52606D] mt-1">
              {report.roundMeta.shortLabel} · {report.compareModeMeta.shortLabel}
            </div>
          </div>
        </section>

        {/* 7-Category Score Distribution Bar */}
        <section className="doae-card p-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 mb-3">
            <h3 className="font-display text-sm font-bold text-[#183526]">
              สรุปจำนวนจังหวัดแยกตามระดับคะแนนตัวชี้วัด 1.2.4
            </h3>
            <span className="text-xs text-[#52606D] tabular-nums">
              {report.hasFy70Data
                ? `รวมทั้งหมด ${report.rows.length} จังหวัดในขอบเขตที่เลือก`
                : `รอข้อมูลปีงบ 70 (ยังไม่ประเมินคะแนน · ${report.rows.length} จังหวัด)`}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
            {[
              {
                label: 'คะแนน 5',
                sub: 'ลดลง ≥ 10.01%',
                count: report.distribution.score5,
                bg: '#EAF5EE',
                text: '#124E2A',
                border: '#88C588',
              },
              {
                label: 'คะแนน 4',
                sub: '7.50 – 10.00%',
                count: report.distribution.score4,
                bg: '#ECFDF5',
                text: '#047857',
                border: '#A7F3D0',
              },
              {
                label: 'คะแนน 3',
                sub: '5.00 – 7.49%',
                count: report.distribution.score3,
                bg: '#FEFCE8',
                text: '#A16207',
                border: '#FDE047',
              },
              {
                label: 'คะแนน 2',
                sub: '2.50 – 4.99%',
                count: report.distribution.score2,
                bg: '#FFF7ED',
                text: '#C2410C',
                border: '#FDBA74',
              },
              {
                label: 'คะแนน 1',
                sub: '0.00 – 2.49%',
                count: report.distribution.score1,
                bg: '#FEF2F2',
                text: '#B91C1C',
                border: '#FCA5A5',
              },
              {
                label: 'เพิ่มขึ้น',
                sub: 'เกินฐานปีงบ 69',
                count: report.distribution.increased,
                bg: '#FEE2E2',
                text: '#991B1B',
                border: '#F87171',
              },
              {
                label: 'ปลอดการเผาต่อเนื่อง',
                sub: '0 จุดทั้ง 2 ปี',
                count: report.distribution.zeroBoth,
                bg: '#E0F2FE',
                text: '#0369A1',
                border: '#7DD3FC',
              },
            ].map((item) => (
              <div
                key={item.label}
                className={`rounded-xl border px-3 py-2.5 flex flex-col justify-between ${
                  !report.hasFy70Data ? 'opacity-70' : ''
                }`}
                style={{
                  backgroundColor: item.bg,
                  borderColor: item.border,
                  color: item.text,
                }}
              >
                <div className="text-xs font-bold leading-snug">{item.label}</div>
                <div className="text-xl font-bold tabular-nums mt-1">
                  {item.count}{' '}
                  <span className="text-[11px] font-medium opacity-80">จังหวัด</span>
                </div>
                <div className="text-[10.5px] opacity-85 mt-0.5 tabular-nums">
                  {item.sub}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Prominent Guard Alert Banner Directly Above Provincial Table when FY 2570 = 0 */}
        {!report.hasFy70Data && (
          <div
            role="status"
            data-testid="kpi124-pending-banner"
            className="flex items-start gap-3 px-4 py-3 rounded-2xl bg-[#FFFBEB] border border-[#F59E0B]/60 text-[#92400E] shadow-2xs"
          >
            <AlertCircle
              className="w-5 h-5 shrink-0 mt-0.5 text-[#D97706]"
              aria-hidden="true"
            />
            <div className="text-xs sm:text-sm leading-relaxed">
              <div className="font-bold text-[#78350F]">
                {KPI_PENDING_BANNER_TEXT}
              </div>
              <div className="text-[11.5px] text-[#92400E]/90 mt-0.5">
                ทันทีที่มีข้อมูลจุดความร้อนปีงบประมาณ 2570 (ตั้งแต่ 1 ต.ค. 2569 เป็นต้นไป) เข้าระบบอย่างน้อย 1 จุด
                ตารางจะคำนวณผลคะแนน 1–5 อัตโนมัติด้วยโหมดเทียบช่วงวันเดียวกัน (YTD) เพื่อความเป็นธรรมระหว่างรอบประเมิน
              </div>
            </div>
          </div>
        )}

        {/* Provincial Scoring Table */}
        <section className="doae-card overflow-hidden">
          <div className="p-4 border-b border-[#E2E8E4] flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div>
              <h3 className="font-display text-sm sm:text-base font-bold text-[#183526]">
                ตารางสรุปผลคะแนนตัวชี้วัด 1.2.4 รายจังหวัด (กษจ. / สกท.)
              </h3>
              <p className="text-xs text-[#52606D] mt-0.5 tabular-nums">
                แสดง {displayedRows.length} จังหวัด · เครื่องหมายลบ (-) หมายถึงลดลงจากฐานปีงบ 69 และเครื่องหมายบวก (+) หมายถึงเพิ่มขึ้น
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search
                  className="w-3.5 h-3.5 text-[#52606D] absolute left-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ค้นหาจังหวัด / เขต สสก. ..."
                  aria-label="ค้นหาจังหวัดในตารางคะแนนตัวชี้วัด 1.2.4"
                  className="pl-8 pr-3 py-1.5 rounded-xl border border-[#CBD5E1] text-xs text-[#183526] bg-white w-52 focus:outline-none focus:ring-2 focus:ring-[#459E51]/30 focus:border-[#459E51]"
                />
              </div>

              <button
                type="button"
                onClick={() => setShowAllRows((prev) => !prev)}
                className="px-3 py-1.5 rounded-xl border border-[#CBD5E1] text-xs font-semibold text-[#183526] bg-white hover:bg-[#EAF5EE]/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {showAllRows
                  ? `แบ่งหน้า (${PAGE_SIZE} แถว)`
                  : `แสดงทั้งหมด (${displayedRows.length} จังหวัด)`}
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse" data-testid="kpi124-screen-table">
              <thead>
                <tr className="bg-[#F4F8F5] text-[#183526] border-b border-[#E2E8E4]">
                  {(
                    [
                      { key: 'rank', label: 'ลำดับ', align: 'center' },
                      { key: 'province', label: 'จังหวัด / กทม.', align: 'left' },
                      { key: 'sskId', label: 'เขต สสก.', align: 'center' },
                      { key: 'baseCount', label: 'ฐานปีงบ 69 (จุด)', align: 'right' },
                      { key: 'currentCount', label: 'ผลปีงบ 70 (จุด)', align: 'right' },
                      { key: 'diff', label: 'เปลี่ยนแปลง (จุด)', align: 'right' },
                      { key: 'changePct', label: 'เปลี่ยนแปลง (%)', align: 'right' },
                      { key: 'score', label: 'คะแนน (1–5)', align: 'center' },
                      { key: 'quotaScore5', label: 'โควตาคะแนน 5 (จุด)', align: 'right' },
                    ] as { key: SortKey; label: string; align: 'left' | 'center' | 'right' }[]
                  ).map((col) => (
                    <th
                      key={col.key}
                      className={`px-3 py-2.5 font-semibold whitespace-nowrap ${
                        col.align === 'right'
                          ? 'text-right'
                          : col.align === 'center'
                            ? 'text-center'
                            : 'text-left'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => toggleSort(col.key)}
                        className="inline-flex items-center gap-1 hover:text-[#124E2A] cursor-pointer"
                      >
                        <span>{col.label}</span>
                        <ArrowUpDown className="w-3 h-3 opacity-60" aria-hidden="true" />
                      </button>
                    </th>
                  ))}
                  <th className="px-3 py-2.5 font-semibold text-left whitespace-nowrap">
                    สถานะ
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8E4]">
                {pagedRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={10}
                      className="px-4 py-10 text-center text-sm text-[#52606D]"
                    >
                      ไม่พบจังหวัดที่ตรงกับคำค้นหา "{searchQuery}"
                    </td>
                  </tr>
                ) : (
                  pagedRows.map((row) => {
                    const badge = getScoreBadgeClasses(row.category);
                    return (
                      <tr
                        key={row.province}
                        className="hover:bg-[#F8FAF9] transition-colors"
                      >
                        <td className="px-3 py-2.5 text-center tabular-nums text-[#52606D]">
                          {row.rank}
                        </td>
                        <td className="px-3 py-2.5 font-semibold text-[#183526] whitespace-nowrap">
                          {row.province}
                        </td>
                        <td className="px-3 py-2.5 text-center text-[#334155] whitespace-nowrap">
                          {row.sskShortName}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums font-medium text-[#183526]">
                          {row.baseCount.toLocaleString('th-TH')}
                        </td>
                        <td
                          className={`px-3 py-2.5 text-right tabular-nums ${
                            row.currentCount === null
                              ? 'text-[#64748B]'
                              : 'font-semibold text-[#124E2A]'
                          }`}
                        >
                          {row.currentCount === null
                            ? '-'
                            : row.currentCount.toLocaleString('th-TH')}
                        </td>
                        <td
                          className={`px-3 py-2.5 text-right tabular-nums font-medium ${
                            row.diff === null
                              ? 'text-[#64748B]'
                              : row.diff > 0
                                ? 'text-[#B91C1C]'
                                : row.diff < 0
                                  ? 'text-[#124E2A]'
                                  : 'text-[#52606D]'
                          }`}
                        >
                          {formatSignedDiff(row.diff)}
                        </td>
                        <td
                          className={`px-3 py-2.5 text-right tabular-nums font-semibold ${
                            row.category === 'pending'
                              ? 'text-[#64748B] font-normal'
                              : row.category === 'increased'
                                ? 'text-[#B91C1C]'
                                : 'text-[#124E2A]'
                          }`}
                        >
                          {formatChangePctCell(row.changePct, row.category)}
                        </td>
                        <td className="px-3 py-2 text-center whitespace-nowrap">
                          <span
                            className="inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-bold tabular-nums"
                            style={{
                              backgroundColor: badge.bg,
                              color: badge.text,
                              borderColor: badge.border,
                            }}
                          >
                            {badge.shortLabel}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums font-medium text-[#124E2A]">
                          {row.quotaScore5.toLocaleString('th-TH')}
                        </td>
                        <td
                          className={`px-3 py-2.5 whitespace-nowrap ${
                            row.category === 'pending'
                              ? 'text-[#64748B]'
                              : 'text-[#334155]'
                          }`}
                        >
                          {row.statusLabel}
                        </td>
                      </tr>
                    );
                  })
                )}

                {/* Summary Total Row */}
                <tr className="bg-[#EAF5EE] font-bold text-[#124E2A] border-t-2 border-[#88C588]">
                  <td colSpan={3} className="px-3 py-2.5 text-center">
                    รวมทั้งหมด ({report.rows.length} จังหวัด)
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums">
                    {report.totalBase.toLocaleString('th-TH')}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums">
                    {report.totalCurrent === null
                      ? '-'
                      : report.totalCurrent.toLocaleString('th-TH')}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums">
                    {formatSignedDiff(report.overall.diff)}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums">
                    {formatChangePctCell(
                      report.overall.changePct,
                      report.overall.category
                    )}
                  </td>
                  <td className="px-3 py-2 text-center whitespace-nowrap">
                    <span
                      className="inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-bold tabular-nums"
                      style={{
                        backgroundColor: overallBadge.bg,
                        color: overallBadge.text,
                        borderColor: overallBadge.border,
                      }}
                    >
                      {overallBadge.shortLabel}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums">
                    {report.overall.quotaScore5.toLocaleString('th-TH')}
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    {report.overall.statusLabel}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Pagination Footer (Screen Only) */}
          {!showAllRows && totalPages > 1 && (
            <div className="px-4 py-3 border-t border-[#E2E8E4] flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#52606D]">
              <div className="tabular-nums">
                หน้า {safePage} จาก {totalPages} (แสดง{' '}
                {(safePage - 1) * PAGE_SIZE + 1}–
                {Math.min(safePage * PAGE_SIZE, displayedRows.length)} จาก{' '}
                {displayedRows.length} จังหวัด)
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage(1)}
                  className="px-2.5 py-1 rounded-lg border border-[#E2E8E4] bg-white hover:bg-[#F5F7F6] disabled:opacity-40 cursor-pointer"
                >
                  หน้าแรก
                </button>
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-2.5 py-1 rounded-lg border border-[#E2E8E4] bg-white hover:bg-[#F5F7F6] disabled:opacity-40 cursor-pointer"
                >
                  ก่อนหน้า
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="px-2.5 py-1 rounded-lg border border-[#E2E8E4] bg-white hover:bg-[#F5F7F6] disabled:opacity-40 cursor-pointer"
                >
                  ถัดไป
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage(totalPages)}
                  className="px-2.5 py-1 rounded-lg border border-[#E2E8E4] bg-white hover:bg-[#F5F7F6] disabled:opacity-40 cursor-pointer"
                >
                  สุดท้าย
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Official Criteria & Guidelines Explanation Card */}
        <section
          data-testid="kpi124-guidelines-card"
          className="doae-card p-5 space-y-4"
        >
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-[#EAF5EE] text-[#124E2A] flex items-center justify-center shrink-0">
              <BookOpen className="w-4 h-4" aria-hidden="true" />
            </span>
            <div>
              <h3 className="font-display text-sm sm:text-base font-bold text-[#183526]">
                หลักเกณฑ์การประเมินตัวชี้วัด 1.2.4 แหล่งข้อมูล และมาตรการประกอบการพิจารณา
              </h3>
              <p className="text-xs text-[#52606D]">
                กรอบตัวชี้วัดเกษตรจังหวัด และเกษตรกรุงเทพมหานคร ประจำปีงบประมาณ พ.ศ. 2570 (หน่วยงานตรวจสอบหลักฐาน: กพร.)
              </p>
            </div>
          </div>

          {/* 1-5 Rubric Grid */}
          <div>
            <div className="text-xs font-semibold text-[#183526] mb-2">
              เกณฑ์ระดับคะแนน (1–5 คะแนน)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
              {KPI_SCORE_RUBRIC.map((item) => (
                <div
                  key={item.score}
                  className="rounded-xl border px-3 py-2.5"
                  style={{
                    backgroundColor: item.badgeBg,
                    borderColor: item.badgeBorder,
                    color: item.badgeText,
                  }}
                >
                  <div className="text-xs font-bold">คะแนน {item.score}</div>
                  <div className="text-xs font-semibold tabular-nums mt-0.5">
                    {item.rangeLabel}
                  </div>
                  <div className="text-[11px] opacity-85 mt-1 leading-snug">
                    {item.description}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs text-[#334155]">
            {/* Data Source + 3 Measures */}
            <div className="rounded-xl border border-[#E2E8E4] bg-[#F8FAF9] p-4 space-y-2.5">
              <div>
                <div className="font-semibold text-[#124E2A]">แหล่งข้อมูลและหลักฐาน</div>
                <p className="mt-0.5 leading-relaxed">
                  รายงานข้อมูลจุดความร้อนประจำวันของระบบ VIIRS ผ่านเว็บไซต์ของสำนักงานพัฒนาเทคโนโลยีอวกาศและภูมิสารสนเทศ
                  (องค์การมหาชน) (GISTDA) ในพื้นที่เกษตรกรรม
                </p>
              </div>
              <div className="pt-2 border-t border-[#E2E8E4]">
                <div className="font-semibold text-[#124E2A] mb-1">
                  3 มาตรการหลักป้องกันและแก้ไขปัญหาการเผาในพื้นที่เกษตรกรรม ปี 69/70
                </div>
                <ol className="space-y-1.5">
                  {KPI_THREE_MEASURES.map((m) => (
                    <li key={m.index} className="leading-relaxed">
                      <span className="font-semibold text-[#183526]">
                        ({m.index}) {m.title}:
                      </span>{' '}
                      {m.detail}
                    </li>
                  ))}
                </ol>
              </div>
            </div>

            {/* Official Appeal & Submission Deadline Notes */}
            <div className="rounded-xl border border-[#E2E8E4] bg-[#F8FAF9] p-4 space-y-2.5">
              <div className="font-semibold text-[#124E2A]">หมายเหตุตามเอกสารทางการ</div>
              <ol className="list-decimal pl-4 space-y-2 leading-relaxed">
                <li>
                  <span className="font-semibold text-[#183526]">การอุทธรณ์:</span>{' '}
                  สามารถอุทธรณ์ได้ — เกษตรจังหวัด / เกษตรกรุงเทพมหานครอุทธรณ์ตัวชี้วัดภายในระยะเวลาที่กำหนด
                </li>
                <li>
                  <span className="font-semibold text-[#183526]">
                    กำหนดส่งผล ({report.roundMeta.shortLabel}):
                  </span>{' '}
                  {report.roundMeta.submissionDeadlineNote}
                </li>
              </ol>
              <div className="pt-2 border-t border-[#E2E8E4] text-[11px] text-[#52606D] space-y-1">
                <div>
                  • <strong className="text-[#183526]">รอบที่ 1:</strong> 1 ต.ค. 69 – 31 มี.ค. 70
                  (นับสะสม 1 ต.ค. 69 – 15 มี.ค. 70 · ส่งผลภายในวันที่ 23 มี.ค. 70)
                </div>
                <div>
                  • <strong className="text-[#183526]">รอบที่ 2:</strong> 1 เม.ย. – 30 ก.ย. 70
                  (นับสะสม 1 ต.ค. 69 – 15 ก.ย. 70)
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Dedicated A4 Printable PDF Report (Shown exclusively under @media print) */}
      <Kpi124PrintReport
        report={report}
        processedAt={processedAt}
        hideLowConfidence={hideLowConfidence}
        landUseFilterLabel={landUseFilterLabel}
      />
    </>
  );
}
