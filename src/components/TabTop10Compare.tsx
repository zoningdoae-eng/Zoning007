import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart2,
  Check,
  Download,
  Eye,
  GitCompareArrows,
  Image as ImageIcon,
  MapPin,
  Plus,
  Printer,
  RotateCcw,
  TrendingUp,
  Trophy,
  X,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  LAND_USE_CATALOG,
  SSK_OFFICES,
  getLandUseColor,
} from '../constants/sskMap';
import type { HotspotRecord } from '../types/hotspot';
import {
  filterTop10Records,
  INITIAL_TOP10_SCOPE_FILTER,
  type Top10MapDeepLinkPayload,
  type Top10ScopeFilter,
} from '../utils/tabScope';
import { computeDatasetCalendarAvailability } from '../utils/thaiCalendar';
import {
  ALL_PROVINCES_THAI,
  buildCustomPeriodOption,
  COMPARISON_PALETTE,
  computeCustomPresetRangeB,
  computeMultiProvinceComparison,
  computeProvinceDrilldown,
  computeQuickRangeA,
  computeTop10Snapshot,
  formatCustomDiffText,
  getDefaultCustomDateRanges,
  type CustomDateRangeConfig,
  type CustomRangeAPreset,
  type CustomRangeBPreset,
} from '../utils/top10Analytics';
import { formatThaiSyncTimestamp } from '../utils/dateThai';
import {
  buildComparisonExportBundle,
  buildExecutiveFilename,
  buildProvinceExportBundle,
  downloadUtf8BomCsv,
  generateComparisonCsvContent,
  generateProvinceRawCsvContent,
  generateProvinceSummaryCsvContent,
  type ComparisonExportTarget,
  type ExecutiveInfographicPayload,
  type ExecutiveReportMode,
} from '../utils/executiveExport';
import { resolveSelectedProvinceForSsk } from '../utils/provincePicker';
import { CustomDateRangeSelector } from './CustomDateRangeSelector';
import { ExecutiveExportBar } from './ExecutiveExportBar';
import { ExecutiveInfographicModal } from './ExecutiveInfographicModal';
import {
  ExecutivePrintReport,
  type ExecutivePrintTarget,
} from './ExecutivePrintReport';
import { SearchableProvinceDropdown } from './SearchableProvinceDropdown';

export interface ExecutiveExportIntent {
  mode: ExecutiveReportMode;
  nonce: number;
}

interface TabTop10CompareProps {
  records: HotspotRecord[];
  onViewProvinceOnMap: (payload: Top10MapDeepLinkPayload) => void;
  executiveExportIntent?: ExecutiveExportIntent | null;
}

function getRankBarColor(rank: number): string {
  if (rank === 1) return '#EA580C'; // Rank 1: high-visibility burnt orange
  if (rank === 2) return '#D97706'; // Rank 2: warm executive amber
  if (rank === 3) return '#B07C3C'; // Rank 3: DOAE institutional gold
  return '#347638'; // Ranks 4-10: DOAE leaf green
}

function getDeltaToneClass(diff: number, hasPrev: boolean): string {
  if (!hasPrev || diff === 0) return 'text-[#52606D]';
  return diff > 0 ? 'text-[#B91C1C]' : 'text-[#124E2A]';
}

