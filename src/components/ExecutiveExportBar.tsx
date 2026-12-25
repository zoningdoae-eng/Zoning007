import {
  Building2,
  Download,
  FileSpreadsheet,
  FileText,
  GitCompareArrows,
  Image as ImageIcon,
  Printer,
  Table2,
} from 'lucide-react';
import { SSK_OFFICES } from '../constants/sskMap';
import type {
  ComparisonExportTarget,
  ExecutiveReportMode,
} from '../utils/executiveExport';
import { getSskSelectValue, getSskShortSummary } from '../utils/provincePicker';
import { SearchableProvinceDropdown } from './SearchableProvinceDropdown';

interface ExecutiveExportBarProps {
  mode: ExecutiveReportMode;
  onChangeMode: (mode: ExecutiveReportMode) => void;
  compareTarget: ComparisonExportTarget;
  onChangeCompareTarget: (target: ComparisonExportTarget) => void;
  compareProvincesCount: number;
  top10Count: number;
  sskIds: number[];
  onChangeSskIds: (nextSskIds: number[]) => void;
  selectedProvince: string;
  onChangeSelectedProvince: (province: string) => void;
  rangeACountByProvince: ReadonlyMap<string, number>;
  scopeLabel: string;
  periodSummary: string;
  onDownloadCompareCsv: () => void;
  onPrintComparePdf: () => void;
  onOpenCompareInfographic: () => void;
  onDownloadProvinceSummaryCsv: () => void;
  onDownloadProvinceRawCsv: () => void;
  onPrintProvincePdf: () => void;
  onOpenProvinceInfographic: () => void;
}

