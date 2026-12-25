import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, MapPin, Search, X } from 'lucide-react';
import {
  buildProvincePickerGroups,
  formatProvincePickerLabel,
} from '../utils/provincePicker';

interface SearchableProvinceDropdownProps {
  id: string;
  selectedProvince: string;
  sskIds: number[];
  rangeACountByProvince: ReadonlyMap<string, number>;
  onChange: (province: string) => void;
  testId?: string;
  compact?: boolean;
}

export function SearchableProvinceDropdown({
  id,
  selectedProvince,
  sskIds,
  rangeACountByProvince,
  onChange,
  testId,
  compact = false,
}: SearchableProvinceDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const labelText = useMemo(() => formatProvincePickerLabel(sskIds), [sskIds]);

  const groups = useMemo(
    () => buildProvincePickerGroups(sskIds, rangeACountByProvince, query),
    [sskIds, rangeACountByProvince, query]
  );

  const totalMatches = useMemo(
    () => groups.reduce((sum, g) => sum + g.options.length, 0),
    [groups]
  );

  const selectedCountA = selectedProvince
    ? (rangeACountByProvince.get(selectedProvince) ?? 0)
    : 0;

  // Show SSK group dividers whenever showing all SSKs or multiple selected SSKs
  const showGroupHeaders = sskIds.length === 0 || sskIds.length > 1;

  // Close on outside click or Escape key
  useEffect(() => {
    if (!isOpen) return;
    const handleMouseDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  // Focus search box when opened, reset query when closed
  useEffect(() => {
    if (isOpen) {
      window.requestAnimationFrame(() => {
        searchInputRef.current?.focus();
      });
    } else {
      setQuery('');
    }
  }, [isOpen]);

  const handleSelectProvince = (province: string) => {
    onChange(province);
    setIsOpen(false);
  };

  return (
    <div
      ref={containerRef}
      className="relative flex flex-wrap items-center gap-2 min-w-0"
    >
      <label
        htmlFor={id}
        data-testid={testId ? `${testId}-label` : undefined}
        className="text-xs font-semibold text-[#52606D] whitespace-nowrap shrink-0"
      >
        {labelText}:
      </label>

      <div className="relative min-w-0">
        {/* Single Trigger Button */}
        <button
          id={id}
          type="button"
          data-testid={testId}
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          onClick={() => setIsOpen((prev) => !prev)}
          className={`inline-flex items-center justify-between gap-2 rounded-xl border bg-white text-left transition-colors cursor-pointer ${
            compact ? 'h-9 px-3 min-w-[210px] sm:min-w-[235px]' : 'h-9 px-3 min-w-[220px] sm:min-w-[255px]'
          } ${
            isOpen
              ? 'border-[#459E51] ring-2 ring-[#459E51]/25'
              : 'border-[#CBD5E1] hover:border-[#459E51]'
          }`}
        >
          <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
            <MapPin
              className="w-3.5 h-3.5 text-[#347638] shrink-0"
              aria-hidden="true"
            />
            <span className="text-xs sm:text-sm font-bold text-[#124E2A] truncate">
              {selectedProvince ? `จ.${selectedProvince}` : 'เลือกจังหวัด...'}
            </span>
            {selectedProvince && (
              <span className="text-[11px] font-semibold text-[#52606D] tabular-nums shrink-0">
                — {selectedCountA.toLocaleString('th-TH')} จุด
              </span>
            )}
          </span>
          <ChevronDown
            className={`w-4 h-4 text-[#52606D] shrink-0 transition-transform ${
              isOpen ? 'rotate-180 text-[#124E2A]' : ''
            }`}
            aria-hidden="true"
          />
        </button>

        {/* Bounded Searchable Dropdown Popover */}
        {isOpen && (
          <div
            data-testid={testId ? `${testId}-popover` : undefined}
            className="absolute left-0 mt-1.5 w-[285px] sm:w-[320px] max-w-[calc(100vw-2rem)] rounded-xl bg-white border border-[#CFE2D5] shadow-xl z-[1000] overflow-hidden"
          >
            {/* Sticky Search Input at Top */}
            <div className="p-2 bg-[#F8FAF9] border-b border-[#E2E8E4]">
              <div className="relative flex items-center">
                <Search
                  className="w-3.5 h-3.5 text-[#52606D] absolute left-2.5 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  ref={searchInputRef}
                  type="text"
                  data-testid={testId ? `${testId}-search` : undefined}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && groups[0]?.options[0]) {
                      e.preventDefault();
                      handleSelectProvince(groups[0].options[0].province);
                    }
                  }}
                  placeholder="พิมพ์ค้นหาชื่อจังหวัด..."
                  aria-label="พิมพ์ค้นหาชื่อจังหวัด"
                  className="w-full h-8 pl-8 pr-7 rounded-lg border border-[#CBD5E1] bg-white text-xs text-[#183526] focus:outline-none focus:ring-2 focus:ring-[#459E51]/30 focus:border-[#459E51]"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label="ล้างคำค้นหาจังหวัด"
                    className="absolute right-2 text-[#64748B] hover:text-[#183526] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
              <div className="mt-1 flex items-center justify-between text-[10px] text-[#52606D] px-0.5">
                <span>เรียงจากจุดความร้อนช่วง A มาก → น้อย</span>
                <span className="tabular-nums font-medium">
                  {totalMatches} จังหวัด
                </span>
              </div>
            </div>

            {/* Scrollable Bounded List (max-h-64 so it never overflows the viewport) */}
            <div
              role="listbox"
              aria-label={labelText}
              data-testid={testId ? `${testId}-listbox` : undefined}
              className="max-h-64 overflow-y-auto divide-y divide-[#F1F5F3]"
            >
              {groups.length === 0 ? (
                <div className="py-6 px-3 text-center text-xs text-[#52606D]">
                  ไม่พบจังหวัดที่ตรงกับ &ldquo;{query}&rdquo;
                </div>
              ) : (
                groups.map((group) => (
                  <div key={group.sskId}>
                    {showGroupHeaders ? (
                      <div className="sticky top-0 z-10 px-3 py-1.5 bg-[#EAF5EE] border-b border-[#DCE6E0] text-[11px] font-bold text-[#124E2A] flex items-center justify-between">
                        <span>{group.sskName}</span>
                        <span className="text-[10px] font-medium text-[#347638] tabular-nums">
                          {group.options.length} จังหวัด
                        </span>
                      </div>
                    ) : (
                      <div className="sticky top-0 z-10 px-3 py-1 bg-[#F4F8F5] border-b border-[#E2E8E4] text-[10.5px] font-semibold text-[#347638] flex items-center justify-between">
                        <span>{group.sskName}</span>
                        <span className="tabular-nums">
                          {group.options.length} จังหวัด
                        </span>
                      </div>
                    )}

                    <div className="py-0.5">
                      {group.options.map((opt) => {
                        const isSelected = opt.province === selectedProvince;
                        return (
                          <button
                            key={opt.province}
                            type="button"
                            role="option"
                            aria-selected={isSelected}
                            onClick={() => handleSelectProvince(opt.province)}
                            className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-[#EAF5EE] text-[#124E2A] font-bold'
                                : 'text-[#183526] hover:bg-[#F4F8F5] font-medium'
                            }`}
                          >
                            <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                              <span className="w-3.5 h-3.5 inline-flex items-center justify-center shrink-0">
                                {isSelected && (
                                  <Check
                                    className="w-3.5 h-3.5 text-[#124E2A]"
                                    aria-hidden="true"
                                  />
                                )}
                              </span>
                              <span className="truncate">จ.{opt.province}</span>
                            </span>
                            <span
                              className={`text-[11px] tabular-nums shrink-0 ${
                                opt.countA > 0
                                  ? 'font-bold text-[#124E2A]'
                                  : 'font-normal text-[#94A3B8]'
                              }`}
                            >
                              — {opt.countA.toLocaleString('th-TH')} จุด
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
