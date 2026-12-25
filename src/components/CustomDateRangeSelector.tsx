import {
  AlertTriangle,
  ArrowLeftRight,
  CalendarRange,
  History,
  RotateCcw,
} from 'lucide-react';
import { formatThaiDateShort } from '../utils/dateThai';
import {
  normalizeDateRangeBe,
  type CustomDateRangeConfig,
  type CustomRangeAPreset,
  type CustomRangeBPreset,
} from '../utils/top10Analytics';
import { ThaiDatePicker } from './ThaiDatePicker';

interface CustomDateRangeSelectorProps {
  config: CustomDateRangeConfig;
  daysA: number;
  daysB: number;
  countA: number;
  countB: number;
  avgPerDayA: number;
  avgPerDayB: number;
  hasUnequalDays: boolean;
  availableYears?: number[];
  availableMonthsByYear?: Record<number, number[]>;
  minDate?: string;
  maxDate?: string;
  onChange: (next: CustomDateRangeConfig) => void;
  onApplyPresetA: (preset: CustomRangeAPreset) => void;
  onApplyPresetB: (preset: CustomRangeBPreset) => void;
  onSwap: () => void;
}

const RANGE_A_PRESETS: {
  id: CustomRangeAPreset;
  label: string;
  testId: string;
}[] = [
  { id: 'latest_day', label: 'วันล่าสุด', testId: 'custom-preset-a-latest-day' },
  { id: 'last_7_days', label: '7 วันล่าสุด', testId: 'custom-preset-a-last-7' },
  {
    id: 'latest_month',
    label: 'เดือนล่าสุด',
    testId: 'custom-preset-a-latest-month',
  },
  { id: 'latest_year', label: 'ปีล่าสุด', testId: 'custom-preset-a-latest-year' },
];

