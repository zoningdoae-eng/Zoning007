import { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CalendarRange,
  Filter,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import {
  LAND_USE_CATALOG,
  SSK_OFFICES,
  getLandUseDisplayLabel,
  getSskByProvince,
} from '../constants/sskMap';
import type { FilterState, HotspotRecord } from '../types/hotspot';
import {
  THAI_MONTH_NAMES_FULL,
  THAI_MONTH_NAMES_SHORT,
  formatThaiDateShort,
  formatThaiMonthFull,
} from '../utils/dateThai';
import {
  applyGlobalDateChange,
  computeGlobalDateRangeSummary,
  detectActiveGlobalDatePreset,
  getDatasetDateBounds,
  resolveGlobalDatePreset,
  type GlobalDatePreset,
} from '../utils/globalDateRange';
import { computeDatasetCalendarAvailability } from '../utils/thaiCalendar';
import { ThaiDatePicker } from './ThaiDatePicker';

const GLOBAL_DATE_PRESETS: {
  id: GlobalDatePreset;
  label: string;
  testId: string;
}[] = [
  { id: 'all', label: 'ทั้งหมด', testId: 'global-range-preset-all' },
  {
    id: 'latest_day',
    label: 'วันล่าสุด',
    testId: 'global-range-preset-latest-day',
  },
  {
    id: 'last_7_days',
    label: '7 วันล่าสุด',
    testId: 'global-range-preset-last-7',
  },
  {
    id: 'latest_month',
    label: 'เดือนล่าสุด',
    testId: 'global-range-preset-latest-month',
  },
  {
    id: 'latest_year',
    label: 'ปีล่าสุด',
    testId: 'global-range-preset-latest-year',
  },
];

interface GlobalFilterBarProps {
  records: HotspotRecord[];
  filters: FilterState;
  filteredCount: number;
  lowConfidenceCount: number;
  onChange: (next: FilterState) => void;
  onReset: () => void;
}

interface FilterChip {
  key: string;
  label: string;
  onRemove: () => void;
}

type TimeMode = 'period' | 'range';

interface CountOption {
  value: string;
  label: string;
  shortLabel?: string;
  count: number;
}

export function GlobalFilterBar({
  records,
  filters,
  filteredCount,
  lowConfidenceCount,
  onChange,
  onReset,
}: GlobalFilterBarProps) {
  const [timeMode, setTimeMode] = useState<TimeMode>(() =>
    filters.startDate || filters.endDate ? 'range' : 'period'
  );

  // Sync timeMode automatically if another tab sets a specific startDate/endDate or monthBE/yearBE
  useEffect(() => {
    if (filters.startDate || filters.endDate) {
      setTimeMode('range');
    } else if (filters.yearBE || filters.monthBE) {
      setTimeMode('period');
    }
  }, [filters.startDate, filters.endDate, filters.yearBE, filters.monthBE]);

  const dateBounds = useMemo(() => getDatasetDateBounds(records), [records]);
  const calendarAvailability = useMemo(
    () => computeDatasetCalendarAvailability(records),
    [records]
  );

  const activeDatePreset = useMemo(
    () =>
      detectActiveGlobalDatePreset(records, filters.startDate, filters.endDate),
    [records, filters.startDate, filters.endDate]
  );

  const rangeSummary = useMemo(
    () =>
      computeGlobalDateRangeSummary(
        dateBounds,
        filters.startDate,
        filters.endDate,
        filteredCount
      ),
    [dateBounds, filters.startDate, filters.endDate, filteredCount]
  );

  const options = useMemo(() => {
    // 1. Years (BE) strictly from calendarAvailability.availableYears with counts, sorted descending (e.g. 2569, 2568)
    const yearCountMap = new Map<number, number>();
    for (const r of records) {
      if (r.yearBE > 0) {
        yearCountMap.set(r.yearBE, (yearCountMap.get(r.yearBE) ?? 0) + 1);
      }
    }
    const years: CountOption[] = [...calendarAvailability.availableYears]
      .sort((a, b) => b - a)
      .map((yearCE) => {
        const yBE = yearCE + 543;
        return {
          value: String(yBE),
          label: `พ.ศ. ${yBE}`,
          count: yearCountMap.get(yBE) ?? 0,
        };
      });

    // 3. Months (YYYY-MM BE) with counts for the selected year (or all years)
    const monthCountMap = new Map<string, number>();
    for (const r of records) {
      if (!r.monthBE) continue;
      if (filters.yearBE && String(r.yearBE) !== filters.yearBE) continue;
      monthCountMap.set(r.monthBE, (monthCountMap.get(r.monthBE) ?? 0) + 1);
    }
    const showYearInMonth = !filters.yearBE && years.length > 1;
    const months: CountOption[] = Array.from(monthCountMap.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([monthBE, count]) => {
        const m = monthBE.match(/^(\d{4})-(\d{2})$/);
        const monthIdx = m ? Number(m[2]) - 1 : -1;
        const fullName = THAI_MONTH_NAMES_FULL[monthIdx] ?? monthBE;
        const shortName = THAI_MONTH_NAMES_SHORT[monthIdx] ?? monthBE;
        const yr = m ? m[1] : '';
        return {
          value: monthBE,
          label: showYearInMonth ? `${fullName} ${yr}` : fullName,
          shortLabel: showYearInMonth ? `${shortName} ${yr.slice(-2)}` : shortName,
          count,
        };
      });

    // 4. Time-aware base records for area counts (so province/amphoe counts reflect active period if chosen, or full dataset)
    const sskFiltered =
      filters.sskIds.length > 0
        ? records.filter((r) => filters.sskIds.includes(r.sskId))
        : records;

    // 5. Provinces with counts, sorted alphabetically in Thai
    const provCountMap = new Map<string, number>();
    for (const r of sskFiltered) {
      if (!r.province) continue;
      provCountMap.set(r.province, (provCountMap.get(r.province) ?? 0) + 1);
    }
    const provinces: CountOption[] = Array.from(provCountMap.entries())
      .sort((a, b) => a[0].localeCompare(b[0], 'th'))
      .map(([name, count]) => ({ value: name, label: name, count }));

    // 6. Amphoes cascading from selected province, with counts
    const ampCountMap = new Map<string, number>();
    if (filters.province) {
      for (const r of sskFiltered) {
        if (r.province !== filters.province || !r.amphoe) continue;
        ampCountMap.set(r.amphoe, (ampCountMap.get(r.amphoe) ?? 0) + 1);
      }
    }
    const amphoes: CountOption[] = Array.from(ampCountMap.entries())
      .sort((a, b) => a[0].localeCompare(b[0], 'th'))
      .map(([name, count]) => ({ value: name, label: name, count }));

    // 7. Land Use options (canonical catalog + any additional code in live data)
    const landUseMap = new Map<string, string>();
    LAND_USE_CATALOG.forEach((l) => landUseMap.set(l.code, l.label));
    records.forEach((r) => {
      if (r.landUseCode && !landUseMap.has(r.landUseCode)) {
        landUseMap.set(r.landUseCode, r.landUse);
      }
    });

    return {
      years,
      months,
      provinces,
      amphoes,
      landUses: Array.from(landUseMap.entries()),
    };
  }, [
    records,
    calendarAvailability.availableYears,
    filters.sskIds,
    filters.province,
    filters.yearBE,
  ]);

  const activeChips = useMemo<FilterChip[]>(() => {
    const chips: FilterChip[] = [];

    for (const id of filters.sskIds) {
      const office = SSK_OFFICES.find((s) => s.id === id);
      chips.push({
        key: `ssk-${id}`,
        label: office ? office.name : `สสก.${id}`,
        onRemove: () => {
          const nextIds = filters.sskIds.filter((x) => x !== id);
          const keepProvince =
            filters.province &&
            (nextIds.length === 0 ||
              nextIds.includes(getSskByProvince(filters.province).id));
          onChange({
            ...filters,
            sskIds: nextIds,
            province: keepProvince ? filters.province : '',
            amphoe: keepProvince ? filters.amphoe : '',
          });
        },
      });
    }

    if (filters.province) {
      chips.push({
        key: 'province',
        label: `จ.${filters.province}`,
        onRemove: () => onChange({ ...filters, province: '', amphoe: '' }),
      });
    }

    if (filters.amphoe) {
      chips.push({
        key: 'amphoe',
        label: `อ.${filters.amphoe}`,
        onRemove: () => onChange({ ...filters, amphoe: '' }),
      });
    }

    if (filters.landUseCode) {
      chips.push({
        key: 'landUse',
        label: `${getLandUseDisplayLabel(filters.landUseCode)} (${filters.landUseCode})`,
        onRemove: () => onChange({ ...filters, landUseCode: '' }),
      });
    }

    if (filters.yearBE) {
      chips.push({
        key: 'yearBE',
        label: `ปี พ.ศ. ${filters.yearBE}`,
        onRemove: () => onChange({ ...filters, yearBE: '', monthBE: '' }),
      });
    }

    if (filters.monthBE) {
      chips.push({
        key: 'monthBE',
        label: `เดือน: ${formatThaiMonthFull(filters.monthBE)}`,
        onRemove: () => onChange({ ...filters, monthBE: '' }),
      });
    }

    if (filters.startDate && filters.endDate) {
      const rangeText =
        filters.startDate === filters.endDate
          ? formatThaiDateShort(filters.startDate)
          : `${formatThaiDateShort(filters.startDate)} – ${formatThaiDateShort(filters.endDate)}`;
      chips.push({
        key: 'dateRange',
        label: `ช่วงวัน: ${rangeText}`,
        onRemove: () => onChange({ ...filters, startDate: '', endDate: '' }),
      });
    } else if (filters.startDate) {
      chips.push({
        key: 'startDate',
        label: `ตั้งแต่: ${formatThaiDateShort(filters.startDate)}`,
        onRemove: () => onChange({ ...filters, startDate: '' }),
      });
    } else if (filters.endDate) {
      chips.push({
        key: 'endDate',
        label: `ถึง: ${formatThaiDateShort(filters.endDate)}`,
        onRemove: () => onChange({ ...filters, endDate: '' }),
      });
    }

    if (filters.tambonQuery.trim()) {
      chips.push({
        key: 'query',
        label: `ค้นหา: "${filters.tambonQuery.trim()}"`,
        onRemove: () => onChange({ ...filters, tambonQuery: '' }),
      });
    }

    if (filters.respArea) {
      chips.push({
        key: 'respArea',
        label: `พื้นที่รับผิดชอบ: ${filters.respArea}`,
        onRemove: () => onChange({ ...filters, respArea: '' }),
      });
    }

    if (filters.confidence) {
      chips.push({
        key: 'confidence',
        label: `ความเชื่อมั่น: ${filters.confidence}`,
        onRemove: () => onChange({ ...filters, confidence: '' }),
      });
    }

    if (filters.hideLowConfidence) {
      chips.push({
        key: 'hideLowConfidence',
        label: 'ซ่อนความเชื่อมั่นต่ำ (low)',
        onRemove: () => onChange({ ...filters, hideLowConfidence: false }),
      });
    }

    return chips;
  }, [filters, onChange]);

  // Smart UX: Toggle SSK and reset province/amphoe ONLY if current province is not inside the resulting SSK selection
  const toggleSsk = (sskId: number) => {
    const exists = filters.sskIds.includes(sskId);
    const nextIds = exists
      ? filters.sskIds.filter((id) => id !== sskId)
      : [...filters.sskIds, sskId].sort((a, b) => a - b);

    const keepProvince =
      filters.province &&
      (nextIds.length === 0 ||
        nextIds.includes(getSskByProvince(filters.province).id));

    onChange({
      ...filters,
      sskIds: nextIds,
      province: keepProvince ? filters.province : '',
      amphoe: keepProvince ? filters.amphoe : '',
    });
  };

  // Smart UX: Changing yearBE resets monthBE if that month doesn't exist in the new year
  const handleYearChange = (nextYear: string) => {
    let nextMonth = '';
    if (filters.monthBE) {
      if (!nextYear) {
        nextMonth = filters.monthBE;
      } else {
        const currentMonthPart = filters.monthBE.slice(5, 7);
        const candidate = `${nextYear}-${currentMonthPart}`;
        const existsInYear = records.some((r) => r.monthBE === candidate);
        nextMonth = existsInYear ? candidate : '';
      }
    }
    onChange({
      ...filters,
      yearBE: nextYear,
      monthBE: nextMonth,
      startDate: '',
      endDate: '',
    });
  };

  const handleMonthChange = (nextMonthBE: string) => {
    const derivedYear = nextMonthBE ? nextMonthBE.slice(0, 4) : filters.yearBE;
    onChange({
      ...filters,
      yearBE: nextMonthBE ? derivedYear : filters.yearBE,
      monthBE: nextMonthBE,
      startDate: '',
      endDate: '',
    });
  };

  const handleSwitchTimeMode = (nextMode: TimeMode) => {
    if (nextMode === timeMode) return;
    setTimeMode(nextMode);
    if (nextMode === 'period') {
      if (filters.startDate || filters.endDate) {
        onChange({ ...filters, startDate: '', endDate: '' });
      }
    } else {
      if (filters.yearBE || filters.monthBE) {
        onChange({ ...filters, yearBE: '', monthBE: '' });
      }
    }
  };

  const handleRangeDateChangeBE = (
    field: 'startDate' | 'endDate',
    beValue: string
  ) => {
    const { startDate, endDate } = applyGlobalDateChange(
      filters.startDate,
      filters.endDate,
      field,
      beValue
    );
    onChange({
      ...filters,
      startDate,
      endDate,
      yearBE: '',
      monthBE: '',
    });
  };

  const handleApplyDatePreset = (preset: GlobalDatePreset) => {
    const { startDate, endDate } = resolveGlobalDatePreset(records, preset);
    onChange({
      ...filters,
      startDate,
      endDate,
      yearBE: '',
      monthBE: '',
    });
  };

  const handleResetAll = () => {
    setTimeMode('period');
    onReset();
  };

  const selectClass =
    'w-full rounded-xl border border-[#DCE5DF] bg-white px-2.5 py-2 text-xs sm:text-[13px] text-[#183526] focus:outline-none focus:ring-2 focus:ring-[#459E51]/30 focus:border-[#347638] transition-colors disabled:bg-[#F4F7F5] disabled:text-[#7B8794] disabled:cursor-not-allowed';

  return (
    <section
      aria-label="แถบตัวกรองข้อมูลกลาง"
      className="doae-card p-3.5 sm:px-4 sm:py-3.5 space-y-3"
    >
      {/* Header Row: Title · Count + Active Filter Chips + Reset All */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="w-7 h-7 rounded-lg bg-[#EAF5EE] text-[#1C4C2F] flex items-center justify-center shrink-0">
            <Filter className="w-4 h-4" aria-hidden="true" />
          </span>
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <h2 className="font-display text-sm font-bold text-[#183526]">
              ตัวกรองข้อมูล
            </h2>
            <span className="text-xs text-[#52606D] tabular-nums">
              · แสดง{' '}
              <strong className="text-[#1C4C2F]">
                {filteredCount.toLocaleString('th-TH')}
              </strong>{' '}
              จาก {records.length.toLocaleString('th-TH')} จุด
            </span>
          </div>

          {/* Inline Active Filter Chips */}
          {activeChips.length > 0 && (
            <div
              data-testid="active-filter-chips"
              className="flex flex-wrap items-center gap-1.5 sm:ml-1"
            >
              {activeChips.map((chip) => (
                <span
                  key={chip.key}
                  className="inline-flex items-center gap-1 pl-2.5 pr-1.5 py-0.5 rounded-full bg-[#EAF5EE] border border-[#BFE0C9] text-[11px] font-medium text-[#124E2A]"
                >
                  <span>{chip.label}</span>
                  <button
                    type="button"
                    onClick={chip.onRemove}
                    aria-label={`ลบตัวกรอง ${chip.label}`}
                    className="w-4 h-4 rounded-full hover:bg-[#124E2A]/15 inline-flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full sm:shrink-0">
          {/* Compact Toggle Switch: Hide Low Confidence (low) */}
          <button
            type="button"
            role="switch"
            aria-checked={filters.hideLowConfidence}
            data-testid="toggle-hide-low-confidence"
            onClick={() =>
              onChange({
                ...filters,
                hideLowConfidence: !filters.hideLowConfidence,
              })
            }
            className={`inline-flex items-center gap-2 px-2.5 py-1.5 rounded-xl border text-xs font-medium transition-colors cursor-pointer select-none whitespace-nowrap ${
              filters.hideLowConfidence
                ? 'bg-[#EAF5EE] border-[#459E51] text-[#124E2A] font-semibold'
                : 'bg-[#F8FAF9] border-[#DCE5DF] text-[#334155] hover:bg-[#EFF5F1]'
            }`}
          >
            <span
              aria-hidden="true"
              className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors ${
                filters.hideLowConfidence ? 'bg-[#347638]' : 'bg-[#CBD5E1]'
              }`}
            >
              <span
                className={`inline-block h-3 w-3 transform rounded-full bg-white shadow-xs transition-transform ${
                  filters.hideLowConfidence ? 'translate-x-3.5' : 'translate-x-0.5'
                }`}
              />
            </span>
            <span>ซ่อนความเชื่อมั่นต่ำ (low)</span>
            <span
              className={`tabular-nums text-[11px] px-1.5 py-0.2 rounded-md ${
                filters.hideLowConfidence
                  ? 'bg-[#124E2A]/10 text-[#124E2A] font-bold'
                  : 'bg-white text-[#52606D] border border-[#E2E8E4]'
              }`}
            >
              {lowConfidenceCount.toLocaleString('th-TH')}
            </span>
          </button>

          {activeChips.length > 0 && (
            <button
              type="button"
              onClick={handleResetAll}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-[#EA580C] bg-[#FFF4EC] hover:bg-[#FFE8D6] border border-[#FED7AA] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>ล้างตัวกรองทั้งหมด</span>
            </button>
          )}
        </div>
      </div>

      {/* Row 1: SSK 1-6 Pills */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-xs font-semibold text-[#52606D] mr-1 whitespace-nowrap">
          เขต สสก. 1–6:
        </span>
        <button
          type="button"
          onClick={() =>
            onChange({ ...filters, sskIds: [], province: '', amphoe: '' })
          }
          className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
            filters.sskIds.length === 0
              ? 'bg-[#124E2A] text-white shadow-xs'
              : 'bg-[#F1F5F2] text-[#334155] hover:bg-[#E2EDE6]'
          }`}
        >
          ทุกเขต
        </button>
        {SSK_OFFICES.map((office) => {
          const active = filters.sskIds.includes(office.id);
          return (
            <button
              key={office.id}
              type="button"
              onClick={() => toggleSsk(office.id)}
              aria-pressed={active}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[#459E51] text-white font-semibold shadow-xs'
                  : 'bg-[#F1F5F2] text-[#334155] hover:bg-[#E2EDE6]'
              }`}
            >
              {office.name}
            </button>
          );
        })}
      </div>

      {/* Row 2: Area (Province + Cascading Amphoe) + Land Use + Quick Search */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 sm:gap-3">
        <div className="lg:col-span-3">
          <label
            htmlFor="filter-province"
            className="block text-[11px] font-semibold text-[#52606D] mb-1"
          >
            จังหวัด ({options.provinces.length})
          </label>
          <select
            id="filter-province"
            value={filters.province}
            onChange={(e) =>
              onChange({ ...filters, province: e.target.value, amphoe: '' })
            }
            className={selectClass}
          >
            <option value="">ทุกจังหวัด</option>
            {options.provinces.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label} ({p.count.toLocaleString('th-TH')})
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-3">
          <label
            htmlFor="filter-amphoe"
            className="block text-[11px] font-semibold text-[#52606D] mb-1"
          >
            อำเภอ{filters.province ? ` (${options.amphoes.length})` : ''}
          </label>
          <select
            id="filter-amphoe"
            value={filters.amphoe}
            disabled={!filters.province}
            onChange={(e) =>
              onChange({ ...filters, amphoe: e.target.value })
            }
            className={selectClass}
          >
            {!filters.province ? (
              <option value="">เลือกจังหวัดก่อน (หรือทุกอำเภอ)</option>
            ) : (
              <>
                <option value="">ทุกอำเภอใน จ.{filters.province}</option>
                {options.amphoes.map((a) => (
                  <option key={a.value} value={a.value}>
                    {a.label} ({a.count.toLocaleString('th-TH')})
                  </option>
                ))}
              </>
            )}
          </select>
        </div>

        <div className="lg:col-span-3">
          <label
            htmlFor="filter-landuse"
            className="block text-[11px] font-semibold text-[#52606D] mb-1"
          >
            การใช้ที่ดิน
          </label>
          <select
            id="filter-landuse"
            value={filters.landUseCode}
            onChange={(e) =>
              onChange({ ...filters, landUseCode: e.target.value })
            }
            className={selectClass}
          >
            <option value="">ทั้งหมด</option>
            {options.landUses.map(([code, label]) => (
              <option key={code} value={code}>
                {label} ({code})
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-3">
          <label
            htmlFor="filter-search"
            className="block text-[11px] font-semibold text-[#52606D] mb-1"
          >
            ค้นหาด่วน (จังหวัด / อำเภอ / ตำบล / หมู่บ้าน)
          </label>
          <div className="relative">
            <Search
              className="w-4 h-4 text-[#52606D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="filter-search"
              type="text"
              value={filters.tambonQuery}
              onChange={(e) =>
                onChange({ ...filters, tambonQuery: e.target.value })
              }
              placeholder="พิมพ์ชื่อพื้นที่หรือหมู่บ้าน..."
              className="w-full rounded-xl border border-[#DCE5DF] bg-white pl-9 pr-8 py-2 text-xs sm:text-[13px] text-[#183526] placeholder:text-[#7B8794] focus:outline-none focus:ring-2 focus:ring-[#459E51]/30 focus:border-[#347638]"
            />
            {filters.tambonQuery && (
              <button
                type="button"
                onClick={() => onChange({ ...filters, tambonQuery: '' })}
                aria-label="ล้างข้อความค้นหา"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#52606D] hover:text-[#183526] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Row 3: Time Period Group with Mode Switcher ([รายปี / รายเดือน] vs [กำหนดช่วงวัน]) */}
      <div className="rounded-xl bg-[#F7FAF8] border border-[#E5EFE8] px-3 py-2.5 space-y-2.5">
        <div
          className={`flex flex-col lg:flex-row gap-2.5 ${
            timeMode === 'range' ? 'lg:items-start' : 'lg:items-center'
          }`}
        >
          {/* Compact Segmented Switcher */}
          <div
            role="group"
            aria-label="โหมดการกรองช่วงเวลา"
            className="inline-flex items-center p-0.5 rounded-xl bg-white border border-[#DCE5DF] self-start shrink-0"
          >
            <button
              type="button"
              onClick={() => handleSwitchTimeMode('period')}
              aria-pressed={timeMode === 'period'}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                timeMode === 'period'
                  ? 'bg-[#124E2A] text-white shadow-xs'
                  : 'text-[#52606D] hover:text-[#183526]'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
              <span>รายปี / รายเดือน</span>
            </button>
            <button
              type="button"
              onClick={() => handleSwitchTimeMode('range')}
              aria-pressed={timeMode === 'range'}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                timeMode === 'range'
                  ? 'bg-[#124E2A] text-white shadow-xs'
                  : 'text-[#52606D] hover:text-[#183526]'
              }`}
            >
              <CalendarRange className="w-3.5 h-3.5" aria-hidden="true" />
              <span>กำหนดช่วงวัน</span>
            </button>
          </div>

          {timeMode === 'period' ? (
            <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-center">
              <div className="lg:col-span-3">
                <label htmlFor="filter-year" className="sr-only">
                  รายปี (พ.ศ.)
                </label>
                <select
                  id="filter-year"
                  aria-label="รายปี (พ.ศ.)"
                  value={filters.yearBE}
                  onChange={(e) => handleYearChange(e.target.value)}
                  className={selectClass}
                >
                  <option value="">ทุกปี (พ.ศ.)</option>
                  {options.years.map((y) => (
                    <option key={y.value} value={y.value}>
                      {y.label} ({y.count.toLocaleString('th-TH')})
                    </option>
                  ))}
                </select>
              </div>

              <div className="lg:col-span-3">
                <label htmlFor="filter-month" className="sr-only">
                  รายเดือน
                </label>
                <select
                  id="filter-month"
                  aria-label="รายเดือน"
                  value={filters.monthBE}
                  onChange={(e) => handleMonthChange(e.target.value)}
                  className={selectClass}
                >
                  <option value="">ทุกเดือน</option>
                  {options.months.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label} ({m.count.toLocaleString('th-TH')})
                    </option>
                  ))}
                </select>
              </div>

              {/* Quick Month Pills for fast 1-click month switching */}
              {options.months.length > 0 && (
                <div className="sm:col-span-2 lg:col-span-6 flex flex-wrap items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleMonthChange('')}
                    className={`px-2 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      !filters.monthBE
                        ? 'bg-[#347638] text-white shadow-xs'
                        : 'bg-white text-[#52606D] border border-[#DCE5DF] hover:bg-[#EAF5EE] hover:text-[#124E2A]'
                    }`}
                  >
                    ทุกเดือน
                  </button>
                  {options.months.map((m) => {
                    const active = filters.monthBE === m.value;
                    return (
                      <button
                        key={m.value}
                        type="button"
                        onClick={() =>
                          handleMonthChange(active ? '' : m.value)
                        }
                        title={`${m.label} (${m.count.toLocaleString('th-TH')} จุด)`}
                        aria-pressed={active}
                        className={`px-2 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                          active
                            ? 'bg-[#459E51] text-white font-semibold shadow-xs'
                            : 'bg-white text-[#334155] border border-[#DCE5DF] hover:bg-[#EAF5EE] hover:text-[#124E2A]'
                        }`}
                      >
                        {m.shortLabel}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <div
              data-testid="global-date-range-card"
              className="flex-1 min-w-0 rounded-xl border border-[#CFE2D5] bg-[#FAFDFB] p-3 space-y-2.5"
            >
              {/* Card Header: Title + Summary */}
              <div className="flex flex-wrap items-center justify-between gap-1.5 min-h-[24px]">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#124E2A]">
                  <CalendarRange
                    className="w-3.5 h-3.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span>กำหนดช่วงวัน</span>
                </div>
                <div
                  data-testid="global-range-summary"
                  className="text-[11.5px] font-medium text-[#1C4C2F] tabular-nums"
                >
                  {rangeSummary.text}
                </div>
              </div>

              {/* Calendar Inputs (Start & End — Thai Buddhist Era ThaiDatePicker) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="filter-start-date"
                    className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[#52606D] mb-1"
                  >
                    <span>วันเริ่มต้น (พ.ศ.)</span>
                    <span
                      data-testid="global-start-date-be"
                      className="text-[#124E2A] font-bold tabular-nums"
                    >
                      {filters.startDate
                        ? formatThaiDateShort(filters.startDate)
                        : 'ทั้งหมด'}
                    </span>
                  </label>
                  <ThaiDatePicker
                    id="filter-start-date"
                    testId="global-start-date"
                    valueBE={filters.startDate}
                    availableYears={calendarAvailability.availableYears}
                    availableMonthsByYear={
                      calendarAvailability.availableMonthsByYear
                    }
                    minDate={calendarAvailability.minDataDate || undefined}
                    maxDate={calendarAvailability.maxDataDate || undefined}
                    placeholder="ทุกวันเริ่มต้น (พ.ศ.)"
                    allowClear
                    ariaLabel="เลือกวันเริ่มต้น (พ.ศ.)"
                    onChangeBE={(nextBE) =>
                      handleRangeDateChangeBE('startDate', nextBE)
                    }
                  />
                </div>

                <div>
                  <label
                    htmlFor="filter-end-date"
                    className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[#52606D] mb-1"
                  >
                    <span>วันสิ้นสุด (พ.ศ.)</span>
                    <span
                      data-testid="global-end-date-be"
                      className="text-[#124E2A] font-bold tabular-nums"
                    >
                      {filters.endDate
                        ? formatThaiDateShort(filters.endDate)
                        : 'ทั้งหมด'}
                    </span>
                  </label>
                  <ThaiDatePicker
                    id="filter-end-date"
                    testId="global-end-date"
                    valueBE={filters.endDate}
                    availableYears={calendarAvailability.availableYears}
                    availableMonthsByYear={
                      calendarAvailability.availableMonthsByYear
                    }
                    minDate={calendarAvailability.minDataDate || undefined}
                    maxDate={calendarAvailability.maxDataDate || undefined}
                    placeholder="ทุกวันสิ้นสุด (พ.ศ.)"
                    allowClear
                    ariaLabel="เลือกวันสิ้นสุด (พ.ศ.)"
                    onChangeBE={(nextBE) =>
                      handleRangeDateChangeBE('endDate', nextBE)
                    }
                  />
                </div>
              </div>

              {/* Quick Presets Row */}
              <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#DCEAE0]">
                <span className="text-[11px] font-medium text-[#52606D] whitespace-nowrap">
                  เลือกช่วงวันลัด:
                </span>
                {GLOBAL_DATE_PRESETS.map((preset) => {
                  const isActive = activeDatePreset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      data-testid={preset.testId}
                      aria-pressed={isActive}
                      onClick={() => handleApplyDatePreset(preset.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors whitespace-nowrap cursor-pointer ${
                        isActive
                          ? 'bg-[#124E2A] text-white border-[#124E2A] shadow-xs'
                          : 'bg-white hover:bg-[#EAF5EE] text-[#183526] border-[#CBD5E1] hover:border-[#459E51]'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
