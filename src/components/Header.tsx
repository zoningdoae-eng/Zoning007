import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Building2,
  ChevronDown,
  Download,
  FileSpreadsheet,
  FileText,
  GitCompareArrows,
  Grid2x2,
  Image as ImageIcon,
  Layers,
  LayoutPanelTop,
  Map as MapIcon,
  RefreshCw,
  Settings,
  Trophy,
} from 'lucide-react';
import type { ActiveTab, DataSourceMode } from '../types/hotspot';
import { formatThaiSyncTimestamp } from '../utils/dateThai';

const NAV_TABS: { id: ActiveTab; label: string; icon: typeof MapIcon }[] = [
  { id: 'overview', label: 'แผนที่และภาพรวม', icon: MapIcon },
  { id: 'daily', label: 'รายวัน / สสก.', icon: Grid2x2 },
  { id: 'landuse', label: 'พื้นที่ / การใช้ที่ดิน', icon: Layers },
  { id: 'analytics', label: 'วิเคราะห์เชิงลึก', icon: LayoutPanelTop },
  { id: 'top10', label: 'Top 10 & เปรียบเทียบจังหวัด', icon: Trophy },
  { id: 'kpi124', label: 'ตัวชี้วัด 1.2.4 (กษจ./สกท.)', icon: Award },
];

interface HeaderProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  sourceMode: DataSourceMode;
  lastSyncedAt: string;
  autoRefreshHours: number;
  isLoading: boolean;
  filteredCount: number;
  totalCount: number;
  isAuthorizedAdmin: boolean;
  onRefresh: () => void;
  onOpenAdmin: () => void;
  onExportCsv: () => void;
  onExportExcel: () => void;
  onOpenInfographic: () => void;
  onJumpToExecutiveProvince?: () => void;
  onJumpToExecutiveCompare?: () => void;
}

function formatNextRefreshRemaining(lastSyncedAt: string, autoRefreshHours: number, nowMs: number): string {
  if (!lastSyncedAt) return `${autoRefreshHours} ชม.`;
  const syncedMs = new Date(lastSyncedAt).getTime();
  if (Number.isNaN(syncedMs)) return `${autoRefreshHours} ชม.`;
  const nextMs = syncedMs + Math.max(1, autoRefreshHours) * 60 * 60 * 1000;
  const diffMin = Math.max(1, Math.round((nextMs - nowMs) / 60000));
  const hrs = Math.floor(diffMin / 60);
  const mins = diffMin % 60;
  if (hrs > 0 && mins > 0) return `${hrs} ชม. ${mins} น.`;
  if (hrs > 0) return `${hrs} ชม.`;
  return `${mins} นาที`;
}