export function CustomDateRangeSelector({
  config,
  daysA,
  daysB,
  countA,
  countB,
  avgPerDayA,
  avgPerDayB,
  hasUnequalDays,
  availableYears,
  availableMonthsByYear,
  minDate,
  maxDate,
  onChange,
  onApplyPresetA,
  onApplyPresetB,
  onSwap,
}: CustomDateRangeSelectorProps) {
  const handleDateAChangeBE = (field: 'startA' | 'endA', beVal: string) => {
    if (!beVal) return;
    const rawStart = field === 'startA' ? beVal : config.startA;
    const rawEnd = field === 'endA' ? beVal : config.endA;
    const norm = normalizeDateRangeBe(rawStart, rawEnd);
    onChange({
      ...config,
      startA: norm.startBE,
      endA: norm.endBE,
    });
  };

  const handleDateBChangeBE = (field: 'startB' | 'endB', beVal: string) => {
    if (!beVal) return;
    const rawStart = field === 'startB' ? beVal : config.startB;
    const rawEnd = field === 'endB' ? beVal : config.endB;
    const norm = normalizeDateRangeBe(rawStart, rawEnd);
    onChange({
      ...config,
      startB: norm.startBE,
      endB: norm.endBE,
      compareEnabled: true,
    });
  };

  return (
    <div
      data-testid="top10-custom-range-panel"
      className="pt-3 border-t border-[#E2E8E4] space-y-2.5"
    >
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto_1fr] gap-2.5 items-stretch">
        {/* Range A (Primary) */}
        <div className="rounded-xl border border-[#CFE2D5] bg-[#FAFDFB] p-3 flex flex-col justify-between gap-2">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-1.5 min-h-[26px]">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#124E2A]">
                <CalendarRange
                  className="w-3.5 h-3.5 shrink-0"
                  aria-hidden="true"
                />
                <span>ช่วงหลัก (A)</span>
              </div>
              <div
                data-testid="custom-summary-a"
                className="text-[11.5px] font-medium text-[#1C4C2F] tabular-nums"
              >
                ({daysA.toLocaleString('th-TH')} วัน ·{' '}
                {countA.toLocaleString('th-TH')} จุด · เฉลี่ย{' '}
                {avgPerDayA.toFixed(1)}/วัน)
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label
                  htmlFor="custom-start-a"
                  className="flex items-center justify-between text-[11px] font-semibold text-[#52606D] mb-1"
                >
                  <span>วันเริ่มต้น (พ.ศ.)</span>
                  <span className="text-[#124E2A] font-bold tabular-nums">
                    {formatThaiDateShort(config.startA)}
                  </span>
                </label>
                <ThaiDatePicker
                  id="custom-start-a"
                  testId="custom-start-a"
                  valueBE={config.startA}
                  availableYears={availableYears}
                  availableMonthsByYear={availableMonthsByYear}
                  minDate={minDate}
                  maxDate={maxDate}
                  ariaLabel="เลือกวันเริ่มต้นช่วงหลัก A (พ.ศ.)"
                  onChangeBE={(beVal) => handleDateAChangeBE('startA', beVal)}
                />
              </div>

              <div>
                <label
                  htmlFor="custom-end-a"
                  className="flex items-center justify-between text-[11px] font-semibold text-[#52606D] mb-1"
                >
                  <span>วันสิ้นสุด (พ.ศ.)</span>
                  <span className="text-[#124E2A] font-bold tabular-nums">
                    {formatThaiDateShort(config.endA)}
                  </span>
                </label>
                <ThaiDatePicker
                  id="custom-end-a"
                  testId="custom-end-a"
                  valueBE={config.endA}
                  availableYears={availableYears}
                  availableMonthsByYear={availableMonthsByYear}
                  minDate={minDate}
                  maxDate={maxDate}
                  ariaLabel="เลือกวันสิ้นสุดช่วงหลัก A (พ.ศ.)"
                  onChangeBE={(beVal) => handleDateAChangeBE('endA', beVal)}
                />
              </div>
            </div>
          </div>

          {/* Quick Shortcuts for Range A (aligned symmetrically with Range B presets) */}
          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#DCEAE0]">
            <span className="text-[11px] font-medium text-[#52606D] whitespace-nowrap">
              เติมช่วง A ลัด:
            </span>
            {RANGE_A_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                data-testid={preset.testId}
                onClick={() => onApplyPresetA(preset.id)}
                className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white hover:bg-[#EAF5EE] text-[#183526] border border-[#CBD5E1] hover:border-[#459E51] transition-colors whitespace-nowrap cursor-pointer"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {/* Center Swap Button (A <-> B) */}
        <div className="flex items-center justify-center">
          <button
            type="button"
            data-testid="custom-swap-btn"
            disabled={!config.compareEnabled}
            onClick={onSwap}
            title="สลับช่วงวัน A กับ B"
            aria-label="สลับช่วงวัน A และ B"
            className="inline-flex items-center justify-center gap-1.5 h-9 px-3 lg:w-9 lg:px-0 rounded-xl border border-[#CBD5E1] bg-white hover:bg-[#EAF5EE] hover:border-[#459E51] text-[#183526] disabled:opacity-40 transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeftRight
              className="w-4 h-4 text-[#124E2A]"
              aria-hidden="true"
            />
            <span className="text-xs font-semibold lg:hidden">
              สลับช่วง A ⇄ B
            </span>
          </button>
        </div>

        {/* Range B (Comparison) */}
        <div
          className={`rounded-xl border p-3 flex flex-col justify-between gap-2 transition-colors ${
            config.compareEnabled
              ? 'border-[#DCE5DF] bg-[#F8FAF9]'
              : 'border-[#E2E8E4] bg-[#F8FAF9]/60'
          }`}
        >
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-1.5 min-h-[26px]">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-bold text-[#183526]">
                  ช่วงเปรียบเทียบ (B)
                </span>
                {config.compareEnabled && (
                  <span
                    data-testid="custom-summary-b"
                    className="text-[11.5px] font-medium text-[#52606D] tabular-nums"
                  >
                    ({daysB.toLocaleString('th-TH')} วัน ·{' '}
                    {countB.toLocaleString('th-TH')} จุด · เฉลี่ย{' '}
                    {avgPerDayB.toFixed(1)}/วัน)
                  </span>
                )}
              </div>

              <button
                type="button"
                data-testid="custom-toggle-compare"
                aria-pressed={!config.compareEnabled}
                onClick={() =>
                  onChange({
                    ...config,
                    compareEnabled: !config.compareEnabled,
                  })
                }
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors whitespace-nowrap cursor-pointer ${
                  config.compareEnabled
                    ? 'bg-white text-[#52606D] border-[#CBD5E1] hover:text-[#B91C1C] hover:border-[#FECACA]'
                    : 'bg-[#124E2A] text-white border-[#124E2A] hover:bg-[#15532E]'
                }`}
              >
                {config.compareEnabled
                  ? 'ไม่เปรียบเทียบ'
                  : 'เปิดเปรียบเทียบช่วง B'}
              </button>
            </div>

            {config.compareEnabled ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label
                    htmlFor="custom-start-b"
                    className="flex items-center justify-between text-[11px] font-semibold text-[#52606D] mb-1"
                  >
                    <span>วันเริ่มต้น (พ.ศ.)</span>
                    <span className="text-[#EA580C] font-bold tabular-nums">
                      {formatThaiDateShort(config.startB)}
                    </span>
                  </label>
                  <ThaiDatePicker
                    id="custom-start-b"
                    testId="custom-start-b"
                    valueBE={config.startB}
                    availableYears={availableYears}
                    availableMonthsByYear={availableMonthsByYear}
                    minDate={minDate}
                    maxDate={maxDate}
                    accent="amber"
                    ariaLabel="เลือกวันเริ่มต้นช่วงเปรียบเทียบ B (พ.ศ.)"
                    onChangeBE={(beVal) => handleDateBChangeBE('startB', beVal)}
                  />
                </div>

                <div>
                  <label
                    htmlFor="custom-end-b"
                    className="flex items-center justify-between text-[11px] font-semibold text-[#52606D] mb-1"
                  >
                    <span>วันสิ้นสุด (พ.ศ.)</span>
                    <span className="text-[#EA580C] font-bold tabular-nums">
                      {formatThaiDateShort(config.endB)}
                    </span>
                  </label>
                  <ThaiDatePicker
                    id="custom-end-b"
                    testId="custom-end-b"
                    valueBE={config.endB}
                    availableYears={availableYears}
                    availableMonthsByYear={availableMonthsByYear}
                    minDate={minDate}
                    maxDate={maxDate}
                    accent="amber"
                    ariaLabel="เลือกวันสิ้นสุดช่วงเปรียบเทียบ B (พ.ศ.)"
                    onChangeBE={(beVal) => handleDateBChangeBE('endB', beVal)}
                  />
                </div>
              </div>
            ) : (
              <div className="py-5 text-center text-xs text-[#52606D]">
                ปิดการเปรียบเทียบแล้ว — แสดงผลเฉพาะข้อมูลในช่วงหลัก (A)
              </div>
            )}
          </div>

          {/* Quick Presets for Range B */}
          {config.compareEnabled && (
            <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#E2E8E4]">
              <span className="text-[11px] font-medium text-[#52606D] whitespace-nowrap">
                เติมช่วง B อัตโนมัติ:
              </span>
              <button
                type="button"
                data-testid="custom-preset-yoy"
                onClick={() => onApplyPresetB('yoy')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white hover:bg-[#EAF5EE] text-[#183526] border border-[#CBD5E1] hover:border-[#459E51] transition-colors whitespace-nowrap cursor-pointer"
              >
                <History
                  className="w-3 h-3 text-[#347638]"
                  aria-hidden="true"
                />
                <span>ช่วงวันเดียวกันปีก่อน (YoY)</span>
              </button>
              <button
                type="button"
                data-testid="custom-preset-prev"
                onClick={() => onApplyPresetB('prev_contiguous')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white hover:bg-[#EAF5EE] text-[#183526] border border-[#CBD5E1] hover:border-[#459E51] transition-colors whitespace-nowrap cursor-pointer"
              >
                <RotateCcw
                  className="w-3 h-3 text-[#347638]"
                  aria-hidden="true"
                />
                <span>ช่วงก่อนหน้าติดกัน</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Unequal Day Count Warning Banner */}
      {hasUnequalDays && (
        <div
          role="status"
          data-testid="custom-unequal-days-warning"
          className="rounded-xl bg-[#FEFCE8] border border-[#FDE68A] px-3.5 py-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 text-xs text-[#92400E]"
        >
          <div className="flex items-start sm:items-center gap-2">
            <AlertTriangle
              className="w-4 h-4 shrink-0 text-[#D97706] mt-0.5 sm:mt-0"
              aria-hidden="true"
            />
            <span>
              จำนวนวันไม่เท่ากัน (ช่วง A: {daysA.toLocaleString('th-TH')} วัน vs
              ช่วง B: {daysB.toLocaleString('th-TH')} วัน)
              ควรพิจารณาควบคู่กับค่าเฉลี่ยต่อวัน
            </span>
          </div>
          <div className="text-[11.5px] font-bold tabular-nums whitespace-nowrap shrink-0">
            เฉลี่ย/วัน — A: {avgPerDayA.toFixed(1)} · B: {avgPerDayB.toFixed(1)}{' '}
            จุด/วัน
          </div>
        </div>
      )}
    </div>
  );
}
