import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarDays,
  Grid2x2,
  Info,
  Layers,
  Table2,
} from 'lucide-react';
import { AdminSettingsModal } from './components/AdminSettingsModal';
import { DataQualityAuditCard } from './components/DataQualityAuditCard';
import { GlobalFilterBar } from './components/GlobalFilterBar';
import { Header } from './components/Header';
import { InfographicModal } from './components/InfographicModal';
import { LandUseSixCardsStrip } from './components/LandUseSixCardsStrip';
import { TabDailyMatrix } from './components/TabDailyMatrix';
import { TabDeepAnalytics } from './components/TabDeepAnalytics';
import { TabKpi124 } from './components/TabKpi124';
import { TabLandUse } from './components/TabLandUse';
import { TabMonthlyCompare } from './components/TabMonthlyCompare';
import {
  TabOverviewMap,
  type BoundarySelection,
} from './components/TabOverviewMap';
import { TabTop10Compare } from './components/TabTop10Compare';
import { SSK_OFFICES } from './constants/sskMap';
import {
  fetchHotspotDataset,
  loadSheetConfig,
  resetSheetConfig,
  saveSheetConfig,
} from './services/dataService';
import { subscribeAdminAuth } from './services/firebaseAuth';
import {
  INITIAL_FILTER_STATE,
  type ActiveTab,
  type DatasetResult,
  type FilterState,
  type SheetConfig,
} from './types/hotspot';
import { filterHotspots, isLowConfidenceValue } from './utils/analytics';
import { exportFilteredCsv, exportFilteredExcel } from './utils/exportData';
import {
  buildDeepLinkMapFilter,
  type Top10MapDeepLinkPayload,
} from './utils/tabScope';

type OverviewAnalysisSection = 'monthly' | 'daily' | 'landuse' | 'raw';