export function TabTop10Compare({
  records,
  onViewProvinceOnMap,
  executiveExportIntent,
}: TabTop10CompareProps) {
  const [scopeFilter, setScopeFilter] = useState<Top10ScopeFilter>(
    INITIAL_TOP10_SCOPE_FILTER
  );

  const scopeResult = useMemo(
    () => filterTop10Records(records, scopeFilter),
    [records, scopeFilter]
  );
  const { scopedRecords, lowConfidenceCount, scopeLabel, hasActiveScope } =
    scopeResult;

  const calendarAvailability = useMemo(
    () => computeDatasetCalendarAvailability(records),
    [records]
  );

  const [customRangeConfig, setCustomRangeConfig] =
    useState<CustomDateRangeConfig>(() => getDefaultCustomDateRanges(records));
  const customRangeInitializedRef = useRef<boolean>(records.length > 0);

  const [detailMode, setDetailMode] = useState<'drilldown' | 'compare'>(
    'drilldown'
  );
  const [selectedProvince, setSelectedProvince] = useState<string>('');
  const [compareProvinces, setCompareProvinces] = useState<string[]>([]);
  const [compareChartType, setCompareChartType] = useState<'line' | 'bar'>('line');
  const [addCompareSelect, setAddCompareSelect] = useState<string>('');

  // Executive Export Center states
  const [exportMode, setExportMode] = useState<ExecutiveReportMode>('compare');
  const [compareExportTarget, setCompareExportTarget] =
    useState<ComparisonExportTarget>('top10');
  const [infographicPayload, setInfographicPayload] =
    useState<ExecutiveInfographicPayload | null>(null);
  const [printKindOverride, setPrintKindOverride] = useState<
    'compare-top10' | 'compare-selected' | 'province' | null
  >(null);

  const workspaceRef = useRef<HTMLDivElement>(null);
  const exportBarRef = useRef<HTMLDivElement>(null);

  // Respond to Header "ส่งออกรายจังหวัด / ส่งออกเปรียบเทียบ" shortcut jumps
  useEffect(() => {
    if (!executiveExportIntent) return;
    setExportMode(executiveExportIntent.mode);
    window.requestAnimationFrame(() => {
      exportBarRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    });
  }, [executiveExportIntent]);

  // Sync default 15-day custom range once live records finish loading
  useEffect(() => {
    if (!customRangeInitializedRef.current && records.length > 0) {
      customRangeInitializedRef.current = true;
      setCustomRangeConfig(getDefaultCustomDateRanges(records));
    }
  }, [records]);

  const activePeriod = useMemo(
    () => buildCustomPeriodOption(scopedRecords, customRangeConfig),
    [scopedRecords, customRangeConfig]
  );

  const snapshot = useMemo(
    () => computeTop10Snapshot(scopedRecords, activePeriod, scopeLabel),
    [scopedRecords, activePeriod, scopeLabel]
  );

  const showCustomBColumns = snapshot.compareEnabled;

  const handleToggleSsk = (sskId: number) => {
    setScopeFilter((prev) => {
      const exists = prev.sskIds.includes(sskId);
      return {
        ...prev,
        sskIds: exists
          ? prev.sskIds.filter((id) => id !== sskId)
          : [...prev.sskIds, sskId].sort((a, b) => a - b),
      };
    });
  };

  const handleApplyRangeAPreset = (preset: CustomRangeAPreset) => {
    const sourceForBounds = scopedRecords.length > 0 ? scopedRecords : records;
    const { startA, endA } = computeQuickRangeA(sourceForBounds, preset);
    setCustomRangeConfig((prev) => ({
      ...prev,
      startA,
      endA,
    }));
  };

  const handleApplyRangeBPreset = (preset: CustomRangeBPreset) => {
    const { startB, endB } = computeCustomPresetRangeB(
      customRangeConfig.startA,
      customRangeConfig.endA,
      preset
    );
    setCustomRangeConfig((prev) => ({
      ...prev,
      startB,
      endB,
      compareEnabled: true,
    }));
  };

  const handleSwapCustomRanges = () => {
    setCustomRangeConfig((prev) => ({
      ...prev,
      startA: prev.startB,
      endA: prev.endB,
      startB: prev.startA,
      endB: prev.endA,
    }));
  };

  // Build Range A count lookup map for all provinces in current scope
  const rangeACountByProvince = useMemo(() => {
    const map = new Map<string, number>();
    for (const row of snapshot.allProvinceRows) {
      map.set(row.province, row.count);
    }
    return map;
  }, [snapshot.allProvinceRows]);

  // Cascade selectedProvince strictly to active SSK scope:
  // If empty or outside newly selected SSK(s), auto-select highest Range A province in that scope
  useEffect(() => {
    if (records.length === 0) return;
    const resolved = resolveSelectedProvinceForSsk(
      selectedProvince,
      scopeFilter.sskIds,
      rangeACountByProvince
    );
    if (resolved && resolved !== selectedProvince) {
      setSelectedProvince(resolved);
    }
  }, [records.length, selectedProvince, scopeFilter.sskIds, rangeACountByProvince]);

  // Pre-seed Top 3 comparison once if empty so executive comparison is ready right away
  useEffect(() => {
    if (compareProvinces.length === 0 && snapshot.top10.length >= 2) {
      setCompareProvinces(snapshot.top10.slice(0, 3).map((r) => r.province));
    }
  }, [compareProvinces.length, snapshot.top10]);

  const drilldown = useMemo(
    () =>
      selectedProvince
        ? computeProvinceDrilldown(scopedRecords, selectedProvince, snapshot)
        : null,
    [scopedRecords, selectedProvince, snapshot]
  );

  const comparison = useMemo(
    () =>
      computeMultiProvinceComparison(scopedRecords, compareProvinces, snapshot),
    [scopedRecords, compareProvinces, snapshot]
  );

  const handleOpenDrilldown = (province: string) => {
    setSelectedProvince(province);
    setDetailMode('drilldown');
    workspaceRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleToggleCompareProvince = (province: string) => {
    setCompareProvinces((prev) => {
      if (prev.includes(province)) {
        return prev.filter((p) => p !== province);
      }
      if (prev.length >= 5) return prev;
      return [...prev, province];
    });
  };

  const handleQuickCompareTop = (n: 3 | 5) => {
    const picks = snapshot.top10.slice(0, n).map((r) => r.province);
    if (picks.length > 0) {
      setCompareProvinces(picks);
      setDetailMode('compare');
      workspaceRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleAddCompareFromDropdown = (prov: string) => {
    if (!prov) return;
    setCompareProvinces((prev) => {
      if (prev.includes(prov) || prev.length >= 5) return prev;
      return [...prev, prov];
    });
    setAddCompareSelect('');
    setDetailMode('compare');
  };

  const activeProvinceForExport = useMemo(
    () =>
      resolveSelectedProvinceForSsk(
        selectedProvince,
        scopeFilter.sskIds,
        rangeACountByProvince
      ),
    [selectedProvince, scopeFilter.sskIds, rangeACountByProvince]
  );

  const comparisonBundleTop10 = useMemo(
    () =>
      buildComparisonExportBundle(
        scopedRecords,
        activePeriod,
        'top10',
        snapshot,
        comparison,
        scopeLabel
      ),
    [scopedRecords, activePeriod, snapshot, comparison, scopeLabel]
  );

  const comparisonBundleSelected = useMemo(
    () =>
      buildComparisonExportBundle(
        scopedRecords,
        activePeriod,
        'selected',
        snapshot,
        comparison,
        scopeLabel
      ),
    [scopedRecords, activePeriod, snapshot, comparison, scopeLabel]
  );

  const activeComparisonBundle =
    compareExportTarget === 'top10'
      ? comparisonBundleTop10
      : comparisonBundleSelected;

  const provinceBundle = useMemo(
    () =>
      buildProvinceExportBundle(
        scopedRecords,
        activeProvinceForExport,
        snapshot,
        activePeriod,
        scopeLabel
      ),
    [scopedRecords, activeProvinceForExport, snapshot, activePeriod, scopeLabel]
  );

  const generatedTimestamp = useMemo(
    () => formatThaiSyncTimestamp(new Date().toISOString()),
    // Refresh timestamp when active period/province/target changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activePeriod?.key, activeProvinceForExport, compareExportTarget, exportMode]
  );

  const activePrintTarget: ExecutivePrintTarget = useMemo(() => {
    if (printKindOverride === 'province') {
      return { kind: 'province', bundle: provinceBundle };
    }
    if (printKindOverride === 'compare-selected') {
      return { kind: 'compare', bundle: comparisonBundleSelected };
    }
    if (printKindOverride === 'compare-top10') {
      return { kind: 'compare', bundle: comparisonBundleTop10 };
    }
    return exportMode === 'province'
      ? { kind: 'province', bundle: provinceBundle }
      : { kind: 'compare', bundle: activeComparisonBundle };
  }, [
    printKindOverride,
    exportMode,
    provinceBundle,
    comparisonBundleSelected,
    comparisonBundleTop10,
    activeComparisonBundle,
  ]);

  const triggerExecutivePrint = (
    kind: 'compare-top10' | 'compare-selected' | 'province',
    subjectForTitle: string
  ) => {
    setPrintKindOverride(kind);
    const originalTitle = document.title;
    const pdfTitle = buildExecutiveFilename(
      subjectForTitle,
      activePeriod?.startBE || '',
      activePeriod?.endBE || '',
      'pdf'
    );
    document.title = pdfTitle;
    let restored = false;
    const restore = () => {
      if (restored) return;
      restored = true;
      document.title = originalTitle;
      window.removeEventListener('afterprint', restore);
    };
    window.addEventListener('afterprint', restore);
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        window.print();
        window.setTimeout(restore, 1500);
      });
    });
  };

  const handleDownloadCompareCsv = (target: ComparisonExportTarget) => {
    const bundle =
      target === 'top10' ? comparisonBundleTop10 : comparisonBundleSelected;
    if (bundle.rows.length === 0) return;
    const { filename, content } = generateComparisonCsvContent(bundle);
    downloadUtf8BomCsv(filename, content);
  };

  const handleOpenCompareInfographic = (target: ComparisonExportTarget) => {
    const bundle =
      target === 'top10' ? comparisonBundleTop10 : comparisonBundleSelected;
    if (bundle.rows.length === 0) return;
    setInfographicPayload({
      kind: 'compare',
      bundle,
      generatedAt: formatThaiSyncTimestamp(new Date().toISOString()),
    });
  };

  const handlePrintComparePdf = (target: ComparisonExportTarget) => {
    const bundle =
      target === 'top10' ? comparisonBundleTop10 : comparisonBundleSelected;
    if (bundle.rows.length === 0) return;
    const subject =
      target === 'top10'
        ? 'Top10'
        : `เปรียบเทียบ${bundle.rows.length}จังหวัด`;
    triggerExecutivePrint(
      target === 'top10' ? 'compare-top10' : 'compare-selected',
      subject
    );
  };

  const handleDownloadProvinceSummaryCsv = (provOverride?: string) => {
    const bundle = provOverride
      ? buildProvinceExportBundle(
          scopedRecords,
          provOverride,
          snapshot,
          activePeriod,
          scopeLabel
        )
      : provinceBundle;
    const { filename, content } = generateProvinceSummaryCsvContent(bundle);
    downloadUtf8BomCsv(filename, content);
  };

  const handleDownloadProvinceRawCsv = (provOverride?: string) => {
    const bundle = provOverride
      ? buildProvinceExportBundle(
          scopedRecords,
          provOverride,
          snapshot,
          activePeriod,
          scopeLabel
        )
      : provinceBundle;
    const { filename, content } = generateProvinceRawCsvContent(bundle);
    downloadUtf8BomCsv(filename, content);
  };

  const handleOpenProvinceInfographic = (provOverride?: string) => {
    const bundle = provOverride
      ? buildProvinceExportBundle(
          scopedRecords,
          provOverride,
          snapshot,
          activePeriod,
          scopeLabel
        )
      : provinceBundle;
    setInfographicPayload({
      kind: 'province',
      bundle,
      generatedAt: formatThaiSyncTimestamp(new Date().toISOString()),
    });
  };

  const handlePrintProvincePdf = (provOverride?: string) => {
    if (provOverride && provOverride !== selectedProvince) {
      setSelectedProvince(provOverride);
    }
    triggerExecutivePrint(
      'province',
      provOverride || activeProvinceForExport
    );
  };

  const handleQuickExportRowProvince = (province: string) => {
    setSelectedProvince(province);
    setExportMode('province');
    exportBarRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const chartDataTop10 = useMemo(
    () =>
      snapshot.top10.map((item) => ({
        ...item,
        shortLabel: `${item.rank}. ${item.province}`,
      })),
    [snapshot.top10]
  );

  const exportPeriodSummary = activePeriod
    ? snapshot.compareEnabled
      ? `ช่วง A: ${activePeriod.compactLabelA} vs ช่วง B: ${activePeriod.compactLabelB}`
      : `ช่วง A: ${activePeriod.compactLabelA}`
    : '-';

  return (
    <div className="space-y-4">
      <div className="executive-screen-only space-y-4">
      {/* 0. Independent Compact 3-Control Scope Filter Bar (Tab 2 Only — no duplicate time/province filter) */}
      <section
        aria-label="ตัวกรองขอบเขตข้อมูลสำหรับจัดอันดับ Top 10"
        data-testid="top10-scope-filter-bar"
        className="doae-card p-3.5 sm:p-4"
      >
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
          {/* Control 1: SSK 1-6 multi-select */}
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <span className="text-[11px] font-semibold text-[#52606D] mr-1 shrink-0">
              เขต สสก. 1–6:
            </span>
            <button
              type="button"
              data-testid="top10-scope-ssk-all"
              onClick={() =>
                setScopeFilter((prev) => ({ ...prev, sskIds: [] }))
              }
              aria-pressed={scopeFilter.sskIds.length === 0}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                scopeFilter.sskIds.length === 0
                  ? 'bg-[#124E2A] text-white shadow-xs'
                  : 'bg-[#F8FAF9] text-[#183526] border border-[#DCE5DF] hover:bg-[#EAF5EE]'
              }`}
            >
              ทุกเขต
            </button>
            {SSK_OFFICES.map((ssk) => {
              const active = scopeFilter.sskIds.includes(ssk.id);
              return (
                <button
                  key={ssk.id}
                  type="button"
                  data-testid={`top10-scope-ssk-${ssk.id}`}
                  onClick={() => handleToggleSsk(ssk.id)}
                  aria-pressed={active}
                  title={ssk.name}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#347638] text-white shadow-xs'
                      : 'bg-white text-[#183526] border border-[#DCE5DF] hover:bg-[#EAF5EE]'
                  }`}
                >
                  {ssk.shortName}
                </button>
              );
            })}
          </div>

          {/* Controls 2 & 3: Land Use (6 types) + Hide Low Confidence + Reset */}
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 min-w-0">
            {/* Control 2: Land-use 6-class selector */}
            <div className="flex items-center gap-1.5 min-w-0">
              <label
                htmlFor="top10-scope-landuse"
                className="text-[11px] font-semibold text-[#52606D] whitespace-nowrap shrink-0"
              >
                การใช้ที่ดิน:
              </label>
              <select
                id="top10-scope-landuse"
                data-testid="top10-scope-landuse-select"
                value={scopeFilter.landUseCode}
                onChange={(e) =>
                  setScopeFilter((prev) => ({
                    ...prev,
                    landUseCode: e.target.value,
                  }))
                }
                className="h-8 px-2.5 rounded-lg border border-[#CBD5E1] bg-white text-xs font-semibold text-[#183526] focus:outline-none focus:ring-2 focus:ring-[#459E51]/30 focus:border-[#459E51] max-w-[220px]"
              >
                <option value="">ทั้งหมด (6 ประเภท)</option>
                {LAND_USE_CATALOG.map((lu) => (
                  <option key={lu.code} value={lu.code}>
                    {lu.label} ({lu.code})
                  </option>
                ))}
              </select>
            </div>

            {/* Control 3: Hide Low Confidence Toggle */}
            <label className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg border border-[#DCE5DF] bg-[#F8FAF9] cursor-pointer select-none">
              <input
                type="checkbox"
                data-testid="top10-scope-hide-low-toggle"
                checked={scopeFilter.hideLowConfidence}
                onChange={(e) =>
                  setScopeFilter((prev) => ({
                    ...prev,
                    hideLowConfidence: e.target.checked,
                  }))
                }
                className="w-3.5 h-3.5 accent-[#124E2A] rounded cursor-pointer"
              />
              <span className="text-xs font-semibold text-[#183526] whitespace-nowrap">
                ซ่อนความเชื่อมั่นต่ำ (low)
              </span>
              <span className="text-[11px] font-medium text-[#52606D] tabular-nums whitespace-nowrap">
                ({lowConfidenceCount.toLocaleString('th-TH')})
              </span>
            </label>

            {/* Scope count & Reset */}
            <div className="flex items-center gap-2 text-[11px] text-[#52606D] tabular-nums">
              <span>
                ขอบเขต:{' '}
                <strong className="text-[#124E2A]">
                  {scopedRecords.length.toLocaleString('th-TH')}
                </strong>{' '}
                จุด
              </span>
              {hasActiveScope && (
                <button
                  type="button"
                  data-testid="top10-scope-reset-btn"
                  onClick={() => setScopeFilter(INITIAL_TOP10_SCOPE_FILTER)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#EAF5EE] hover:bg-[#D8EDE0] text-[#124E2A] font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  <span>ล้างตัวกรอง</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 1. Custom A vs B Date Range & Executive Highlight Card */}
      <section className="doae-card p-4 sm:p-5 space-y-3.5">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#347638]">
            <Trophy className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              Executive Ranking &amp; Province Comparison · กรมส่งเสริมการเกษตร
            </span>
          </div>
          <h2 className="font-display text-base sm:text-lg font-bold text-[#183526] mt-0.5">
            จัดอันดับ 10 จังหวัดแรกที่มีจุด Hotspot สูงสุด (Top 10) และเปรียบเทียบรายจังหวัด
          </h2>
        </div>

        {/* Sole Date Range Selector: Range A (with Quick Shortcuts) <-> Range B (with YoY / Prev Contiguous) */}
        <CustomDateRangeSelector
          config={customRangeConfig}
          daysA={snapshot.daysA}
          daysB={snapshot.daysB}
          countA={snapshot.totalInPeriod}
          countB={snapshot.totalInPrevPeriod}
          avgPerDayA={snapshot.avgPerDayA}
          avgPerDayB={snapshot.avgPerDayB}
          hasUnequalDays={snapshot.hasUnequalDays}
          availableYears={calendarAvailability.availableYears}
          availableMonthsByYear={calendarAvailability.availableMonthsByYear}
          minDate={calendarAvailability.minDataDate || undefined}
          maxDate={calendarAvailability.maxDataDate || undefined}
          onChange={setCustomRangeConfig}
          onApplyPresetA={handleApplyRangeAPreset}
          onApplyPresetB={handleApplyRangeBPreset}
          onSwap={handleSwapCustomRanges}
        />

        {/* Executive Highlight Strip */}
        <div
          data-testid="top10-executive-highlight"
          className="rounded-xl bg-[#EAF5EE] border border-[#CFE2D5] px-4 py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
        >
          <div className="text-xs sm:text-sm font-semibold text-[#124E2A] leading-snug">
            {snapshot.executiveHighlight}
          </div>
          <div className="text-[11px] font-medium text-[#1C4C2F] tabular-nums whitespace-nowrap shrink-0">
            {snapshot.compareEnabled ? (
              <>
                เฉลี่ย/วัน — A: {snapshot.avgPerDayA.toFixed(1)} · B:{' '}
                {snapshot.avgPerDayB.toFixed(1)} จุด/วัน
              </>
            ) : (
              <>
                เฉลี่ย {snapshot.avgPerDayA.toFixed(1)} จุด/วัน ({snapshot.daysA}{' '}
                วัน)
              </>
            )}
          </div>
        </div>
      </section>

      {/* 1.5 Executive Report Export Center (CSV / PDF A4 / Infographic PNG for Comparison & Province) */}
      <div ref={exportBarRef} className="scroll-mt-36">
        <ExecutiveExportBar
          mode={exportMode}
          onChangeMode={setExportMode}
          compareTarget={compareExportTarget}
          onChangeCompareTarget={setCompareExportTarget}
          compareProvincesCount={comparison.rows.length}
          top10Count={snapshot.top10.length}
          sskIds={scopeFilter.sskIds}
          onChangeSskIds={(nextSskIds) =>
            setScopeFilter((prev) => ({ ...prev, sskIds: nextSskIds }))
          }
          selectedProvince={activeProvinceForExport}
          onChangeSelectedProvince={(prov) => setSelectedProvince(prov)}
          rangeACountByProvince={rangeACountByProvince}
          scopeLabel={scopeLabel}
          periodSummary={exportPeriodSummary}
          onDownloadCompareCsv={() =>
            handleDownloadCompareCsv(compareExportTarget)
          }
          onPrintComparePdf={() => handlePrintComparePdf(compareExportTarget)}
          onOpenCompareInfographic={() =>
            handleOpenCompareInfographic(compareExportTarget)
          }
          onDownloadProvinceSummaryCsv={() =>
            handleDownloadProvinceSummaryCsv()
          }
          onDownloadProvinceRawCsv={() => handleDownloadProvinceRawCsv()}
          onPrintProvincePdf={() => handlePrintProvincePdf()}
          onOpenProvinceInfographic={() => handleOpenProvinceInfographic()}
        />
      </div>

      {/* 2. Top 10 Ranking: 2-Column Split (Horizontal Bar Chart + Compact Table) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left: Horizontal Bar Chart */}
        <div className="lg:col-span-5 doae-card p-4 sm:p-5 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <h3 className="font-display text-sm sm:text-base font-bold text-[#183526]">
                กราฟจัดอันดับ Top 10 จังหวัด
              </h3>
              <p className="text-[11.5px] text-[#52606D]">
                คลิกที่แท่งจังหวัดเพื่อดูรายละเอียดเชิงลึก · สีส้ม/ทองเน้นอันดับ 1–3
              </p>
            </div>
          </div>

          {chartDataTop10.length === 0 ? (
            <div className="flex-1 flex items-center justify-center py-14 text-xs text-[#52606D]">
              ไม่พบข้อมูลจังหวัดในช่วงเวลาที่เลือก
            </div>
          ) : (
            <div className="flex-1 min-h-[340px] w-full">
              <ResponsiveContainer width="100%" height={360}>
                <BarChart
                  data={chartDataTop10}
                  layout="vertical"
                  margin={{ top: 4, right: 44, left: 6, bottom: 4 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    horizontal={false}
                    stroke="#E2E8E4"
                  />
                  <XAxis
                    type="number"
                    tick={{ fontSize: 11, fill: '#52606D' }}
                    allowDecimals={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="shortLabel"
                    width={118}
                    tick={{ fontSize: 11.5, fill: '#183526', fontWeight: 600 }}
                  />
                  <Tooltip
                    formatter={(value: unknown) => [
                      `${Number(value).toLocaleString('th-TH')} จุด`,
                      'จำนวนจุดความร้อน',
                    ]}
                    contentStyle={{
                      borderRadius: '10px',
                      borderColor: '#E2E8E4',
                      fontSize: '12px',
                    }}
                  />
                  <Bar
                    dataKey="count"
                    radius={[0, 6, 6, 0]}
                    barSize={22}
                    isAnimationActive={false}
                    onClick={(_entry, index) => {
                      const item = chartDataTop10[index];
                      if (item) {
                        handleOpenDrilldown(item.province);
                      }
                    }}
                    className="cursor-pointer"
                  >
                    {chartDataTop10.map((entry) => (
                      <Cell
                        key={entry.province}
                        fill={getRankBarColor(entry.rank)}
                      />
                    ))}
                    <LabelList
                      dataKey="count"
                      position="right"
                      formatter={(val: unknown) =>
                        Number(val).toLocaleString('th-TH')
                      }
                      style={{
                        fill: '#183526',
                        fontSize: 11,
                        fontWeight: 700,
                      }}
                    />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Right: Compact Top 10 Ranking Table */}
        <div className="lg:col-span-7 doae-card overflow-hidden flex flex-col">
          <div className="px-4 py-3.5 border-b border-[#E2E8E4] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm sm:text-base font-bold text-[#183526]">
                ตารางอันดับ Top 10 จังหวัดที่มีจุด Hotspot สูงสุด
              </h3>
              <p className="text-[11.5px] text-[#52606D]">
                กดชื่อจังหวัดหรือ "ดูรายละเอียด" เพื่อเจาะลึก หรือติ๊ก "+ เปรียบเทียบ" เพื่อเทียบหลายจังหวัด
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                data-testid="top10-quick-compare-3"
                onClick={() => handleQuickCompareTop(3)}
                disabled={snapshot.top10.length < 2}
                className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-[#EAF5EE] hover:bg-[#DCEEE2] text-[#124E2A] border border-[#CFE2D5] disabled:opacity-40 whitespace-nowrap cursor-pointer"
              >
                เทียบ Top 3
              </button>
              <button
                type="button"
                data-testid="top10-quick-compare-5"
                onClick={() => handleQuickCompareTop(5)}
                disabled={snapshot.top10.length < 2}
                className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-white hover:bg-[#F4F8F5] text-[#183526] border border-[#CBD5E1] disabled:opacity-40 whitespace-nowrap cursor-pointer"
              >
                เทียบ Top 5
              </button>
            </div>
          </div>

          <div className="overflow-x-auto flex-1">
            <table
              className="w-full text-xs border-collapse"
              data-testid="top10-ranking-table"
            >
              <thead>
                <tr className="bg-[#F4F8F5] text-[#183526] border-b border-[#E2E8E4]">
                  <th className="px-2.5 py-2 text-center font-semibold w-10">อันดับ</th>
                  <th className="px-2.5 py-2 text-left font-semibold">จังหวัด (เขต สสก.)</th>
                  <th className="px-2.5 py-2 text-right font-semibold whitespace-nowrap">
                    ช่วง A (จุด)
                  </th>
                  {showCustomBColumns ? (
                    <>
                      <th className="px-2.5 py-2 text-right font-semibold whitespace-nowrap">
                        ช่วง B (จุด)
                      </th>
                      <th className="px-2.5 py-2 text-right font-semibold whitespace-nowrap">
                        ผลต่าง (จุด / %)
                      </th>
                    </>
                  ) : (
                    <th className="px-2.5 py-2 text-right font-semibold whitespace-nowrap">
                      สัดส่วน (%)
                    </th>
                  )}
                  <th className="px-2.5 py-2 text-left font-semibold">การใช้ที่ดินหลัก</th>
                  <th className="px-2.5 py-2 text-center font-semibold">ดำเนินการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8E4]">
                {snapshot.top10.length === 0 ? (
                  <tr>
                    <td
                      colSpan={showCustomBColumns ? 7 : 6}
                      className="px-4 py-12 text-center text-xs text-[#52606D]"
                    >
                      ไม่พบข้อมูลจังหวัดในช่วงเวลาที่เลือก
                    </td>
                  </tr>
                ) : (
                  snapshot.top10.map((row) => {
                    const isComparing = compareProvinces.includes(row.province);
                    const isDrilled =
                      detailMode === 'drilldown' &&
                      selectedProvince === row.province;
                    return (
                      <tr
                        key={row.province}
                        className={`transition-colors ${
                          isDrilled
                            ? 'bg-[#EAF5EE]/65'
                            : 'hover:bg-[#F8FAF9]'
                        }`}
                      >
                        <td className="px-2.5 py-2 text-center">
                          <span
                            className={`inline-flex items-center justify-center w-5 h-5 rounded-md text-[11px] font-bold tabular-nums ${
                              row.rank === 1
                                ? 'bg-[#EA580C] text-white'
                                : row.rank === 2
                                  ? 'bg-[#D97706] text-white'
                                  : row.rank === 3
                                    ? 'bg-[#B07C3C] text-white'
                                    : 'bg-[#EEF3F0] text-[#334155]'
                            }`}
                          >
                            {row.rank}
                          </span>
                        </td>
                        <td className="px-2.5 py-2 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleOpenDrilldown(row.province)}
                            className="text-left font-semibold text-[#183526] hover:text-[#124E2A] hover:underline cursor-pointer"
                          >
                            {row.province}
                          </button>
                          <span className="ml-1.5 text-[11px] text-[#52606D]">
                            ({row.sskShortName})
                          </span>
                        </td>
                        <td className="px-2.5 py-2 text-right font-bold text-[#124E2A] tabular-nums whitespace-nowrap">
                          <div>{row.count.toLocaleString('th-TH')}</div>
                          {showCustomBColumns && (
                            <div className="text-[10px] font-normal text-[#52606D]">
                              {row.sharePct.toFixed(1)}%
                            </div>
                          )}
                        </td>
                        {showCustomBColumns ? (
                          <>
                            <td className="px-2.5 py-2 text-right font-semibold text-[#334155] tabular-nums whitespace-nowrap">
                              {row.prevCount.toLocaleString('th-TH')}
                            </td>
                            <td
                              className={`px-2.5 py-2 text-right font-semibold tabular-nums whitespace-nowrap ${getDeltaToneClass(
                                row.diff,
                                true
                              )}`}
                            >
                              {formatCustomDiffText(
                                row.diff,
                                row.changePct,
                                row.hasPrevBaselineData
                              )}
                            </td>
                          </>
                        ) : (
                          <td className="px-2.5 py-2 text-right text-[#334155] tabular-nums">
                            {row.sharePct.toFixed(1)}%
                          </td>
                        )}
                        <td className="px-2.5 py-2 text-[#334155] whitespace-nowrap">
                          {row.mainLandUseLabel}
                        </td>
                        <td className="px-2.5 py-2 whitespace-nowrap">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleOpenDrilldown(row.province)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold bg-white hover:bg-[#EAF5EE] text-[#183526] border border-[#CBD5E1] cursor-pointer"
                            >
                              <Eye className="w-3 h-3 text-[#347638]" aria-hidden="true" />
                              <span>ดูรายละเอียด</span>
                            </button>
                            <button
                              type="button"
                              aria-pressed={isComparing}
                              disabled={!isComparing && compareProvinces.length >= 5}
                              onClick={() =>
                                handleToggleCompareProvince(row.province)
                              }
                              title={
                                isComparing
                                  ? 'นำออกจากการเปรียบเทียบ'
                                  : 'เพิ่มเข้าชุดเปรียบเทียบ (สูงสุด 5 จังหวัด)'
                              }
                              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold border transition-colors cursor-pointer disabled:opacity-40 ${
                                isComparing
                                  ? 'bg-[#124E2A] text-white border-[#124E2A]'
                                  : 'bg-white text-[#334155] border-[#CBD5E1] hover:border-[#459E51] hover:text-[#124E2A]'
                              }`}
                            >
                              {isComparing ? (
                                <Check className="w-3 h-3" aria-hidden="true" />
                              ) : (
                                <Plus className="w-3 h-3" aria-hidden="true" />
                              )}
                              <span>เปรียบเทียบ</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleQuickExportRowProvince(row.province)
                              }
                              title={`ส่งออกรายงานและข้อมูล จ.${row.province} (CSV · PDF A4 · Infographic PNG)`}
                              aria-label={`ดาวน์โหลดรายงาน จ.${row.province}`}
                              className="inline-flex items-center justify-center w-7 h-7 rounded-md bg-[#EAF5EE] hover:bg-[#124E2A] text-[#124E2A] hover:text-white border border-[#CFE2D5] transition-colors cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* 3. Mode 1 (Province Drill-Down) & Mode 2 (Executive Multi-Province Comparison) */}
      <section ref={workspaceRef} className="doae-card overflow-visible scroll-mt-36">
        {/* Workspace Mode Switcher Header */}
        <div className="rounded-t-2xl px-4 sm:px-5 py-3.5 bg-[#F8FAF9] border-b border-[#E2E8E4] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div
            role="tablist"
            aria-label="โหมดวิเคราะห์รายจังหวัด"
            className="inline-flex items-center p-1 rounded-xl bg-white border border-[#DCE6E0]"
          >
            <button
              type="button"
              role="tab"
              data-testid="top10-mode-drilldown"
              aria-selected={detailMode === 'drilldown'}
              onClick={() => setDetailMode('drilldown')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                detailMode === 'drilldown'
                  ? 'bg-[#124E2A] text-white shadow-xs'
                  : 'text-[#334155] hover:text-[#124E2A]'
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" />
              <span>เจาะลึกรายจังหวัด</span>
            </button>
            <button
              type="button"
              role="tab"
              data-testid="top10-mode-compare"
              aria-selected={detailMode === 'compare'}
              onClick={() => setDetailMode('compare')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                detailMode === 'compare'
                  ? 'bg-[#124E2A] text-white shadow-xs'
                  : 'text-[#334155] hover:text-[#124E2A]'
              }`}
            >
              <GitCompareArrows className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                เปรียบเทียบรายจังหวัด ({compareProvinces.length}/5)
              </span>
            </button>
          </div>

          {/* Right Quick Context Controls */}
          {detailMode === 'drilldown' ? (
            <div className="flex flex-wrap items-center gap-2.5">
              <SearchableProvinceDropdown
                id="top10-drilldown-province"
                testId="top10-drilldown-province-select"
                selectedProvince={activeProvinceForExport}
                sskIds={scopeFilter.sskIds}
                rangeACountByProvince={rangeACountByProvince}
                onChange={(prov) => setSelectedProvince(prov)}
                compact
              />

              {drilldown && (
                <button
                  type="button"
                  data-testid="top10-view-on-map-btn"
                  onClick={() =>
                    onViewProvinceOnMap({
                      province: drilldown.province,
                      startDate:
                        activePeriod?.startBE || customRangeConfig.startA,
                      endDate: activePeriod?.endBE || customRangeConfig.endA,
                      landUseCode: scopeFilter.landUseCode,
                      hideLowConfidence: scopeFilter.hideLowConfidence,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#124E2A] hover:bg-[#15532E] text-white shadow-xs transition-colors whitespace-nowrap cursor-pointer"
                >
                  <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>ดูบนแผนที่พิกัด</span>
                </button>
              )}
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="top10-export-compare-csv"
                disabled={comparison.rows.length === 0}
                onClick={() => handleDownloadCompareCsv('selected')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-white hover:bg-[#EAF5EE] text-[#183526] border border-[#CBD5E1] disabled:opacity-40 whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#347638]" aria-hidden="true" />
                <span>ส่งออกตารางเปรียบเทียบ (CSV)</span>
              </button>
              <button
                type="button"
                data-testid="top10-export-slide-png"
                disabled={comparison.rows.length === 0}
                onClick={() => handleOpenCompareInfographic('selected')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#459E51] hover:bg-[#347638] text-white shadow-xs disabled:opacity-40 whitespace-nowrap cursor-pointer"
              >
                <ImageIcon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Infographic เปรียบเทียบ (PNG)</span>
              </button>
              <button
                type="button"
                disabled={comparison.rows.length === 0}
                onClick={() => handlePrintComparePdf('selected')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#124E2A] hover:bg-[#15532E] text-white shadow-xs disabled:opacity-40 whitespace-nowrap cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                <span>พิมพ์รายงาน PDF</span>
              </button>
            </div>
          )}
        </div>

        {/* Mode 1: Province Drill-Down Body */}
        {detailMode === 'drilldown' && (
          <div className="p-4 sm:p-5 space-y-4" data-testid="top10-drilldown-panel">
            {!drilldown ? (
              <div className="py-10 text-center text-sm text-[#52606D]">
                เลือกจังหวัดจากตาราง Top 10 หรือ Dropdown ด้านบนเพื่อดูรายละเอียดเชิงลึก
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base sm:text-lg font-bold text-[#183526]">
                      รายงานเจาะลึก จ.{drilldown.province}{' '}
                      <span className="text-xs font-medium text-[#52606D]">
                        ({drilldown.sskName})
                      </span>
                    </h3>
                    <p className="text-xs text-[#52606D]">
                      ช่วงเวลา: {activePeriod?.label ?? '-'} · เทียบกับ{' '}
                      {activePeriod?.prevLabel ?? '-'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        handleDownloadProvinceSummaryCsv(drilldown.province)
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-white hover:bg-[#EAF5EE] text-[#124E2A] border border-[#CFE2D5] cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>CSV</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePrintProvincePdf(drilldown.province)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-[#124E2A] hover:bg-[#15532E] text-white cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>PDF</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleOpenProvinceInfographic(drilldown.province)
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-[#459E51] hover:bg-[#347638] text-white cursor-pointer"
                    >
                      <ImageIcon className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>PNG</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleCompareProvince(drilldown.province)}
                      disabled={
                        !compareProvinces.includes(drilldown.province) &&
                        compareProvinces.length >= 5
                      }
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer disabled:opacity-40 ${
                        compareProvinces.includes(drilldown.province)
                          ? 'bg-[#EAF5EE] text-[#124E2A] border-[#88C588]'
                          : 'bg-white text-[#183526] border-[#CBD5E1] hover:border-[#459E51]'
                      }`}
                    >
                      {compareProvinces.includes(drilldown.province) ? (
                        <>
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>อยู่ในชุดเปรียบเทียบแล้ว</span>
                        </>
                      ) : (
                        <>
                          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>เพิ่มเข้าชุดเปรียบเทียบ</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* 5 Province KPI Cards */}
                <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
                  <div className="rounded-xl border border-[#E2E8E4] bg-[#FAFDFB] p-3.5">
                    <div className="text-[11px] font-medium text-[#52606D]">
                      จุดความร้อนช่วงหลัก (A)
                    </div>
                    <div className="font-display text-2xl font-bold text-[#124E2A] tabular-nums mt-1">
                      {drilldown.count.toLocaleString('th-TH')}{' '}
                      <span className="text-xs font-normal text-[#52606D]">จุด</span>
                    </div>
                    <div className="text-[11px] text-[#52606D] tabular-nums mt-0.5">
                      เฉลี่ย {drilldown.avgPerDayA.toFixed(1)} จุด/วัน · สัดส่วน{' '}
                      {drilldown.sharePct.toFixed(1)}%
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#E2E8E4] bg-white p-3.5">
                    <div className="text-[11px] font-medium text-[#52606D]">
                      เทียบช่วงเปรียบเทียบ (B)
                    </div>
                    <div
                      className={`font-display text-lg font-bold tabular-nums mt-1.5 ${getDeltaToneClass(
                        drilldown.diff,
                        drilldown.compareEnabled
                      )}`}
                    >
                      {drilldown.compareEnabled
                        ? formatCustomDiffText(
                            drilldown.diff,
                            drilldown.changePct,
                            drilldown.hasPrevPeriodData
                          )
                        : 'ไม่เปรียบเทียบ'}
                    </div>
                    <div className="text-[11px] text-[#52606D] tabular-nums mt-0.5">
                      {drilldown.compareEnabled ? (
                        <>
                          ช่วง B: {drilldown.prevCount.toLocaleString('th-TH')}{' '}
                          จุด ({drilldown.avgPerDayB.toFixed(1)}/วัน)
                        </>
                      ) : (
                        'ปิดการเปรียบเทียบช่วง B'
                      )}
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#E2E8E4] bg-white p-3.5">
                    <div className="text-[11px] font-medium text-[#52606D]">
                      อันดับประเทศ
                    </div>
                    <div className="font-display text-2xl font-bold text-[#183526] tabular-nums mt-1">
                      {drilldown.rank ? `อันดับ ${drilldown.rank}` : 'ไม่พบจุด'}
                    </div>
                    <div className="text-[11px] text-[#52606D] mt-0.5">
                      จาก {drilldown.totalProvincesInScope} จังหวัดทั่วประเทศ
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#E2E8E4] bg-white p-3.5">
                    <div className="text-[11px] font-medium text-[#52606D]">
                      ค่าความร้อน FRP (เฉลี่ย / สูงสุด)
                    </div>
                    <div className="font-display text-lg font-bold text-[#EA580C] tabular-nums mt-1.5">
                      {drilldown.avgFrp.toFixed(1)} / {drilldown.maxFrp.toFixed(1)}{' '}
                      <span className="text-xs font-normal text-[#52606D]">MW</span>
                    </div>
                    <div className="text-[11px] text-[#52606D] mt-0.5">
                      Fire Radiative Power
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#E2E8E4] bg-white p-3.5 col-span-2 lg:col-span-1">
                    <div className="text-[11px] font-medium text-[#52606D]">
                      พื้นที่เกษตรหลักที่พบการเผา
                    </div>
                    <div className="font-display text-base font-bold text-[#183526] mt-1.5 leading-snug">
                      {drilldown.mainLandUseLabel}
                    </div>
                    <div className="text-[11px] text-[#52606D] mt-0.5">
                      {drilldown.landUseBreakdown[0]
                        ? `${drilldown.landUseBreakdown[0].count.toLocaleString('th-TH')} จุด (${drilldown.landUseBreakdown[0].sharePct.toFixed(1)}%)`
                        : 'ไม่พบจุดความร้อน'}
                    </div>
                  </div>
                </div>

                {/* Trend Chart + Top 5 Amphoes & Land Use Breakdown */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                  {/* Province Trend Chart */}
                  <div className="lg:col-span-7 rounded-xl border border-[#E2E8E4] bg-white p-4">
                    <h4 className="font-display text-sm font-bold text-[#183526] mb-3">
                      {drilldown.trendTitle} · จ.{drilldown.province}
                    </h4>
                    <div className="h-[260px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        {drilldown.isAlignedComparison ? (
                          <LineChart
                            data={drilldown.trendSeries}
                            margin={{ top: 8, right: 14, left: -12, bottom: 4 }}
                          >
                            <CartesianGrid strokeDasharray="3 3" stroke="#E2E8E4" />
                            <XAxis
                              dataKey="label"
                              tick={{ fontSize: 10.5, fill: '#52606D' }}
                            />
                            <YAxis
                              tick={{ fontSize: 11, fill: '#52606D' }}
                              allowDecimals={false}
                            />
                            <Tooltip
                              content={({ active, payload, label }) => {
                                if (!active || !payload || payload.length === 0) {
                                  return null;
                                }
                                const row = payload[0]?.payload as {
                                  count?: number | null;
                                  countB?: number | null;
                                  dateLabelA?: string | null;
                                  dateLabelB?: string | null;
                                };
                                return (
                                  <div className="rounded-xl border border-[#DCE5DF] bg-white px-3 py-2 shadow-sm text-xs space-y-1">
                                    <div className="font-bold text-[#183526]">
                                      {label} · จ.{drilldown.province}
                                    </div>
                                    {row.dateLabelA && (
                                      <div className="flex items-center justify-between gap-4 text-[#124E2A] font-semibold tabular-nums">
                                        <span>ช่วง A ({row.dateLabelA})</span>
                                        <span>
                                          {Number(row.count ?? 0).toLocaleString('th-TH')} จุด
                                        </span>
                                      </div>
                                    )}
                                    {row.dateLabelB && (
                                      <div className="flex items-center justify-between gap-4 text-[#EA580C] font-semibold tabular-nums">
                                        <span>ช่วง B ({row.dateLabelB})</span>
                                        <span>
                                          {Number(row.countB ?? 0).toLocaleString('th-TH')} จุด
                                        </span>
                                      </div>
                                    )}
                                  </div>
                                );
                              }}
                            />
                            <Legend wrapperStyle={{ fontSize: '12px' }} />
                            <Line
                              type="monotone"
                              dataKey="count"
                              name={`ช่วง A (${activePeriod?.compactLabelA ?? ''})`}
                              stroke="#124E2A"
                              strokeWidth={2.4}
                              dot={{ r: 2.5 }}
                              activeDot={{ r: 5 }}
                              connectNulls={false}
                              isAnimationActive={false}
                            />
                            <Line
                              type="monotone"
                              dataKey="countB"
                              name={`ช่วง B (${activePeriod?.compactLabelB ?? ''})`}
                              stroke="#EA580C"
                              strokeWidth={2.2}
                              strokeDasharray="5 4"
                              dot={{ r: 2 }}
                              activeDot={{ r: 5 }}
                              connectNulls={false}
                              isAnimationActive={false}
                            />
                          </LineChart>
                        ) : (
                          <AreaChart
                            data={drilldown.trendSeries}
                            margin={{ top: 8, right: 12, left: -12, bottom: 4 }}
                          >
                            <defs>
                              <linearGradient
                                id="provTrendFill"
                                x1="0"
                                y1="0"
                                x2="0"
                                y2="1"
                              >
                                <stop
                                  offset="5%"
                                  stopColor="#347638"
                                  stopOpacity={0.32}
                                />
                                <stop
                                  offset="95%"
                                  stopColor="#347638"
                                  stopOpacity={0.03}
                                />
                              </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" stroke="#E2E8E4" />
                            <XAxis
                              dataKey="label"
                              tick={{ fontSize: 10.5, fill: '#52606D' }}
                            />
                            <YAxis
                              tick={{ fontSize: 11, fill: '#52606D' }}
                              allowDecimals={false}
                            />
                            <Tooltip
                              formatter={(val: unknown) => [
                                `${Number(val).toLocaleString('th-TH')} จุด`,
                                `จ.${drilldown.province}`,
                              ]}
                              contentStyle={{
                                borderRadius: '10px',
                                borderColor: '#E2E8E4',
                                fontSize: '12px',
                              }}
                            />
                            <Area
                              type="monotone"
                              dataKey="count"
                              stroke="#124E2A"
                              strokeWidth={2.2}
                              fill="url(#provTrendFill)"
                              isAnimationActive={false}
                            />
                          </AreaChart>
                        )}
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Top 5 Amphoes & Land Use Breakdown */}
                  <div className="lg:col-span-5 space-y-4">
                    {/* Top 5 Amphoes */}
                    <div className="rounded-xl border border-[#E2E8E4] bg-white p-4">
                      <h4 className="font-display text-sm font-bold text-[#183526] mb-2.5">
                        Top 5 อำเภอที่มีจุดความร้อนสูงสุด (จ.{drilldown.province})
                      </h4>
                      {drilldown.topAmphoes.length === 0 ? (
                        <div className="text-xs text-[#52606D] py-4 text-center">
                          ไม่พบจุดความร้อนในช่วงเวลาที่เลือก
                        </div>
                      ) : (
                        <table className="w-full text-xs border-collapse">
                          <thead>
                            <tr className="border-b border-[#E2E8E4] text-[#52606D]">
                              <th className="py-1.5 text-left font-semibold">อำเภอ</th>
                              <th className="py-1.5 text-right font-semibold">จำนวนจุด</th>
                              <th className="py-1.5 text-right font-semibold">สัดส่วน</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#F1F5F3]">
                            {drilldown.topAmphoes.map((amp, i) => (
                              <tr key={amp.amphoe}>
                                <td className="py-1.5 font-medium text-[#183526]">
                                  {i + 1}. อ.{amp.amphoe}
                                </td>
                                <td className="py-1.5 text-right font-bold text-[#124E2A] tabular-nums">
                                  {amp.count.toLocaleString('th-TH')}
                                </td>
                                <td className="py-1.5 text-right text-[#52606D] tabular-nums">
                                  {amp.sharePct.toFixed(1)}%
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                    </div>

                    {/* Land Use Breakdown */}
                    <div className="rounded-xl border border-[#E2E8E4] bg-white p-4">
                      <h4 className="font-display text-sm font-bold text-[#183526] mb-2.5">
                        สัดส่วนการใช้ที่ดิน (จ.{drilldown.province})
                      </h4>
                      {drilldown.landUseBreakdown.length === 0 ? (
                        <div className="text-xs text-[#52606D] py-3 text-center">
                          ไม่พบข้อมูลการใช้ที่ดินในช่วงเวลานี้
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {drilldown.landUseBreakdown.map((lu) => (
                            <div key={lu.code} className="space-y-1">
                              <div className="flex items-center justify-between text-xs">
                                <span className="font-medium text-[#183526]">
                                  {lu.label}{' '}
                                  <span className="text-[10.5px] text-[#52606D]">
                                    ({lu.code})
                                  </span>
                                </span>
                                <span className="font-semibold text-[#124E2A] tabular-nums">
                                  {lu.count.toLocaleString('th-TH')} จุด (
                                  {lu.sharePct.toFixed(1)}%)
                                </span>
                              </div>
                              <div className="h-2 rounded-full bg-[#EEF3F0] overflow-hidden">
                                <div
                                  className="h-full rounded-full"
                                  style={{
                                    width: `${Math.max(3, lu.sharePct)}%`,
                                    backgroundColor: getLandUseColor(lu.code),
                                  }}
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* Mode 2: Multi-Province Executive Comparison Body */}
        {detailMode === 'compare' && (
          <div className="p-4 sm:p-5 space-y-4" data-testid="top10-compare-panel">
            {/* Comparison Selector Bar */}
            <div className="rounded-xl border border-[#E2E8E4] bg-[#F8FAF9] p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleQuickCompareTop(3)}
                    disabled={snapshot.top10.length < 2}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#124E2A] hover:bg-[#15532E] text-white disabled:opacity-40 cursor-pointer"
                  >
                    เทียบ Top 3
                  </button>
                  <button
                    type="button"
                    onClick={() => handleQuickCompareTop(5)}
                    disabled={snapshot.top10.length < 2}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white hover:bg-[#EAF5EE] text-[#183526] border border-[#CBD5E1] disabled:opacity-40 cursor-pointer"
                  >
                    เทียบ Top 5
                  </button>

                  <select
                    aria-label="เพิ่มจังหวัดเข้าชุดเปรียบเทียบ"
                    value={addCompareSelect}
                    disabled={compareProvinces.length >= 5}
                    onChange={(e) => handleAddCompareFromDropdown(e.target.value)}
                    className="h-8 px-2.5 rounded-lg border border-[#CBD5E1] bg-white text-xs text-[#183526] disabled:opacity-50"
                  >
                    <option value="">
                      {compareProvinces.length >= 5
                        ? 'เลือกครบสูงสุด 5 จังหวัดแล้ว'
                        : '+ เพิ่มจังหวัดจาก 77 จังหวัด...'}
                    </option>
                    {ALL_PROVINCES_THAI.filter(
                      (p) => !compareProvinces.includes(p)
                    ).map((p) => (
                      <option key={p} value={p}>
                        จ.{p}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <div
                    role="group"
                    aria-label="รูปแบบกราฟเปรียบเทียบ"
                    className="inline-flex items-center p-0.5 rounded-lg bg-white border border-[#DCE6E0] text-[11px]"
                  >
                    <button
                      type="button"
                      onClick={() => setCompareChartType('line')}
                      className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                        compareChartType === 'line'
                          ? 'bg-[#124E2A] text-white'
                          : 'text-[#52606D]'
                      }`}
                    >
                      กราฟเส้น
                    </button>
                    <button
                      type="button"
                      onClick={() => setCompareChartType('bar')}
                      className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                        compareChartType === 'bar'
                          ? 'bg-[#124E2A] text-white'
                          : 'text-[#52606D]'
                      }`}
                    >
                      กราฟแท่ง
                    </button>
                  </div>

                  {compareProvinces.length > 0 && (
                    <button
                      type="button"
                      data-testid="top10-clear-compare-btn"
                      onClick={() => setCompareProvinces([])}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#B91C1C] bg-white border border-[#FECACA] hover:bg-[#FEF2F2] cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" aria-hidden="true" />
                      <span>ล้างการเปรียบเทียบ</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Selected Provinces Chips */}
              <div className="flex flex-wrap items-center gap-2">
                {compareProvinces.length === 0 ? (
                  <span className="text-xs text-[#52606D]">
                    ยังไม่ได้เลือกจังหวัดเปรียบเทียบ — กด "เทียบ Top 3" หรือเลือก 2–5 จังหวัดจากตาราง Top 10 / Dropdown ด้านบน
                  </span>
                ) : (
                  compareProvinces.map((prov, idx) => (
                    <span
                      key={prov}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-[#CBD5E1] text-xs font-semibold text-[#183526]"
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{
                          backgroundColor:
                            COMPARISON_PALETTE[idx % COMPARISON_PALETTE.length],
                        }}
                        aria-hidden="true"
                      />
                      <span>จ.{prov}</span>
                      <button
                        type="button"
                        aria-label={`นำ จ.${prov} ออกจากการเปรียบเทียบ`}
                        onClick={() => handleToggleCompareProvince(prov)}
                        className="text-[#64748B] hover:text-[#B91C1C] cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </span>
                  ))
                )}
              </div>
            </div>

            {comparison.rows.length < 2 ? (
              <div className="py-10 text-center space-y-2.5 rounded-xl border border-dashed border-[#CBD5E1] bg-[#FAFDFB]">
                <BarChart2 className="w-8 h-8 text-[#459E51] mx-auto" aria-hidden="true" />
                <div className="text-sm font-semibold text-[#183526]">
                  กรุณาเลือกอย่างน้อย 2 จังหวัด (สูงสุด 5 จังหวัด) เพื่อแสดงกราฟและตารางเปรียบเทียบ
                </div>
                {snapshot.top10.length >= 2 && (
                  <button
                    type="button"
                    onClick={() => handleQuickCompareTop(3)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#124E2A] hover:bg-[#15532E] text-white cursor-pointer"
                  >
                    เทียบ Top 3 อัตโนมัติ
                  </button>
                )}
              </div>
            ) : (
              <>
                {/* Multi-Province Trend Chart */}
                <div className="rounded-xl border border-[#E2E8E4] bg-white p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <h4 className="font-display text-sm font-bold text-[#183526]">
                      {comparison.trendTitle} · เปรียบเทียบ {comparison.provinces.length} จังหวัด
                    </h4>
                    {comparison.isAlignedComparison && compareChartType === 'line' && (
                      <span className="text-[11px] text-[#52606D]">
                        เส้นทึบ = ช่วงหลัก (A) · เส้นประ = ช่วงเปรียบเทียบ (B)
                      </span>
                    )}
                  </div>
                  <div className="h-[300px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      {compareChartType === 'line' ? (
                        <LineChart
                          data={comparison.trendPoints}
                          margin={{ top: 8, right: 16, left: -10, bottom: 4 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8E4" />
                          <XAxis
                            dataKey="label"
                            tick={{ fontSize: 10.5, fill: '#52606D' }}
                          />
                          <YAxis
                            tick={{ fontSize: 11, fill: '#52606D' }}
                            allowDecimals={false}
                          />
                          {comparison.isAlignedComparison ? (
                            <Tooltip
                              content={({ active, payload, label }) => {
                                if (!active || !payload || payload.length === 0) {
                                  return null;
                                }
                                const point = payload[0]?.payload as Record<
                                  string,
                                  string | number | null
                                >;
                                const dA = point?.dateLabelA as string | null;
                                const dB = point?.dateLabelB as string | null;
                                return (
                                  <div className="rounded-xl border border-[#DCE5DF] bg-white px-3 py-2 shadow-sm text-xs space-y-1.5">
                                    <div className="font-bold text-[#183526]">
                                      {label}
                                      <span className="ml-1.5 font-normal text-[#52606D]">
                                        ({dA ? `A: ${dA}` : 'A: -'} ·{' '}
                                        {dB ? `B: ${dB}` : 'B: -'})
                                      </span>
                                    </div>
                                    {comparison.provinces.map((prov, idx) => {
                                      const valA = point?.[prov];
                                      const valB = point?.[`${prov}__B`];
                                      return (
                                        <div
                                          key={prov}
                                          className="flex items-center justify-between gap-4 tabular-nums"
                                        >
                                          <span className="inline-flex items-center gap-1.5 font-semibold text-[#183526]">
                                            <span
                                              className="w-2 h-2 rounded-full"
                                              style={{
                                                backgroundColor:
                                                  COMPARISON_PALETTE[
                                                    idx % COMPARISON_PALETTE.length
                                                  ],
                                              }}
                                            />
                                            จ.{prov}
                                          </span>
                                          <span className="text-[#334155]">
                                            A:{' '}
                                            <strong className="text-[#124E2A]">
                                              {valA === null || valA === undefined
                                                ? '-'
                                                : Number(valA).toLocaleString('th-TH')}
                                            </strong>{' '}
                                            · B:{' '}
                                            <strong className="text-[#EA580C]">
                                              {valB === null || valB === undefined
                                                ? '-'
                                                : Number(valB).toLocaleString('th-TH')}
                                            </strong>
                                          </span>
                                        </div>
                                      );
                                    })}
                                  </div>
                                );
                              }}
                            />
                          ) : (
                            <Tooltip
                              contentStyle={{
                                borderRadius: '10px',
                                borderColor: '#E2E8E4',
                                fontSize: '12px',
                              }}
                            />
                          )}
                          <Legend wrapperStyle={{ fontSize: '12px' }} />
                          {comparison.provinces.map((prov, idx) => (
                            <Line
                              key={prov}
                              type="monotone"
                              dataKey={prov}
                              name={
                                comparison.isAlignedComparison
                                  ? `จ.${prov} (A)`
                                  : `จ.${prov}`
                              }
                              stroke={
                                COMPARISON_PALETTE[idx % COMPARISON_PALETTE.length]
                              }
                              strokeWidth={2.4}
                              dot={{ r: 2.5 }}
                              activeDot={{ r: 5 }}
                              connectNulls={false}
                              isAnimationActive={false}
                            />
                          ))}
                          {comparison.isAlignedComparison &&
                            comparison.provinces.map((prov, idx) => (
                              <Line
                                key={`${prov}__B`}
                                type="monotone"
                                dataKey={`${prov}__B`}
                                name={`จ.${prov} (B)`}
                                stroke={
                                  COMPARISON_PALETTE[idx % COMPARISON_PALETTE.length]
                                }
                                strokeWidth={1.8}
                                strokeDasharray="5 4"
                                strokeOpacity={0.62}
                                dot={false}
                                activeDot={{ r: 4 }}
                                connectNulls={false}
                                isAnimationActive={false}
                              />
                            ))}
                        </LineChart>
                      ) : comparison.isAlignedComparison ? (
                        <BarChart
                          data={comparison.rows.map((r) => ({
                            name: `จ.${r.province}`,
                            countA: r.count,
                            countB: r.prevCount,
                          }))}
                          margin={{ top: 8, right: 16, left: -10, bottom: 4 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8E4" />
                          <XAxis
                            dataKey="name"
                            tick={{ fontSize: 11, fill: '#183526', fontWeight: 600 }}
                          />
                          <YAxis
                            tick={{ fontSize: 11, fill: '#52606D' }}
                            allowDecimals={false}
                          />
                          <Tooltip
                            formatter={(val: unknown, name: unknown) => [
                              `${Number(val).toLocaleString('th-TH')} จุด`,
                              String(name),
                            ]}
                            contentStyle={{
                              borderRadius: '10px',
                              borderColor: '#E2E8E4',
                              fontSize: '12px',
                            }}
                          />
                          <Legend wrapperStyle={{ fontSize: '12px' }} />
                          <Bar
                            dataKey="countA"
                            name={`ช่วง A (${comparison.labelA})`}
                            fill="#124E2A"
                            radius={[5, 5, 0, 0]}
                            maxBarSize={36}
                            isAnimationActive={false}
                          />
                          <Bar
                            dataKey="countB"
                            name={`ช่วง B (${comparison.labelB})`}
                            fill="#EA580C"
                            radius={[5, 5, 0, 0]}
                            maxBarSize={36}
                            isAnimationActive={false}
                          />
                        </BarChart>
                      ) : (
                        <BarChart
                          data={comparison.trendPoints}
                          margin={{ top: 8, right: 16, left: -10, bottom: 4 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8E4" />
                          <XAxis
                            dataKey="label"
                            tick={{ fontSize: 10.5, fill: '#52606D' }}
                          />
                          <YAxis
                            tick={{ fontSize: 11, fill: '#52606D' }}
                            allowDecimals={false}
                          />
                          <Tooltip
                            contentStyle={{
                              borderRadius: '10px',
                              borderColor: '#E2E8E4',
                              fontSize: '12px',
                            }}
                          />
                          <Legend wrapperStyle={{ fontSize: '12px' }} />
                          {comparison.provinces.map((prov, idx) => (
                            <Bar
                              key={prov}
                              dataKey={prov}
                              name={`จ.${prov}`}
                              fill={
                                COMPARISON_PALETTE[idx % COMPARISON_PALETTE.length]
                              }
                              radius={[4, 4, 0, 0]}
                              maxBarSize={22}
                              isAnimationActive={false}
                            />
                          ))}
                        </BarChart>
                      )}
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Side-by-Side Comparison Table */}
                <div className="rounded-xl border border-[#E2E8E4] overflow-hidden">
                  <div className="px-4 py-2.5 bg-[#F4F8F5] border-b border-[#E2E8E4] flex flex-wrap items-center justify-between gap-2">
                    <h4 className="font-display text-sm font-bold text-[#183526]">
                      ตารางเปรียบเทียบรายจังหวัดเคียงข้างกัน (Side-by-Side)
                    </h4>
                    <span className="text-[11px] text-[#52606D]">
                      {snapshot.compareEnabled
                        ? `ช่วง A: ${comparison.labelA} vs ช่วง B: ${comparison.labelB}`
                        : `ช่วง A: ${comparison.labelA}`}
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table
                      className="w-full text-xs border-collapse"
                      data-testid="top10-compare-table"
                    >
                      <thead>
                        <tr className="bg-white text-[#183526] border-b border-[#E2E8E4]">
                          <th className="px-3 py-2.5 text-left font-semibold">จังหวัด (เขต สสก.)</th>
                          <th className="px-3 py-2.5 text-right font-semibold whitespace-nowrap">
                            ช่วง A (จุด)
                          </th>
                          {showCustomBColumns && (
                            <>
                              <th className="px-3 py-2.5 text-right font-semibold whitespace-nowrap">
                                ช่วง B (จุด)
                              </th>
                              <th className="px-3 py-2.5 text-right font-semibold whitespace-nowrap">
                                ผลต่าง (จุด / %)
                              </th>
                            </>
                          )}
                          <th className="px-3 py-2.5 text-right font-semibold whitespace-nowrap">
                            {showCustomBColumns ? 'เฉลี่ย/วัน (A / B)' : 'เฉลี่ย/วัน'}
                          </th>
                          <th className="px-3 py-2.5 text-right font-semibold whitespace-nowrap">
                            สัดส่วนต่อประเทศ
                          </th>
                          <th className="px-3 py-2.5 text-right font-semibold whitespace-nowrap">
                            ค่า FRP เฉลี่ย (MW)
                          </th>
                          <th className="px-3 py-2.5 text-left font-semibold">อำเภอที่พบสูงสุด</th>
                          <th className="px-3 py-2.5 text-left font-semibold">การใช้ที่ดินหลัก</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E2E8E4]">
                        {comparison.rows.map((row, idx) => {
                          const provAvgA =
                            comparison.daysA > 0 ? row.count / comparison.daysA : 0;
                          const provAvgB =
                            comparison.daysB > 0
                              ? row.prevCount / comparison.daysB
                              : 0;
                          return (
                            <tr key={row.province} className="hover:bg-[#F8FAF9]">
                              <td className="px-3 py-2.5 font-semibold text-[#183526] whitespace-nowrap">
                                <span
                                  className="inline-block w-2.5 h-2.5 rounded-full mr-2 align-middle"
                                  style={{
                                    backgroundColor:
                                      COMPARISON_PALETTE[idx % COMPARISON_PALETTE.length],
                                  }}
                                  aria-hidden="true"
                                />
                                จ.{row.province}{' '}
                                <span className="text-[11px] font-normal text-[#52606D]">
                                  ({row.sskShortName})
                                </span>
                              </td>
                              <td className="px-3 py-2.5 text-right font-bold text-[#124E2A] tabular-nums">
                                {row.count.toLocaleString('th-TH')}
                              </td>
                              {showCustomBColumns && (
                                <>
                                  <td className="px-3 py-2.5 text-right font-semibold text-[#334155] tabular-nums">
                                    {row.prevCount.toLocaleString('th-TH')}
                                  </td>
                                  <td
                                    className={`px-3 py-2.5 text-right font-semibold tabular-nums whitespace-nowrap ${getDeltaToneClass(
                                      row.diff,
                                      true
                                    )}`}
                                  >
                                    {formatCustomDiffText(
                                      row.diff,
                                      row.changePct,
                                      row.hasPrevBaselineData
                                    )}
                                  </td>
                                </>
                              )}
                              <td className="px-3 py-2.5 text-right text-[#334155] tabular-nums whitespace-nowrap">
                                {showCustomBColumns
                                  ? `${provAvgA.toFixed(1)} / ${provAvgB.toFixed(1)}`
                                  : provAvgA.toFixed(1)}
                              </td>
                              <td className="px-3 py-2.5 text-right text-[#334155] tabular-nums">
                                {row.sharePct.toFixed(2)}%
                              </td>
                              <td className="px-3 py-2.5 text-right font-semibold text-[#EA580C] tabular-nums">
                                {row.avgFrp.toFixed(2)}
                              </td>
                              <td className="px-3 py-2.5 text-[#334155] whitespace-nowrap">
                                {row.topAmphoe === '-'
                                  ? '-'
                                  : `อ.${row.topAmphoe} (${row.topAmphoeCount.toLocaleString('th-TH')})`}
                              </td>
                              <td className="px-3 py-2.5 text-[#334155] whitespace-nowrap">
                                {row.mainLandUseLabel}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </section>
      </div>

      {/* Dedicated A4 Print-Only Executive Report (Province or Comparison) */}
      <ExecutivePrintReport
        target={activePrintTarget}
        generatedAt={generatedTimestamp}
      />

      {/* High-Res 2x Canvas Infographic Preview Modal (4:5 LINE & 16:9 Slide) */}
      <ExecutiveInfographicModal
        isOpen={Boolean(infographicPayload)}
        payload={infographicPayload}
        onClose={() => setInfographicPayload(null)}
      />
    </div>
  );
}