function formatShortTimeThai(iso: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return formatThaiSyncTimestamp(iso);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm} น.`;
}

export function Header({
  activeTab,
  onSelectTab,
  sourceMode,
  lastSyncedAt,
  autoRefreshHours,
  isLoading,
  filteredCount,
  totalCount,
  isAuthorizedAdmin,
  onRefresh,
  onOpenAdmin,
  onExportCsv,
  onExportExcel,
  onOpenInfographic,
  onJumpToExecutiveProvince,
  onJumpToExecutiveCompare,
}: HeaderProps) {
  const [exportOpen, setExportOpen] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setExportOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);

  const nextRefreshLabel = useMemo(
    () => formatNextRefreshRemaining(lastSyncedAt, autoRefreshHours, nowMs),
    [lastSyncedAt, autoRefreshHours, nowMs]
  );

  return (
    <header
      className="relative overflow-hidden text-white shadow-sm md:sticky md:top-0 z-40"
      style={{
        background: 'linear-gradient(135deg, #124E2A 0%, #15532E 52%, #226A3B 100%)',
      }}
    >
      {/* Subtle agricultural terrace / contour line pattern on the right */}
      <svg
        aria-hidden="true"
        viewBox="0 0 640 220"
        preserveAspectRatio="none"
        className="pointer-events-none absolute right-0 top-0 h-full w-[520px] sm:w-[680px] opacity-[0.11]"
      >
        <path
          d="M120 220 C 210 150, 320 190, 430 120 C 510 70, 580 85, 640 40"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="1.6"
        />
        <path
          d="M70 220 C 180 125, 310 165, 445 92 C 525 48, 590 60, 640 16"
          fill="none"
          stroke="#88C588"
          strokeWidth="1.4"
        />
        <path
          d="M180 220 C 275 170, 370 205, 480 146 C 550 108, 600 112, 640 78"
          fill="none"
          stroke="#56C1AF"
          strokeWidth="1.5"
        />
        <path
          d="M250 220 C 340 185, 430 212, 530 166 C 585 140, 615 142, 640 118"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="1.2"
        />
        <path
          d="M320 220 C 405 198, 495 215, 580 182 C 612 170, 628 168, 640 155"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="1"
        />
      </svg>

      {/* Subtle cyan-teal & lime wave accent along top edge */}
      <div
        aria-hidden="true"
        className="h-[3px] w-full"
        style={{
          background: 'linear-gradient(90deg, #56C1AF 0%, #88C588 45%, #459E51 100%)',
        }}
      />

      <div className="relative max-w-[1440px] mx-auto px-3.5 sm:px-6 pt-3 pb-3 space-y-3">
        {/* Row 1: Brand + Controls */}
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-2.5">
          {/* Left: DOAE Horizontal Logo + Title */}
          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            <img
              src="/images/doae-logo.png"
              alt="กรมส่งเสริมการเกษตร (DOAE)"
              className="h-11 sm:h-14 md:h-16 w-auto max-w-[160px] sm:max-w-[200px] md:max-w-[240px] object-contain shrink-0 select-none doae-logo-blend"
            />
            <div className="min-w-0">
              <h1 className="font-display text-[13.5px] sm:text-lg lg:text-[19px] font-bold tracking-tight leading-snug text-white">
                HOTSPOT REPORT <span className="text-[#88C588] font-medium mx-0.5 sm:mx-1">|</span>{' '}
                กรมส่งเสริมการเกษตร
              </h1>
              <p className="text-[11px] sm:text-xs text-[#E8F5EC]/90 leading-snug mt-0.5">
                ระบบติดตามและวิเคราะห์จุดความร้อนในพื้นที่เกษตร (สสก. 1–6)
              </p>
            </div>
          </div>

          {/* Right: Status Capsule + Refresh + Export + Infographic + Compact Admin Gear */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* White Status Capsule Pill */}
            <div
              data-testid="data-source-badge"
              data-source-mode={sourceMode}
              title={`แหล่งข้อมูล: ${
                sourceMode === 'live'
                  ? 'เชื่อมต่อข้อมูลสดจาก Google Sheets'
                  : 'ฐานข้อมูลสำรอง (Fallback)'
              } · อัปเดตล่าสุด ${formatThaiSyncTimestamp(lastSyncedAt)}`}
              className="inline-flex items-center gap-2 rounded-full bg-white text-[#183526] px-3 py-1.5 text-[11px] sm:text-xs font-medium shadow-xs max-w-full"
            >
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  isLoading && totalCount === 0
                    ? 'bg-[#64748B] animate-pulse'
                    : sourceMode === 'live'
                      ? 'bg-[#459E51]'
                      : 'bg-[#EA580C]'
                }`}
                aria-hidden="true"
              />
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                  isLoading && totalCount === 0
                    ? 'bg-[#F1F5F9] text-[#475569]'
                    : sourceMode === 'live'
                      ? 'bg-[#EAF5EE] text-[#1C4C2F]'
                      : 'bg-[#FEF6E7] text-[#B07C3C]'
                }`}
              >
                {isLoading && totalCount === 0 ? (
                  'กำลังเชื่อมต่อ...'
                ) : sourceMode === 'live' ? (
                  <>
                    <span className="hidden md:inline">เชื่อมต่อข้อมูลสด Google Sheets</span>
                    <span className="md:hidden">Live · Google Sheets</span>
                  </>
                ) : (
                  'ข้อมูลสำรอง'
                )}
              </span>
              <span className="truncate tabular-nums">
                อัปเดตล่าสุด {formatShortTimeThai(lastSyncedAt)}
                <span className="hidden xl:inline text-[#52606D]">
                  {' '}
                  · รีเฟรชอัตโนมัติใน {nextRefreshLabel}
                </span>
              </span>
            </div>

            {/* Action buttons group */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={onRefresh}
                disabled={isLoading}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 sm:py-2 rounded-xl text-xs font-semibold bg-white/[0.10] hover:bg-white/[0.18] text-white border border-white/30 transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 cursor-pointer"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>รีเฟรชข้อมูลทันที</span>
              </button>

              {/* Export Dropdown */}
              <div className="relative" ref={menuRef}>
                <button
                  type="button"
                  onClick={() => setExportOpen((o) => !o)}
                  aria-expanded={exportOpen}
                  aria-haspopup="menu"
                  className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl text-xs font-semibold bg-white/[0.10] hover:bg-white/[0.18] text-white border border-white/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>ส่งออก</span>
                  <ChevronDown className="w-3 h-3 opacity-80" aria-hidden="true" />
                </button>

                {exportOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-1.5 w-64 rounded-xl bg-white text-[#183526] shadow-xl border border-[#E2E8E4] py-1.5 z-50"
                  >
                    <div className="px-3 py-1.5 text-[11px] text-[#52606D] border-b border-[#E2E8E4] tabular-nums">
                      ข้อมูลตามตัวกรองปัจจุบัน: {filteredCount.toLocaleString('th-TH')} /{' '}
                      {totalCount.toLocaleString('th-TH')} จุด
                    </div>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setExportOpen(false);
                        onExportCsv();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-left text-xs sm:text-sm hover:bg-[#EAF5EE]/60 text-[#183526] cursor-pointer"
                    >
                      <FileText className="w-4 h-4 text-[#347638] shrink-0" />
                      <div>
                        <div className="font-semibold">Download CSV</div>
                        <div className="text-[11px] text-[#52606D]">
                          รองรับภาษาไทย UTF-8 BOM
                        </div>
                      </div>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setExportOpen(false);
                        onExportExcel();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-left text-xs sm:text-sm hover:bg-[#EAF5EE]/60 text-[#183526] cursor-pointer"
                    >
                      <FileSpreadsheet className="w-4 h-4 text-[#15532E] shrink-0" />
                      <div>
                        <div className="font-semibold">Download Excel (.xlsx)</div>
                        <div className="text-[11px] text-[#52606D]">
                          3 ชีต: รายวัน สสก. / การใช้ที่ดิน / ข้อมูลดิบ
                        </div>
                      </div>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setExportOpen(false);
                        onOpenInfographic();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-left text-xs sm:text-sm hover:bg-[#EAF5EE]/60 text-[#183526] border-t border-[#E2E8E4] cursor-pointer"
                    >
                      <ImageIcon className="w-4 h-4 text-[#EA580C] shrink-0" />
                      <div>
                        <div className="font-semibold">สร้างภาพ Infographic (PNG)</div>
                        <div className="text-[11px] text-[#52606D]">
                          สรุปภาพรวมขนาด 4:5 และ 16:9
                        </div>
                      </div>
                    </button>

                    {(onJumpToExecutiveProvince || onJumpToExecutiveCompare) && (
                      <div className="border-t border-[#E2E8E4] mt-1 pt-1">
                        <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wide text-[#347638]">
                          ส่งออกรายงานและข้อมูล (CSV · PDF A4 · Infographic PNG)
                        </div>
                        {onJumpToExecutiveProvince && (
                          <button
                            type="button"
                            role="menuitem"
                            data-testid="header-export-exec-province"
                            onClick={() => {
                              setExportOpen(false);
                              onJumpToExecutiveProvince();
                            }}
                            className="w-full flex items-center gap-2.5 px-3 py-2 text-left text-xs sm:text-sm hover:bg-[#EAF5EE]/70 text-[#183526] cursor-pointer"
                          >
                            <Building2 className="w-4 h-4 text-[#124E2A] shrink-0" />
                            <div>
                              <div className="font-semibold">
                                ส่งออกรายจังหวัด (CSV / PDF / Infographic)
                              </div>
                              <div className="text-[11px] text-[#52606D]">
                                เลือกได้ครบ 77 จังหวัด · สรุปและข้อมูลดิบรายจุด
                              </div>
                            </div>
                          </button>
                        )}
                        {onJumpToExecutiveCompare && (
                          <button
                            type="button"
                            role="menuitem"
                            data-testid="header-export-exec-compare"
                            onClick={() => {
                              setExportOpen(false);
                              onJumpToExecutiveCompare();
                            }}
                            className="w-full flex items-center gap-2.5 px-3 py-2 text-left text-xs sm:text-sm hover:bg-[#EAF5EE]/70 text-[#183526] cursor-pointer"
                          >
                            <GitCompareArrows className="w-4 h-4 text-[#B07C3C] shrink-0" />
                            <div>
                              <div className="font-semibold">
                                ส่งออกเปรียบเทียบ Top 10 / หลายจังหวัด
                              </div>
                              <div className="text-[11px] text-[#52606D]">
                                เทียบช่วง A vs B ครบทั้ง 6 ประเภทการใช้ที่ดิน
                              </div>
                            </div>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Direct Infographic Quick Button (Desktop/Tablet) */}
              <button
                type="button"
                onClick={onOpenInfographic}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 sm:py-2 rounded-xl text-xs font-semibold bg-[#459E51] hover:bg-[#3b8c46] text-white shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ImageIcon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Infographic</span>
              </button>

              {/* Compact Admin Gear Icon Button */}
              <button
                type="button"
                onClick={onOpenAdmin}
                title={
                  isAuthorizedAdmin
                    ? 'ตั้งค่าแหล่งข้อมูล Google Sheets (ผู้ดูแลระบบ)'
                    : 'ตั้งค่าแหล่งข้อมูล Google Sheets (Admin)'
                }
                aria-label="ตั้งค่าแหล่งข้อมูล (Admin)"
                className="relative inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-white/[0.10] hover:bg-white/[0.20] text-[#E8F5EC] border border-white/25 transition-colors shrink-0 cursor-pointer"
              >
                <Settings className="w-4 h-4" aria-hidden="true" />
                {isAuthorizedAdmin && (
                  <span
                    className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#88C588] border-2 border-[#124E2A]"
                    aria-hidden="true"
                  />
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Row 2: Integrated Capsule Navigation Tabs */}
        <nav aria-label="เมนูแท็บรายงาน" className="-mx-3.5 px-3.5 sm:mx-0 sm:px-0">
          <div
            role="tablist"
            className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5"
          >
            {NAV_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onSelectTab(tab.id)}
                  className={`font-display inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-[13px] transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#459E51] text-white font-bold shadow-[0_2px_8px_rgba(0,0,0,0.18)]'
                      : 'bg-white/[0.08] border border-white/[0.22] text-[#E8F5EC] font-medium hover:bg-white/[0.16] hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>
    </header>
  );
}
