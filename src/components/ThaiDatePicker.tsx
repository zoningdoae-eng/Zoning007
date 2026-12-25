import { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { THAI_MONTH_NAMES_FULL } from '../utils/dateThai';
import {
  buildNavigableYearMonthsBE,
  buildThaiCalendarGrid,
  findAdjacentAvailableMonthBE,
  formatThaiDateDisplayLabel,
  getTodayDateBE,
  resolveAvailableMonthsForYearBE,
  resolveInitialCalendarViewBE,
  resolveMonthForYearChange,
  resolvePickerYearsBE,
  resolveQuickFooterDate,
  THAI_WEEKDAY_SHORT,
} from '../utils/thaiCalendar';
import { dateBeToCe } from '../utils/top10Analytics';

interface ThaiDatePickerProps {
  id: string;
  testId?: string;
  valueBE: string; // YYYY-MM-DD (BE) or ''
  /** Ascending array of CE years that have real data (e.g. [2025, 2026]) */
  availableYears?: number[];
  /** Optional map of CE year -> ascending available month numbers (1..12) */
  availableMonthsByYear?: Record<number, number[]>;
  /** Earliest selectable date (BE YYYY-MM-DD) */
  minDate?: string;
  /** Latest selectable date (BE YYYY-MM-DD) */
  maxDate?: string;
  /** Backwards-compatible aliases for minDate / maxDate */
  minDateBE?: string;
  maxDateBE?: string;
  placeholder?: string;
  allowClear?: boolean;
  accent?: 'green' | 'amber';
  ariaLabel?: string;
  onChangeBE: (nextBE: string) => void;
}

export function ThaiDatePicker({
  id,
  testId,
  valueBE,
  availableYears,
  availableMonthsByYear,
  minDate,
  maxDate,
  minDateBE,
  maxDateBE,
  placeholder = 'เลือกวันที่ (พ.ศ.)',
  allowClear = false,
  accent = 'green',
  ariaLabel,
  onChangeBE,
}: ThaiDatePickerProps) {
  const effectiveMinDateBE = minDate ?? minDateBE;
  const effectiveMaxDateBE = maxDate ?? maxDateBE;

  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const todayBE = useMemo(() => getTodayDateBE(), []);

  const fallbackYearBE = useMemo(() => {
    const parsedMax = effectiveMaxDateBE
      ? Number(effectiveMaxDateBE.slice(0, 4))
      : NaN;
    if (!Number.isNaN(parsedMax) && parsedMax > 2400) return parsedMax;
    return Number(todayBE.slice(0, 4)) || 2569;
  }, [effectiveMaxDateBE, todayBE]);

  const yearOptionsBE = useMemo(
    () =>
      resolvePickerYearsBE(
        availableYears,
        fallbackYearBE,
        effectiveMinDateBE,
        effectiveMaxDateBE
      ),
    [availableYears, fallbackYearBE, effectiveMinDateBE, effectiveMaxDateBE]
  );

  const navigableMonths = useMemo(
    () =>
      buildNavigableYearMonthsBE(
        yearOptionsBE,
        availableMonthsByYear,
        effectiveMinDateBE,
        effectiveMaxDateBE
      ),
    [
      yearOptionsBE,
      availableMonthsByYear,
      effectiveMinDateBE,
      effectiveMaxDateBE,
    ]
  );

  const initialView = useMemo(
    () =>
      resolveInitialCalendarViewBE(
        valueBE,
        navigableMonths,
        effectiveMaxDateBE
      ),
    [valueBE, navigableMonths, effectiveMaxDateBE]
  );

  const [viewYearBE, setViewYearBE] = useState<number>(initialView.yearBE);
  const [viewMonth, setViewMonth] = useState<number>(initialView.month);

  // Sync viewed calendar month whenever picker opens or external value/bounds change
  useEffect(() => {
    if (open) {
      setViewYearBE(initialView.yearBE);
      setViewMonth(initialView.month);
    }
  }, [open, initialView.yearBE, initialView.month]);

  // Close on outside click or Escape key
  useEffect(() => {
    if (!open) return;
    const handleMouseDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const availableMonthsForViewYear = useMemo(
    () =>
      resolveAvailableMonthsForYearBE(
        viewYearBE,
        availableMonthsByYear,
        effectiveMinDateBE,
        effectiveMaxDateBE
      ),
    [
      viewYearBE,
      availableMonthsByYear,
      effectiveMinDateBE,
      effectiveMaxDateBE,
    ]
  );

  const prevAvailableMonth = useMemo(
    () =>
      findAdjacentAvailableMonthBE(viewYearBE, viewMonth, -1, navigableMonths),
    [viewYearBE, viewMonth, navigableMonths]
  );

  const nextAvailableMonth = useMemo(
    () =>
      findAdjacentAvailableMonthBE(viewYearBE, viewMonth, 1, navigableMonths),
    [viewYearBE, viewMonth, navigableMonths]
  );

  const calendarCells = useMemo(
    () =>
      buildThaiCalendarGrid(
        viewYearBE,
        viewMonth,
        effectiveMinDateBE,
        effectiveMaxDateBE,
        availableMonthsByYear
      ),
    [
      viewYearBE,
      viewMonth,
      effectiveMinDateBE,
      effectiveMaxDateBE,
      availableMonthsByYear,
    ]
  );

  const footerQuickAction = useMemo(
    () =>
      resolveQuickFooterDate(todayBE, effectiveMinDateBE, effectiveMaxDateBE),
    [todayBE, effectiveMinDateBE, effectiveMaxDateBE]
  );

  const handleShiftMonth = (direction: -1 | 1) => {
    const target =
      direction === -1 ? prevAvailableMonth : nextAvailableMonth;
    if (!target) return;
    setViewYearBE(target.yearBE);
    setViewMonth(target.month);
  };

  const handleYearChange = (nextYearBE: number) => {
    const nextMonth = resolveMonthForYearChange(
      nextYearBE,
      viewMonth,
      availableMonthsByYear,
      effectiveMinDateBE,
      effectiveMaxDateBE
    );
    setViewYearBE(nextYearBE);
    setViewMonth(nextMonth);
  };

  const handleSelectDate = (dateBE: string) => {
    onChangeBE(dateBE);
    setOpen(false);
  };

  const displayLabel = formatThaiDateDisplayLabel(valueBE, placeholder);
  const selectedDayBg =
    accent === 'amber'
      ? 'bg-[#EA580C] text-white font-bold shadow-xs'
      : 'bg-[#124E2A] text-white font-bold shadow-xs';
  const focusRingClass =
    accent === 'amber'
      ? 'focus:ring-[#EA580C]/25 focus:border-[#EA580C]'
      : 'focus:ring-[#459E51]/30 focus:border-[#459E51]';

  return (
    <div ref={containerRef} className="relative">
      <div className="relative flex items-center">
        <button
          id={id}
          type="button"
          data-testid={testId}
          data-value-be={valueBE}
          data-value-ce={dateBeToCe(valueBE)}
          aria-label={ariaLabel}
          aria-expanded={open}
          aria-haspopup="dialog"
          onClick={() => setOpen((o) => !o)}
          className={`w-full h-9 pl-2.5 ${
            allowClear && valueBE ? 'pr-14' : 'pr-8'
          } rounded-lg border border-[#CBD5E1] bg-white hover:border-[#459E51] text-left text-xs font-semibold tabular-nums flex items-center justify-between gap-2 transition-colors focus:outline-none focus:ring-2 cursor-pointer ${focusRingClass} ${
            valueBE ? 'text-[#183526]' : 'text-[#7B8794]'
          }`}
        >
          <span className="truncate">{displayLabel}</span>
          <Calendar
            className={`w-3.5 h-3.5 shrink-0 absolute right-2.5 pointer-events-none ${
              accent === 'amber' ? 'text-[#C2410C]' : 'text-[#347638]'
            }`}
            aria-hidden="true"
          />
        </button>

        {allowClear && valueBE && (
          <button
            type="button"
            aria-label="ล้างวันที่"
            title="ล้างวันที่"
            onClick={(e) => {
              e.stopPropagation();
              onChangeBE('');
            }}
            className="absolute right-7 inline-flex items-center justify-center w-5 h-5 rounded-md text-[#64748B] hover:text-[#B91C1C] hover:bg-[#FEE2E2]/70 transition-colors cursor-pointer"
          >
            <X className="w-3 h-3" aria-hidden="true" />
          </button>
        )}
      </div>

      {open && (
        <div
          role="dialog"
          aria-label="ปฏิทินภาษาไทย พ.ศ."
          data-testid={testId ? `${testId}-popover` : 'thai-date-picker-popover'}
          className="absolute left-0 mt-1.5 z-50 w-[288px] max-w-[calc(100vw-2rem)] rounded-2xl bg-white border border-[#CFE2D5] shadow-xl p-3 space-y-2.5"
        >
          {/* Header: Prev Month | Month Select | Year (BE) Select | Next Month */}
          <div className="flex items-center justify-between gap-1">
            <button
              type="button"
              aria-label="เดือนก่อนหน้า"
              disabled={!prevAvailableMonth}
              onClick={() => handleShiftMonth(-1)}
              className="w-7 h-7 rounded-lg border border-[#DCE5DF] bg-[#F8FAF9] hover:bg-[#EAF5EE] text-[#183526] inline-flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:bg-[#F8FAF9]"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>

            <div className="flex items-center gap-1 min-w-0 flex-1 justify-center">
              <select
                aria-label="เลือกเดือน"
                value={viewMonth}
                onChange={(e) => setViewMonth(Number(e.target.value))}
                className="h-7 px-1.5 rounded-lg border border-[#DCE5DF] bg-white text-[11.5px] font-bold text-[#183526] focus:outline-none focus:border-[#459E51] min-w-0"
              >
                {availableMonthsForViewYear.map((monthNum) => (
                  <option key={monthNum} value={monthNum}>
                    {THAI_MONTH_NAMES_FULL[monthNum - 1]}
                  </option>
                ))}
              </select>

              <select
                aria-label="เลือกปี พ.ศ."
                value={viewYearBE}
                onChange={(e) => handleYearChange(Number(e.target.value))}
                className="h-7 px-1.5 rounded-lg border border-[#DCE5DF] bg-white text-[11.5px] font-bold text-[#124E2A] tabular-nums focus:outline-none focus:border-[#459E51] shrink-0"
              >
                {yearOptionsBE.map((y) => (
                  <option key={y} value={y}>
                    พ.ศ. {y}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              aria-label="เดือนถัดไป"
              disabled={!nextAvailableMonth}
              onClick={() => handleShiftMonth(1)}
              className="w-7 h-7 rounded-lg border border-[#DCE5DF] bg-[#F8FAF9] hover:bg-[#EAF5EE] text-[#183526] inline-flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:bg-[#F8FAF9]"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {/* Weekday Row (อา จ อ พ พฤ ศ ส) */}
          <div className="grid grid-cols-7 gap-0.5 text-center">
            {THAI_WEEKDAY_SHORT.map((wd, idx) => (
              <div
                key={wd}
                className={`text-[10.5px] font-bold py-1 ${
                  idx === 0 ? 'text-[#B91C1C]' : 'text-[#52606D]'
                }`}
              >
                {wd}
              </div>
            ))}
          </div>

          {/* 42-cell Calendar Grid */}
          <div className="grid grid-cols-7 gap-0.5">
            {calendarCells.map((cell) => {
              const isSelected = valueBE === cell.dateBE;
              const isToday = todayBE === cell.dateBE && !cell.isDisabled;
              return (
                <button
                  key={cell.dateBE}
                  type="button"
                  disabled={cell.isDisabled}
                  data-date-be={cell.dateBE}
                  onClick={() => handleSelectDate(cell.dateBE)}
                  className={`h-8 rounded-lg text-xs tabular-nums transition-colors ${
                    isSelected
                      ? selectedDayBg
                      : cell.isDisabled
                        ? 'text-[#CBD5E1] cursor-not-allowed opacity-55'
                        : cell.inCurrentMonth
                          ? isToday
                            ? 'bg-[#EAF5EE] text-[#124E2A] font-bold border border-[#88C588] hover:bg-[#D8EDE0] cursor-pointer'
                            : 'text-[#183526] font-medium hover:bg-[#EAF5EE] cursor-pointer'
                          : 'text-[#94A3B8] hover:bg-[#F8FAF9] cursor-pointer'
                  }`}
                >
                  {cell.day}
                </button>
              );
            })}
          </div>

          {/* Footer Quick Actions */}
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#EDF2EF] text-[11px]">
            {footerQuickAction ? (
              <button
                type="button"
                data-testid={
                  testId
                    ? `${testId}-quick-latest-btn`
                    : 'thai-date-picker-quick-btn'
                }
                onClick={() => handleSelectDate(footerQuickAction.dateBE)}
                className="font-semibold text-[#124E2A] hover:underline cursor-pointer text-left truncate"
              >
                {footerQuickAction.label}
              </button>
            ) : (
              <span />
            )}
            {allowClear && valueBE ? (
              <button
                type="button"
                onClick={() => {
                  onChangeBE('');
                  setOpen(false);
                }}
                className="font-semibold text-[#64748B] hover:text-[#B91C1C] cursor-pointer shrink-0"
              >
                ล้างวันที่
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="font-semibold text-[#52606D] hover:text-[#183526] cursor-pointer shrink-0"
              >
                ปิด
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
