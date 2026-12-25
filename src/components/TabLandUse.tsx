import { useMemo } from 'react';
import { MapPin } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { LAND_USE_CATALOG } from '../constants/sskMap';
import type { HotspotRecord } from '../types/hotspot';
import {
  computeLandUseBreakdown,
  computeProvinceLandUseCrossTab,
  computeRespAreaBreakdown,
  computeSskLandUseStack,
} from '../utils/analytics';

interface TabLandUseProps {
  records: HotspotRecord[];
  hideKpiCards?: boolean;
  onFilterToMap: (opts: { province?: string; landUseCode?: string; respArea?: string }) => void;
}

export function TabLandUse({
  records,
  hideKpiCards = false,
  onFilterToMap,
}: TabLandUseProps) {
  const landUseBreakdown = useMemo(
    () => computeLandUseBreakdown(records),
    [records]
  );
  const sskStack = useMemo(() => computeSskLandUseStack(records), [records]);
  const crossTab = useMemo(
    () => computeProvinceLandUseCrossTab(records),
    [records]
  );
  const respSummary = useMemo(
    () => computeRespAreaBreakdown(records),
    [records]
  );

  const orderedKpiCodes = ['A101', 'A999', 'A202', 'A203', 'O000', 'F000'] as const;
  const kpiCards = orderedKpiCodes.map((code) => {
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
  });

  if (records.length === 0) {
    return (
      <div className="doae-card p-10 text-center text-sm text-[#52606D]">
        ไม่พบข้อมูลการใช้ที่ดินและพื้นที่รับผิดชอบตามตัวกรองที่เลือก
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* KPI Cards by Land-use Code (6 classes) */}
      {!hideKpiCards && (
      <div
        data-testid="landuse-kpi-grid"
        className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3"
      >
        {kpiCards.map((item) => {
          const isLightBadge = item.code === 'A202' || item.code === 'O000';
          return (
            <div
              key={item.code}
              data-testid={`landuse-kpi-card-${item.code}`}
              className="doae-card p-3.5 flex flex-col justify-between"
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
                  className="h-full rounded-full"
                  style={{
                    width: `${Math.min(100, item.percentage)}%`,
                    backgroundColor: item.color,
                  }}
                />
              </div>
              <button
                type="button"
                data-testid={`landuse-map-btn-${item.code}`}
                onClick={() => onFilterToMap({ landUseCode: item.code })}
                className="mt-2.5 inline-flex items-center gap-1 text-[11px] font-semibold text-[#347638] hover:text-[#124E2A] hover:underline cursor-pointer self-start"
              >
                <MapPin className="w-3 h-3" />
                <span>ดูบนแผนที่</span>
              </button>
            </div>
          );
        })}
      </div>
      )}

      {/* Stacked Bar + Responsibility Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 doae-card p-5">
          <div className="mb-4">
            <h2 className="font-display text-base font-bold text-[#183526]">
              สัดส่วนการใช้ที่ดินแยกตามเขต สสก. 1–6 (Stacked Bar)
            </h2>
            <p className="text-xs text-[#52606D] mt-0.5">
              เปรียบเทียบโครงสร้างจุดความร้อนในแต่ละเขต สสก. แยกตามประเภทแปลงเกษตร
            </p>
          </div>
          <div className="h-[320px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={sskStack}
                margin={{ top: 10, right: 16, left: -10, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8E4" />
                <XAxis
                  dataKey="shortName"
                  tick={{ fontSize: 12, fill: '#183526', fontWeight: 500 }}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#52606D' }}
                  allowDecimals={false}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    borderColor: '#E2E8E4',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="A101" stackId="a" name="นาข้าว (A101)" fill="#347638" isAnimationActive={false} />
                <Bar dataKey="A999" stackId="a" name="เกษตรอื่น ๆ (A999)" fill="#56C1AF" isAnimationActive={false} />
                <Bar dataKey="A202" stackId="a" name="ข้าวโพดและไร่หมุนเวียน (A202)" fill="#F4D55E" isAnimationActive={false} />
                <Bar dataKey="A203" stackId="a" name="อ้อย (A203)" fill="#EA580C" isAnimationActive={false} />
                <Bar dataKey="O000" stackId="a" name="อื่น ๆ (O000)" fill="#B8B8B8" isAnimationActive={false} />
                <Bar dataKey="F000" stackId="a" name="พื้นที่ป่า (F000)" fill="#14532D" radius={[6, 6, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-4 doae-card p-5">
          <h2 className="font-display text-base font-bold text-[#183526] mb-1">
            สรุปตามพื้นที่รับผิดชอบ
          </h2>
          <p className="text-xs text-[#52606D] mb-4">
            แสดงรหัสรับผิดชอบคู่ชื่อพื้นที่ พร้อมปุ่มกรองข้ามไปยังแผนที่
          </p>
          <div className="space-y-2.5">
            {respSummary.map((r) => (
              <div
                key={`${r.respCode}-${r.respArea}`}
                className="p-3 rounded-xl border border-[#E2E8E4] bg-[#F8FAF9]"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="text-sm font-semibold text-[#183526]">
                    <span className="font-mono text-xs text-[#347638] mr-1.5">
                      [{r.respCode}]
                    </span>
                    {r.respArea}
                  </div>
                  <span className="font-display text-sm font-bold text-[#1C4C2F] tabular-nums">
                    {r.count.toLocaleString('th-TH')} จุด
                  </span>
                </div>
                <div className="mt-1.5 flex items-center justify-between">
                  <span className="text-xs text-[#52606D] tabular-nums">
                    คิดเป็น {r.percentage.toFixed(1)}%
                  </span>
                  <button
                    type="button"
                    onClick={() => onFilterToMap({ respArea: r.respArea })}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#347638] hover:text-[#124E2A] hover:underline cursor-pointer"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    <span>ดูบนแผนที่</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Cross-tab Table: Province x Land Use & Responsibility */}
      <div className="doae-card p-4 sm:p-5">
        <div className="mb-4">
          <h2 className="font-display text-base font-bold text-[#183526]">
            ตารางไขว้ จังหวัด × การใช้ที่ดิน และพื้นที่รับผิดชอบ (Cross-Tab)
          </h2>
          <p className="text-xs text-[#52606D] mt-0.5">
            คลิกปุ่ม &quot;แผนที่&quot; เพื่อกรองจังหวัดนั้นและเปิดหน้าแผนที่พิกัดทันที
          </p>
        </div>

        <div className="overflow-x-auto rounded-xl border border-[#E2E8E4]">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="bg-[#EEF5F0] text-[#124E2A] border-b border-[#D5E3D9]">
                <th className="text-left px-3 py-2.5 font-display font-bold whitespace-nowrap">
                  จังหวัด
                </th>
                <th className="text-left px-3 py-2.5 font-display font-bold whitespace-nowrap">
                  เขต สสก.
                </th>
                <th className="text-left px-3 py-2.5 font-display font-bold whitespace-nowrap">
                  พื้นที่รับผิดชอบ
                </th>
                <th className="text-right px-2.5 py-2.5 font-display font-bold whitespace-nowrap">
                  นาข้าว (A101)
                </th>
                <th className="text-right px-2.5 py-2.5 font-display font-bold whitespace-nowrap">
                  เกษตรอื่น ๆ (A999)
                </th>
                <th className="text-right px-2.5 py-2.5 font-display font-bold whitespace-nowrap">
                  ข้าวโพด/ไร่ (A202)
                </th>
                <th className="text-right px-2.5 py-2.5 font-display font-bold whitespace-nowrap">
                  อ้อย (A203)
                </th>
                <th className="text-right px-2.5 py-2.5 font-display font-bold whitespace-nowrap">
                  อื่น ๆ (O000)
                </th>
                <th className="text-right px-2.5 py-2.5 font-display font-bold whitespace-nowrap">
                  พื้นที่ป่า (F000)
                </th>
                <th className="text-right px-3 py-2.5 font-display font-bold whitespace-nowrap">
                  รวม
                </th>
                <th className="text-center px-3 py-2.5 font-display font-bold whitespace-nowrap">
                  แผนที่
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF2EF]">
              {crossTab.map((row) => (
                <tr
                  key={row.province}
                  className="even:bg-[#FAFCFB] hover:bg-[#F1F7F3] transition-colors"
                >
                  <td className="px-3 py-2 font-semibold text-[#183526] whitespace-nowrap">
                    {row.province}
                  </td>
                  <td className="px-3 py-2 text-xs font-medium text-[#52606D] whitespace-nowrap">
                    {row.sskShortName}
                  </td>
                  <td className="px-3 py-2 text-xs text-[#52606D] max-w-[200px] truncate">
                    {row.respAreas.join(', ') || '-'}
                  </td>
                  <td className="px-2.5 py-2 text-right tabular-nums text-[#334155]">
                    {row.A101 || '-'}
                  </td>
                  <td className="px-2.5 py-2 text-right tabular-nums text-[#334155]">
                    {row.A999 || '-'}
                  </td>
                  <td className="px-2.5 py-2 text-right tabular-nums text-[#334155]">
                    {row.A202 || '-'}
                  </td>
                  <td className="px-2.5 py-2 text-right tabular-nums text-[#334155]">
                    {row.A203 || '-'}
                  </td>
                  <td className="px-2.5 py-2 text-right tabular-nums text-[#334155]">
                    {row.O000 || '-'}
                  </td>
                  <td className="px-2.5 py-2 text-right tabular-nums text-[#334155]">
                    {row.F000 || '-'}
                  </td>
                  <td className="px-3 py-2 text-right font-display font-bold text-[#1C4C2F] tabular-nums">
                    {row.total.toLocaleString('th-TH')}
                  </td>
                  <td className="px-3 py-2 text-center">
                    <button
                      type="button"
                      onClick={() => onFilterToMap({ province: row.province })}
                      aria-label={`ดูจุดความร้อนจังหวัด${row.province}บนแผนที่`}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-[#EAF5EE] text-[#1C4C2F] hover:bg-[#347638] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <MapPin className="w-3 h-3" />
                      <span>แผนที่</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