const OVERVIEW_ANALYSIS_TABS: {
  id: OverviewAnalysisSection;
  label: string;
  icon: typeof CalendarDays;
}[] = [
  { id: 'monthly', label: 'แนวโน้มรายเดือน & รายปี', icon: CalendarDays },
  { id: 'daily', label: 'รายวัน / สสก. 1–6', icon: Grid2x2 },
  { id: 'landuse', label: 'เจาะลึกการใช้ที่ดิน', icon: Layers },
  { id: 'raw', label: 'วิเคราะห์ FRP & ข้อมูลดิบ', icon: Table2 },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [overviewSection, setOverviewSection] =
    useState<OverviewAnalysisSection>('monthly');
  const [sheetConfig, setSheetConfig] = useState<SheetConfig>(() =>
    loadSheetConfig()
  );
  const [dataset, setDataset] = useState<DatasetResult>({
    records: [],
    rawRowCount: 0,
    duplicateCount: 0,
    excludedNonAgriCount: 0,
    strippedPiiColumns: [],
    sourceMode: 'fallback',
    tabStatuses: [],
    lastSyncedAt: '',
  });
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Tab 1 (แผนที่และภาพรวม) independent filter state
  const [filters, setFilters] = useState<FilterState>(INITIAL_FILTER_STATE);

  // Tab 3 (ตัวชี้วัด 1.2.4) independent SSK filter state (decoupled from Tab 1)
  const [kpiSskIds, setKpiSskIds] = useState<number[]>([]);

  const [infographicOpen, setInfographicOpen] = useState(false);
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [focusedHotspotId, setFocusedHotspotId] = useState<string | null>(null);

  const [adminEmail, setAdminEmail] = useState<string | null>(null);
  const [isAuthorizedAdmin, setIsAuthorizedAdmin] = useState(false);

  const mapTopRef = useRef<HTMLDivElement>(null);

  // Subscribe to Firebase Auth (no-op if VITE_FIREBASE_API_KEY not configured)
  useEffect(() => {
    const unsub = subscribeAdminAuth((user, authorized) => {
      setAdminEmail(user?.email ?? null);
      setIsAuthorizedAdmin(authorized);
    });
    return unsub;
  }, []);

  const syncData = useCallback(async (cfg: SheetConfig, forceRefresh = false) => {
    setIsLoading(true);
    setLoadError('');
    try {
      const result = await fetchHotspotDataset(cfg, { forceRefresh });
      setDataset(result);
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : 'เกิดข้อผิดพลาดในการโหลดฐานข้อมูล Hotspot'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Initial fetch + 24-hour Auto-Refresh timer
  useEffect(() => {
    syncData(sheetConfig);
    const intervalMs = Math.max(1, sheetConfig.autoRefreshHours) * 60 * 60 * 1000;
    const timer = setInterval(() => {
      syncData(sheetConfig);
    }, intervalMs);
    return () => clearInterval(timer);
  }, [sheetConfig, syncData]);

  const preLowConfRecords = useMemo(
    () =>
      filterHotspots(dataset.records, {
        ...filters,
        hideLowConfidence: false,
      }),
    [dataset.records, filters]
  );

  const lowConfidenceCountInScope = useMemo(
    () =>
      preLowConfRecords.reduce(
        (acc, r) => (isLowConfidenceValue(r.confidence) ? acc + 1 : acc),
        0
      ),
    [preLowConfRecords]
  );

  const filteredRecords = useMemo(
    () =>
      filters.hideLowConfidence
        ? preLowConfRecords.filter((r) => !isLowConfidenceValue(r.confidence))
        : preLowConfRecords,
    [preLowConfRecords, filters.hideLowConfidence]
  );

  const filterSummaryText = useMemo(() => {
    const parts: string[] = [];
    if (filters.sskIds.length > 0) {
      const names = filters.sskIds
        .map((id) => SSK_OFFICES.find((s) => s.id === id)?.shortName ?? `สสก.${id}`)
        .join(', ');
      parts.push(names);
    } else {
      parts.push('ทุกเขต สสก. 1–6');
    }
    if (filters.province) parts.push(`จ.${filters.province}`);
    if (filters.amphoe) parts.push(`อ.${filters.amphoe}`);
    if (filters.yearBE) parts.push(`พ.ศ. ${filters.yearBE}`);
    if (filters.monthBE) parts.push(`เดือน ${filters.monthBE}`);
    if (filters.startDate || filters.endDate) {
      parts.push(`${filters.startDate || '...'} – ${filters.endDate || '...'}`);
    }
    if (filters.landUseCode) parts.push(`การใช้ที่ดิน ${filters.landUseCode}`);
    if (filters.hideLowConfidence) parts.push('ซ่อนความเชื่อมั่นต่ำ (low)');
    return parts.join(' · ');
  }, [filters]);

  const scrollToMap = useCallback(() => {
    window.requestAnimationFrame(() => {
      if (mapTopRef.current) {
        mapTopRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    });
  }, []);

  const handleSaveConfig = (next: SheetConfig) => {
    saveSheetConfig(next);
    setSheetConfig(next);
  };

  const handleResetConfig = () => {
    const defaults = resetSheetConfig();
    setSheetConfig(defaults);
  };

  const handleQuickFilterSsk = (sskId: number) => {
    setFilters((prev) => ({
      ...prev,
      sskIds:
        prev.sskIds.length === 1 && prev.sskIds[0] === sskId ? [] : [sskId],
      province: '',
      amphoe: '',
    }));
  };

  const handleQuickFilterProvince = (province: string) => {
    setFilters((prev) => ({
      ...prev,
      province: prev.province === province ? '' : province,
      amphoe: '',
    }));
  };

  const handleQuickFilterAmphoe = (province: string, amphoe: string) => {
    setFilters((prev) => ({
      ...prev,
      province,
      amphoe: prev.province === province && prev.amphoe === amphoe ? '' : amphoe,
    }));
  };

  const handleClearAreaSelection = useCallback(() => {
    setFilters((prev) => ({
      ...prev,
      sskIds: [],
      province: '',
      amphoe: '',
    }));
  }, []);

  const handleQuickFilterLandUse = (code: string) => {
    setFilters((prev) => ({
      ...prev,
      landUseCode: prev.landUseCode === code ? '' : code,
    }));
  };

  const handleSelectLandUseCardForMap = (code: string) => {
    setFilters((prev) => ({
      ...prev,
      landUseCode: code,
    }));
    scrollToMap();
  };

  const handleFilterToMap = (opts: {
    province?: string;
    landUseCode?: string;
    respArea?: string;
    dateBE?: string;
    sskId?: number;
  }) => {
    setFilters((prev) => ({
      ...prev,
      province: opts.province ?? prev.province,
      amphoe: opts.province ? '' : prev.amphoe,
      landUseCode: opts.landUseCode ?? prev.landUseCode,
      respArea: opts.respArea ?? prev.respArea,
      startDate: opts.dateBE ?? prev.startDate,
      endDate: opts.dateBE ?? prev.endDate,
      yearBE: opts.dateBE ? '' : prev.yearBE,
      monthBE: opts.dateBE ? '' : prev.monthBE,
      sskIds: opts.sskId ? [opts.sskId] : prev.sskIds,
    }));
    setActiveTab('overview');
    scrollToMap();
  };

  // Deep-link from Tab 2 ("ดูบนแผนที่พิกัด"): switch to Tab 1, select province & Range A dates, zoom map
  const handleDeepLinkFromTop10 = useCallback(
    (payload: Top10MapDeepLinkPayload) => {
      setFilters(buildDeepLinkMapFilter(payload));
      setActiveTab('overview');
      window.requestAnimationFrame(() => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    },
    []
  );

  const handleFocusHotspotOnMap = (hotSpotId: string) => {
    setFocusedHotspotId(hotSpotId);
    setActiveTab('overview');
    scrollToMap();
  };

  const handleSelectMapBoundary = useCallback((selection: BoundarySelection) => {
    setFilters((prev) => {
      if (selection.level === 'ssk' && selection.sskId) {
        return {
          ...prev,
          sskIds: [selection.sskId],
          province: '',
          amphoe: '',
        };
      }
      if (selection.level === 'province' && selection.province) {
        return {
          ...prev,
          sskIds: selection.sskId ? [selection.sskId] : [],
          province: selection.province,
          amphoe: '',
        };
      }
      if (selection.level === 'district' && selection.amphoe) {
        return {
          ...prev,
          sskIds: selection.sskId ? [selection.sskId] : [],
          province: selection.province ?? prev.province,
          amphoe: selection.amphoe,
        };
      }
      return prev;
    });
  }, []);

  return (
    <div
      data-print-mode={activeTab === 'kpi124' ? 'kpi124' : undefined}
      className="min-h-screen flex flex-col bg-[#F5F7F6] text-[#334155]"
    >
      <Header
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        sourceMode={dataset.sourceMode}
        lastSyncedAt={dataset.lastSyncedAt}
        autoRefreshHours={sheetConfig.autoRefreshHours}
        isLoading={isLoading}
        filteredCount={filteredRecords.length}
        totalCount={dataset.records.length}
        isAuthorizedAdmin={isAuthorizedAdmin}
        onRefresh={() => syncData(sheetConfig, true)}
        onOpenAdmin={() => setAdminModalOpen(true)}
        onExportCsv={() => exportFilteredCsv(filteredRecords)}
        onExportExcel={() => exportFilteredExcel(filteredRecords)}
        onOpenInfographic={() => setInfographicOpen(true)}
      />

      {/* Main Content */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-3.5 sm:px-6 py-3.5 space-y-4">
        {loadError && (
          <div className="kpi124-hide-on-print p-4 rounded-2xl bg-red-50 border border-red-200 text-sm text-red-800">
            {loadError}
          </div>
        )}

        {dataset.errorNote && dataset.sourceMode === 'fallback' && !isLoading && (
          <div className="kpi124-hide-on-print px-4 py-2.5 rounded-2xl bg-white border border-[#E2E8E4] shadow-[0_1px_3px_rgba(18,78,42,0.05)] flex items-center gap-2.5 text-xs text-[#52606D]">
            <span className="w-6 h-6 rounded-lg bg-[#EAF5EE] text-[#347638] flex items-center justify-center shrink-0">
              <Info className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
            <span>
              {dataset.errorNote} — กำลังแสดงชุดข้อมูลทดสอบเดือนตุลาคม 2568 (
              <strong className="text-[#183526] tabular-nums">
                {dataset.records.length.toLocaleString('th-TH')} จุด
              </strong>
              )
            </span>
          </div>
        )}

        {/* Global Filter Bar — ONLY shown on Tab 1 ("แผนที่และภาพรวม") so Tab 2 and Tab 3 have zero duplicate filters */}
        {activeTab === 'overview' && (
          <div ref={mapTopRef}>
            <GlobalFilterBar
              records={dataset.records}
              filters={filters}
              filteredCount={filteredRecords.length}
              lowConfidenceCount={lowConfidenceCountInScope}
              onChange={setFilters}
              onReset={() => setFilters(INITIAL_FILTER_STATE)}
            />
          </div>
        )}

        {/* Loading Skeleton */}
        {isLoading && dataset.records.length === 0 ? (
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            {[1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                className="h-32 doae-card animate-pulse p-4"
              />
            ))}
          </div>
        ) : (
          <>
            {/* Tab 1: แผนที่และภาพรวม (Map + Overview + 6 Land-Use Cards + Trend Charts + Data Quality Audit) */}
            {activeTab === 'overview' && (
              <div className="space-y-5">
                <TabOverviewMap
                  records={filteredRecords}
                  totalDatasetCount={dataset.records.length}
                  isActive={activeTab === 'overview'}
                  focusedHotspotId={focusedHotspotId}
                  lastSyncedAt={dataset.lastSyncedAt}
                  activeFilters={filters}
                  onClearFocusedHotspot={() => setFocusedHotspotId(null)}
                  onSelectBoundary={handleSelectMapBoundary}
                  onQuickFilterSsk={handleQuickFilterSsk}
                  onQuickFilterProvince={handleQuickFilterProvince}
                  onQuickFilterAmphoe={handleQuickFilterAmphoe}
                  onQuickFilterLandUse={handleQuickFilterLandUse}
                  onClearAreaSelection={handleClearAreaSelection}
                />

                {/* 6-Card Land-Use Summary Strip (A101, A999, A202, A203, O000, F000) */}
                <LandUseSixCardsStrip
                  records={filteredRecords}
                  activeLandUseCode={filters.landUseCode}
                  onSelectLandUseForMap={handleSelectLandUseCardForMap}
                />

                {/* Integrated Trend & Analytical Views (all scoped 100% to GlobalFilterBar) */}
                <section
                  aria-label="กราฟแนวโน้มและข้อมูลวิเคราะห์เชิงลึก"
                  data-testid="overview-analytics-section"
                  className="space-y-3.5"
                >
                  <div className="doae-card p-3 sm:p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                    <div>
                      <h2 className="font-display text-sm sm:text-base font-bold text-[#183526]">
                        กราฟแนวโน้มและตารางวิเคราะห์ตามตัวกรอง
                      </h2>
                      <p className="text-[11px] text-[#52606D]">
                        ตัวเลขทุกส่วนสอดคล้องกับตัวกรองหลักด้านบน 100% ({filteredRecords.length.toLocaleString('th-TH')} จุด)
                      </p>
                    </div>
                    <div
                      role="tablist"
                      aria-label="มุมมองกราฟและตารางวิเคราะห์"
                      className="flex items-center gap-1.5 overflow-x-auto no-scrollbar"
                    >
                      {OVERVIEW_ANALYSIS_TABS.map((sub) => {
                        const Icon = sub.icon;
                        const active = overviewSection === sub.id;
                        return (
                          <button
                            key={sub.id}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            data-testid={`overview-subtab-${sub.id}`}
                            onClick={() => setOverviewSection(sub.id)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                              active
                                ? 'bg-[#124E2A] text-white shadow-xs'
                                : 'bg-[#F8FAF9] text-[#183526] border border-[#DCE5DF] hover:bg-[#EAF5EE]'
                            }`}
                          >
                            <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>{sub.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {overviewSection === 'monthly' && (
                    <TabMonthlyCompare
                      records={filteredRecords}
                      tabStatuses={dataset.tabStatuses}
                    />
                  )}

                  {overviewSection === 'daily' && (
                    <TabDailyMatrix
                      records={filteredRecords}
                      onInspectOnMap={(dateBE, sskId) =>
                        handleFilterToMap({ dateBE, sskId })
                      }
                    />
                  )}

                  {overviewSection === 'landuse' && (
                    <TabLandUse
                      records={filteredRecords}
                      hideKpiCards
                      onFilterToMap={(opts) => handleFilterToMap(opts)}
                    />
                  )}

                  {overviewSection === 'raw' && (
                    <TabDeepAnalytics
                      records={filteredRecords}
                      duplicateCount={dataset.duplicateCount}
                      strippedPiiColumns={dataset.strippedPiiColumns}
                      hideLowConfidence={filters.hideLowConfidence}
                      hiddenLowConfidenceCount={
                        filters.hideLowConfidence ? lowConfidenceCountInScope : 0
                      }
                      hideAuditCard
                      onFocusHotspotOnMap={handleFocusHotspotOnMap}
                    />
                  )}
                </section>

                {/* Full-width Data Quality Audit Card (always visible on Tab 1, synced to filteredRecords) */}
                <DataQualityAuditCard
                  records={filteredRecords}
                  duplicateCount={dataset.duplicateCount}
                  strippedPiiColumns={dataset.strippedPiiColumns}
                  hideLowConfidence={filters.hideLowConfidence}
                  hiddenLowConfidenceCount={
                    filters.hideLowConfidence ? lowConfidenceCountInScope : 0
                  }
                />
              </div>
            )}

            {/* Tab 2: Top 10 & เปรียบเทียบจังหวัด (Fully independent 3-control scope bar + Range A/B selector) */}
            {activeTab === 'top10' && (
              <TabTop10Compare
                records={dataset.records}
                onViewProvinceOnMap={handleDeepLinkFromTop10}
              />
            )}

            {/* Tab 3: ตัวชี้วัด 1.2.4 (กษจ./สกท.) (Uses only Tab 3's internal Round/YTD/SSK/Province controls) */}
            {activeTab === 'kpi124' && (
              <TabKpi124
                records={dataset.records}
                selectedSskIds={kpiSskIds}
                onChangeSskIds={setKpiSskIds}
                hideLowConfidence={false}
                landUseCode=""
              />
            )}
          </>
        )}
      </main>

      {/* Quiet Institutional Footer */}
      <footer className="bg-white border-t border-[#E2E8E4] mt-8">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#52606D]">
          <div className="font-medium text-[#183526]">
            HOTSPOT REPORT · กรมส่งเสริมการเกษตร (สสก. 1–6) ครอบคลุม 77 จังหวัด
          </div>
          <div className="tabular-nums">
            ข้อมูลดาวเทียม VIIRS · ตัดข้อมูลซ้ำอัตโนมัติด้วย HotSpotID · อัปเดตอัตโนมัติทุก{' '}
            {sheetConfig.autoRefreshHours} ชม.
          </div>
        </div>
      </footer>

      {/* Infographic Canvas Export Modal */}
      <InfographicModal
        isOpen={infographicOpen}
        records={filteredRecords}
        lastSyncedAt={dataset.lastSyncedAt}
        filterSummary={filterSummaryText}
        onClose={() => setInfographicOpen(false)}
      />

      {/* Admin Settings Modal (Firebase Auth Gated) */}
      <AdminSettingsModal
        isOpen={adminModalOpen}
        config={sheetConfig}
        adminEmail={adminEmail}
        isAuthorizedAdmin={isAuthorizedAdmin}
        onSaveConfig={handleSaveConfig}
        onResetConfig={handleResetConfig}
        onClose={() => setAdminModalOpen(false)}
      />
    </div>
  );
}
