import { useMemo } from 'react';
import { Layers, MapPin } from 'lucide-react';
import { LAND_USE_CATALOG } from '../constants/sskMap';
import type { HotspotRecord } from '../types/hotspot';
import { computeLandUseBreakdown } from '../utils/analytics';

interface LandUseSixCardsStripProps {
  records: HotspotRecord[];
  activeLandUseCode: string;
  onSelectLandUseForMap: (code: string) => void;
}

const ORDERED_KPI_CODES = [
  'A101',
  'A999',
  'A202',
  'A203',
  'O000',
  'F000',
] as const;

export function LandUseSixCardsStrip({
  records,
  activeLandUseCode,
  onSelectLandUseForMap,
}: LandUseSixCardsStripProps) {
  const landUseBreakdown = useMemo(
    () => computeLandUseBreakdown(records),
    [records]
  );

  const kpiCards = useMemo(
    () =>
      ORDERED_KPI_CODES.map((code) => {
        const found = landUseBreakdown.find((item) => item.code === code);
        const meta = LAND_USE_CATALOG.find((c) => c.code === code)!;
        return (
          found ?? {
            code: meta.code,
            label: meta.label,
            color: meta.color,
            count: 0,
            percentage: 0,
          }
        );
      }),
    [landUseBreakdown]
  );

  return (
    <section
      aria-label="สรุปจุดความร้อนตามประเภทการใช้ที่ดิน 6 ประเภท"
      className="space-y-2.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
        <div className="flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-[#EAF5EE] text-[#15532E] flex items-center justify-center shrink-0">
            <Layers className="w-4 h-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-display text-sm sm:text-base font-bold text-[#183526] leading-snug">
              สรุปจุดความร้อนแยกตามประเภทการใช้ที่ดินในพื้นที่เกษตร (6 ประเภท)
            </h2>
            <p className="text-[11px] text-[#52606D]">
              รวมครบทุกประเภทในพื้นที่รับผิดชอบ = พื้นที่เกษตร (รหัส 5) · กด &ldquo;ดูบนแผนที่&rdquo; เพื่อกรองและซูมดูพิกัดทันที
            </p>
          </div>
        </div>
        {activeLandUseCode && (
          <button
            type="button"
            onClick={() => onSelectLandUseForMap('')}
            className="text-xs font-semibold text-[#124E2A] hover:underline cursor-pointer"
          >
            แสดงทั้งหมด (6 ประเภท)
          </button>
        )}
      </div>

      <div
        data-testid="landuse-kpi-grid"
        className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3"
      >
        {kpiCards.map((item) => {
          const isLightBadge = item.code === 'A202' || item.code === 'O000';
          const isActive = activeLandUseCode === item.code;
          return (
            <div
              key={item.code}
              data-testid={`landuse-kpi-card-${item.code}`}
              className={`doae-card p-3.5 flex flex-col justify-between transition-all ${
                isActive
                  ? 'ring-2 ring-[#15532E] bg-[#F5FBF7]'
                  : 'hover:border-[#BDD7C5]'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-xs font-semibold text-[#183526] truncate">
                  {item.label}
                </span>
                <span
                  className={`text-[10.5px] font-mono font-bold px-1.5 py-0.5 rounded-md shrink-0 ${
                    isLightBadge ? 'text-[#183526]' : 'text-white'
                  }`}
                  style={{ backgroundColor: item.color }}
                >
                  {item.code}
                </span>
              </div>
              <div className="mt-2.5 flex items-baseline justify-between gap-1">
                <span className="font-display text-xl xl:text-2xl font-bold text-[#1C4C2F] tabular-nums">
                  {item.count.toLocaleString('th-TH')}
                </span>
                <span className="font-display text-xs xl:text-sm font-bold text-[#347638] tabular-nums">
                  {item.percentage.toFixed(1)}%
                </span>
              </div>
              <div className="mt-2 h-2 w-full rounded-full bg-[#EDF2EF] overflow-hidden">
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${Math.min(100, item.percentage)}%`,
                    backgroundColor: item.color,
                  }}
                />
              </div>
              <button
                type="button"
                data-testid={`landuse-map-btn-${item.code}`}
                onClick={() =>
                  onSelectLandUseForMap(isActive ? '' : item.code)
                }
                className="mt-2.5 inline-flex items-center gap-1 text-[11px] font-semibold text-[#347638] hover:text-[#124E2A] hover:underline cursor-pointer self-start"
              >
                <MapPin className="w-3 h-3" aria-hidden="true" />
                <span>{isActive ? 'ล้างการกรองประเภทนี้' : 'ดูบนแผนที่'}</span>
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