export function ExecutiveExportBar({
  mode,
  onChangeMode,
  compareTarget,
  onChangeCompareTarget,
  compareProvincesCount,
  top10Count,
  sskIds,
  onChangeSskIds,
  selectedProvince,
  onChangeSelectedProvince,
  rangeACountByProvince,
  scopeLabel,
  periodSummary,
  onDownloadCompareCsv,
  onPrintComparePdf,
  onOpenCompareInfographic,
  onDownloadProvinceSummaryCsv,
  onDownloadProvinceRawCsv,
  onPrintProvincePdf,
  onOpenProvinceInfographic,
}: ExecutiveExportBarProps) {
  const compareDisabled =
    compareTarget === 'top10' ? top10Count === 0 : compareProvincesCount === 0;
  const sskSelectValue = getSskSelectValue(sskIds);

  const handleSskSelectChange = (val: string) => {
    if (val === 'all') {
      onChangeSskIds([]);
      return;
    }
    const id = Number(val);
    if (Number.isInteger(id) && id >= 1 && id <= 6) {
      onChangeSskIds([id]);
    }
  };

  return (
    <section
      aria-label="ส่งออกรายงานและข้อมูล"
      data-testid="executive-export-bar"
      className="doae-card overflow-visible border-[#CFE2D5]"
    >
      {/* Top Institutional Header Strip */}
      <div className="rounded-t-2xl px-4 sm:px-5 py-3 bg-gradient-to-r from-[#124E2A] via-[#15532E] to-[#1E6338] text-white flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
            <Download className="w-4 h-4 text-[#F4D55E]" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h3 className="font-display text-sm sm:text-[15px] font-bold leading-snug">
              ส่งออกรายงานและข้อมูล (CSV · PDF A4 · Infographic PNG)
            </h3>
            <p className="text-[11px] text-[#E8F5EC]/85 truncate">
              {periodSummary} · {scopeLabel}
            </p>
          </div>
        </div>

        {/* 2 Clear Mode Tabs */}
        <div
          role="tablist"
          aria-label="ประเภทการส่งออกรายงานและข้อมูล"
          className="inline-flex items-center p-1 rounded-xl bg-white/12 border border-white/20 self-start lg:self-auto shrink-0"
        >
          <button
            type="button"
            role="tab"
            data-testid="exec-export-tab-compare"
            aria-selected={mode === 'compare'}
            onClick={() => onChangeMode('compare')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
              mode === 'compare'
                ? 'bg-white text-[#124E2A] shadow-xs'
                : 'text-[#E8F5EC] hover:text-white hover:bg-white/10'
            }`}
          >
            <GitCompareArrows className="w-3.5 h-3.5" aria-hidden="true" />
            <span>รายงานเปรียบเทียบ</span>
          </button>
          <button
            type="button"
            role="tab"
            data-testid="exec-export-tab-province"
            aria-selected={mode === 'province'}
            onClick={() => onChangeMode('province')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
              mode === 'province'
                ? 'bg-white text-[#124E2A] shadow-xs'
                : 'text-[#E8F5EC] hover:text-white hover:bg-white/10'
            }`}
          >
            <Building2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>รายงานรายจังหวัด</span>
          </button>
        </div>
      </div>

      {/* Mode Body */}
      <div className="rounded-b-2xl p-3.5 sm:p-4 bg-[#FAFDFB]">
        {mode === 'compare' ? (
          <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
            {/* Sub-selector: Top 10 vs Selected 2-5 Provinces */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-[#52606D] whitespace-nowrap">
                ชุดข้อมูลเปรียบเทียบ:
              </span>
              <div
                role="group"
                aria-label="เลือกชุดข้อมูลรายงานเปรียบเทียบ"
                className="inline-flex flex-wrap items-center gap-1.5"
              >
                <button
                  type="button"
                  data-testid="exec-compare-target-top10"
                  aria-pressed={compareTarget === 'top10'}
                  onClick={() => onChangeCompareTarget('top10')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                    compareTarget === 'top10'
                      ? 'bg-[#EAF5EE] text-[#124E2A] border-[#459E51]'
                      : 'bg-white text-[#334155] border-[#DCE6E0] hover:bg-[#F4F8F5]'
                  }`}
                >
                  อันดับ Top 10 (ตามเขต สสก. ที่เลือก · {top10Count} จังหวัด)
                </button>
                <button
                  type="button"
                  data-testid="exec-compare-target-selected"
                  aria-pressed={compareTarget === 'selected'}
                  onClick={() => onChangeCompareTarget('selected')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                    compareTarget === 'selected'
                      ? 'bg-[#EAF5EE] text-[#124E2A] border-[#459E51]'
                      : 'bg-white text-[#334155] border-[#DCE6E0] hover:bg-[#F4F8F5]'
                  }`}
                >
                  จังหวัดที่เลือกเปรียบเทียบ ({compareProvincesCount} จังหวัด)
                </button>
              </div>
            </div>

            {/* 3 Format Action Buttons */}
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                data-testid="exec-compare-csv-btn"
                disabled={compareDisabled}
                onClick={onDownloadCompareCsv}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-white hover:bg-[#EAF5EE] text-[#124E2A] border border-[#CFE2D5] transition-colors disabled:opacity-40 whitespace-nowrap cursor-pointer"
              >
                <FileSpreadsheet
                  className="w-3.5 h-3.5 text-[#347638]"
                  aria-hidden="true"
                />
                <span>CSV (ครบ 6 ประเภทที่ดิน)</span>
              </button>
              <button
                type="button"
                data-testid="exec-compare-pdf-btn"
                disabled={compareDisabled}
                onClick={onPrintComparePdf}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-[#124E2A] hover:bg-[#15532E] text-white shadow-xs transition-colors disabled:opacity-40 whitespace-nowrap cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                <span>PDF (รายงาน A4)</span>
              </button>
              <button
                type="button"
                data-testid="exec-compare-png-btn"
                disabled={compareDisabled}
                onClick={onOpenCompareInfographic}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-[#459E51] hover:bg-[#347638] text-white shadow-xs transition-colors disabled:opacity-40 whitespace-nowrap cursor-pointer"
              >
                <ImageIcon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Infographic (PNG)</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
            {/* Synchronized SSK Selector + Single Searchable Cascading Province Dropdown */}
            <div className="flex flex-wrap items-center gap-2.5 min-w-0">
              <div className="flex items-center gap-1.5 shrink-0">
                <label
                  htmlFor="exec-export-ssk-select"
                  className="text-xs font-semibold text-[#52606D] whitespace-nowrap"
                >
                  เขต สสก.:
                </label>
                <select
                  id="exec-export-ssk-select"
                  data-testid="exec-ssk-select"
                  value={sskSelectValue}
                  onChange={(e) => handleSskSelectChange(e.target.value)}
                  className="h-9 px-2.5 rounded-xl border border-[#CBD5E1] bg-white text-xs sm:text-sm font-semibold text-[#183526] focus:outline-none focus:ring-2 focus:ring-[#459E51]/30 focus:border-[#459E51]"
                >
                  <option value="all">ทุกเขต (สสก. 1–6)</option>
                  {sskSelectValue === 'multi' && (
                    <option value="multi">
                      หลายเขต ({getSskShortSummary(sskIds)})
                    </option>
                  )}
                  {SSK_OFFICES.map((ssk) => (
                    <option key={ssk.id} value={String(ssk.id)}>
                      {ssk.name} ({ssk.provinces.length} จว.)
                    </option>
                  ))}
                </select>
              </div>

              <SearchableProvinceDropdown
                id="exec-export-province-dropdown"
                testId="exec-province-dropdown"
                selectedProvince={selectedProvince}
                sskIds={sskIds}
                rangeACountByProvince={rangeACountByProvince}
                onChange={onChangeSelectedProvince}
              />
            </div>

            {/* Province Export Action Buttons (Dual CSV + PDF + Infographic) */}
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                data-testid="exec-province-csv-summary-btn"
                disabled={!selectedProvince}
                onClick={onDownloadProvinceSummaryCsv}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-white hover:bg-[#EAF5EE] text-[#124E2A] border border-[#CFE2D5] transition-colors disabled:opacity-40 whitespace-nowrap cursor-pointer"
              >
                <FileText
                  className="w-3.5 h-3.5 text-[#347638]"
                  aria-hidden="true"
                />
                <span>CSV สรุปรายจังหวัด</span>
              </button>
              <button
                type="button"
                data-testid="exec-province-csv-raw-btn"
                disabled={!selectedProvince}
                onClick={onDownloadProvinceRawCsv}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-white hover:bg-[#EAF5EE] text-[#183526] border border-[#CBD5E1] transition-colors disabled:opacity-40 whitespace-nowrap cursor-pointer"
              >
                <Table2
                  className="w-3.5 h-3.5 text-[#B07C3C]"
                  aria-hidden="true"
                />
                <span>CSV ข้อมูลดิบรายจุด</span>
              </button>
              <button
                type="button"
                data-testid="exec-province-pdf-btn"
                disabled={!selectedProvince}
                onClick={onPrintProvincePdf}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-[#124E2A] hover:bg-[#15532E] text-white shadow-xs transition-colors disabled:opacity-40 whitespace-nowrap cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                <span>PDF (รายงาน A4)</span>
              </button>
              <button
                type="button"
                data-testid="exec-province-png-btn"
                disabled={!selectedProvince}
                onClick={onOpenProvinceInfographic}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-[#459E51] hover:bg-[#347638] text-white shadow-xs transition-colors disabled:opacity-40 whitespace-nowrap cursor-pointer"
              >
                <ImageIcon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Infographic (PNG)</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
