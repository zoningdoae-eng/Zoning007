import { useMemo } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  Flame,
  Layers,
  MapPin,
  Sprout,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { LAND_USE_CATALOG } from '../constants/sskMap';
import type { HotspotRecord } from '../types/hotspot';
import {
  computeDailySeries,
  computeLandUseBreakdown,
  computeOverviewKPI,
  computeSskBreakdown,
  computeTopProvinces,
} from '../utils/analytics';
import { formatThaiDateShort, formatThaiDateShortNoYear } from '../utils/dateThai';

interface TabOverviewProps {
  records: HotspotRecord[];
  activeLandUseCode?: string;
  onQuickFilterSsk: (sskId: number) => void;
  onQuickFilterProvince: (province: string) => void;
  onQuickFilterLandUse: (code: string) => void;
}

const ORDERED_LAND_USE_CODES = ['A101', 'A999', 'A202', 'A203', 'O000', 'F000'] as const;

export function TabOverview({
  records,
  activeLandUseCode = '',
  onQuickFilterSsk,
  onQuickFilterProvince,
  onQuickFilterLandUse,
}: TabOverviewProps) {
  const kpi = useMemo(() => computeOverviewKPI(records), [records]);
  const dailySeries = useMemo(() => computeDailySeries(records), [records]);
  const sskData = useMemo(() => computeSskBreakdown(records), [records]);
  const topProvinces = useMemo(() => computeTopProvinces(records, 10), [records]);
  const landUseBreakdown = useMemo(
    () => computeLandUseBreakdown(records),
    [records]
  );

  // Fixed 5-category ordered list matching ZONING 2570 stacked bar grammar
  const stackedLandUseItems = useMemo(() => {
    return ORDERED_LAND_USE_CODES.map((code) => {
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
  }, [landUseBreakdown]);

  const activeDonutData = useMemo(
    () => landUseBreakdown.filter((l) => l.count > 0),
    [landUseBreakdown]
  );

  if (records.length === 0) {
    return (
      <div className="doae-card p-10 text-center">
        <p className="font-display text-base font-bold text-[#183526]">
          ไม่พบข้อมูล Hotspot ตามเงื่อนไขตัวกรองที่เลือก
        </p>
        <p className="text-sm text-[#52606D] mt-1">
          กรุณากดปุ่ม &quot;ล้างตัวกรอง&quot; หรือขยายช่วงวันที่เพื่อแสดงผลรายงาน
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* 5 KPI Cards — ZONING 2570 Layout (5 cols Desktop, 2 cols Mobile) */}
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3.5">
        {/* KPI 1: Total Points */}
        <div
          data-testid="kpi-total"
          className="doae-card p-4 sm:p-5 flex flex-col justify-between gap-2"
        >
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs font-semibold text-[#52606D] leading-snug">
              จุดความร้อนทั้งหมด
            </p>
            <span className="w-9 h-9 rounded-xl bg-[#EAF5EE] text-[#1C4C2F] flex items-center justify-center shrink-0">
              <Sprout className="w-4.5 h-4.5" aria-hidden="true" />
            </span>
          </div>
          <div>
            <p className="font-display text-2xl sm:text-[28px] font-bold text-[#1C4C2F] tabular-nums leading-tight">
              {kpi.totalPoints.toLocaleString('th-TH')}
              <span className="text-xs sm:text-sm font-medium text-[#52606D] ml-1.5">
                จุด
              </span>
            </p>
            <p className="text-xs text-[#52606D] tabular-nums mt-1">
              พบ {kpi.uniqueDays} วัน · {kpi.provinceCount}/77 จังหวัด
            </p>
          </div>
        </div>

        {/* KPI 2: Top SSK + Province */}
        <div
          data-testid="kpi-top-ssk"
          className="doae-card p-4 sm:p-5 flex flex-col justify-between gap-2"
        >
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs font-semibold text-[#52606D] leading-snug">
              เขต สสก. สูงสุด
            </p>
            <span className="w-9 h-9 rounded-xl bg-[#EAF5EE] text-[#347638] flex items-center justify-center shrink-0">
              <MapPin className="w-4.5 h-4.5" aria-hidden="true" />
            </span>
          </div>
          <div>
            <p className="font-display text-lg sm:text-xl font-bold text-[#347638] truncate leading-tight">
              {kpi.topSsk ? kpi.topSsk.name : '-'}
            </p>
            <p className="text-xs text-[#52606D] tabular-nums mt-1 truncate">
              {kpi.topSsk
                ? `${kpi.topSsk.count.toLocaleString('th-TH')} จุด (${(
                    (kpi.topSsk.count / kpi.totalPoints) *
                    100
                  ).toFixed(1)}%)`
                : '-'}
              {kpi.topProvince ? ` · จ.${kpi.topProvince.province}` : ''}
            </p>
          </div>
        </div>

        {/* KPI 3: Peak Day */}
        <div
          data-testid="kpi-peak-day"
          className="doae-card p-4 sm:p-5 flex flex-col justify-between gap-2"
        >
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs font-semibold text-[#52606D] leading-snug">
              วันที่พบสูงสุด
            </p>
            <span className="w-9 h-9 rounded-xl bg-[#FFF3EB] text-[#EA580C] flex items-center justify-center shrink-0">
              <CalendarClock className="w-4.5 h-4.5" aria-hidden="true" />
            </span>
          </div>
          <div>
            <p className="font-display text-lg sm:text-xl font-bold text-[#EA580C] tabular-nums leading-tight">
              {kpi.peakDay ? formatThaiDateShort(kpi.peakDay.dateBE) : '-'}
            </p>
            <p className="text-xs text-[#52606D] tabular-nums mt-1">
              {kpi.peakDay
                ? `${kpi.peakDay.count.toLocaleString('th-TH')} จุดในวันเดียว`
                : '-'}
            </p>
          </div>
        </div>

        {/* KPI 4: Avg / Max FRP */}
        <div
          data-testid="kpi-frp"
          className="doae-card p-4 sm:p-5 flex flex-col justify-between gap-2"
        >
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs font-semibold text-[#52606D] leading-snug">
              ค่าความร้อน FRP เฉลี่ย
            </p>
            <span className="w-9 h-9 rounded-xl bg-[#FEF6E7] text-[#B07C3C] flex items-center justify-center shrink-0">
              <Flame className="w-4.5 h-4.5" aria-hidden="true" />
            </span>
          </div>
          <div>
            <p className="font-display text-2xl sm:text-[26px] font-bold text-[#B07C3C] tabular-nums leading-tight">
              {kpi.frpMean.toFixed(2)}
              <span className="text-xs sm:text-sm font-medium text-[#52606D] ml-1">
                MW
              </span>
            </p>
            <p className="text-xs text-[#52606D] tabular-nums mt-1">
              สูงสุด <strong className="text-[#EA580C]">{kpi.frpMax.toFixed(2)} MW</strong>
            </p>
          </div>
        </div>

        {/* KPI 5: Near Village <= 1 km */}
        <div
          data-testid="kpi-near-village"
          className="col-span-2 lg:col-span-1 doae-card p-4 sm:p-5 flex flex-col justify-between gap-2"
        >
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs font-semibold text-[#52606D] leading-snug">
              ห่างหมู่บ้าน ≤ 1 กม.
            </p>
            <span className="w-9 h-9 rounded-xl bg-[#FEF2F2] text-[#DC2626] flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4.5 h-4.5" aria-hidden="true" />
            </span>
          </div>
          <div>
            <p className="font-display text-2xl sm:text-[26px] font-bold text-[#DC2626] tabular-nums leading-tight">
              {kpi.nearVillageUnder1KmPct.toFixed(1)}%
            </p>
            <p className="text-xs text-[#52606D] tabular-nums mt-1">
              จำนวน {kpi.nearVillageUnder1KmCount.toLocaleString('th-TH')} จุด (เฝ้าระวังชุมชน)
            </p>
          </div>
        </div>
      </div>

      {/* ZONING 2570-style Stacked Horizontal Land-Use Proportion Card */}
      <section
        aria-label="แถบสัดส่วนประเภทการใช้ที่ดิน"
        data-testid="landuse-stacked-card"
        className="doae-card p-4 sm:p-5 space-y-4"
      >
        <div className="flex flex-col lg:flex-row lg:items-center gap-4">
          {/* Left Label Block */}
          <div className="flex items-center gap-3 lg:w-72 shrink-0">
            <span className="w-10 h-10 rounded-xl bg-[#EAF5EE] text-[#1C4C2F] flex items-center justify-center shrink-0">
              <Layers className="w-5 h-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-display text-sm sm:text-base font-bold text-[#183526]">
                สัดส่วนการใช้ที่ดินภาคเกษตร
              </h2>
              <p className="text-xs text-[#52606D] tabular-nums">
                วิเคราะห์จาก {kpi.totalPoints.toLocaleString('th-TH')} จุด · คลิกเพื่อกรองทั้งหน้า
              </p>
            </div>
          </div>

          {/* Right Rounded-Full Stacked Horizontal Bar */}
          <div className="flex-1">
            <div
              role="group"
              aria-label="แถบสัดส่วนร้อยละการใช้ที่ดิน"
              className="h-8 sm:h-9 w-full rounded-full bg-[#EDF2EF] overflow-hidden flex shadow-inner"
            >
              {stackedLandUseItems.map((item) => {
                if (item.count <= 0) return null;
                const isSelected = activeLandUseCode === item.code;
                const isLightFill = item.code === 'A202' || item.code === 'O000';
                return (
                  <button
                    key={item.code}
                    type="button"
                    onClick={() => onQuickFilterLandUse(item.code)}
                    title={`${item.label} (${item.code}): ${item.count.toLocaleString('th-TH')} จุด (${item.percentage.toFixed(1)}%) — คลิกเพื่อกรอง`}
                    style={{
                      width: `${item.percentage}%`,
                      backgroundColor: item.color,
                    }}
                    className={`h-full flex items-center justify-center text-[11px] font-display font-bold tabular-nums transition-opacity cursor-pointer hover:opacity-90 ${
                      isLightFill ? 'text-[#183526]' : 'text-white'
                    } ${isSelected ? 'ring-2 ring-inset ring-[#124E2A]' : ''}`}
                  >
                    {item.percentage >= 7 ? `${item.percentage.toFixed(0)}%` : ''}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Bottom 6 Interactive Sub-Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {stackedLandUseItems.map((item) => {
            const isSelected = activeLandUseCode === item.code;
            return (
              <button
                key={item.code}
                type="button"
                onClick={() => onQuickFilterLandUse(item.code)}
                aria-pressed={isSelected}
                className={`text-left rounded-xl p-3 border transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-[#EAF5EE] border-[#347638] ring-1 ring-[#347638]'
                    : 'bg-[#F8FAF9] border-[#E2E8E4] hover:bg-[#EFF6F1] hover:border-[#BFE0C9]'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#183526] truncate">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  <span className="text-[10px] font-mono text-[#52606D] shrink-0">
                    {item.code}
                  </span>
                </div>
                <div className="mt-1.5 flex items-baseline justify-between gap-1">
                  <span className="font-display text-lg font-bold text-[#183526] tabular-nums">
                    {item.count.toLocaleString('th-TH')}
                    <span className="text-[11px] font-normal text-[#52606D] ml-1">
                      จุด
                    </span>
                  </span>
                  <span className="text-xs font-semibold text-[#347638] tabular-nums">
                    {item.percentage.toFixed(1)}%
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Row 1: Daily Trend + SSK 1-6 Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 doae-card p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
            <div>
              <h2 className="font-display text-base font-bold text-[#183526]">
                แนวโน้มจุดความร้อนรายวัน และค่า FRP เฉลี่ย
              </h2>
              <p className="text-xs text-[#52606D] mt-0.5 tabular-nums">
                ช่วงวันที่ {formatThaiDateShort(kpi.minDateBE)} –{' '}
                {formatThaiDateShort(kpi.maxDateBE)}
              </p>
            </div>
          </div>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={dailySeries}
                margin={{ top: 8, right: 12, left: -12, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8E4" />
                <XAxis
                  dataKey="dateBE"
                  tickFormatter={formatThaiDateShortNoYear}
                  tick={{ fontSize: 11, fill: '#52606D' }}
                  interval="preserveStartEnd"
                />
                <YAxis
                  yAxisId="left"
                  tick={{ fontSize: 11, fill: '#52606D' }}
                  allowDecimals={false}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  tick={{ fontSize: 11, fill: '#EA580C' }}
                  unit=" MW"
                />
                <Tooltip
                  labelFormatter={(label) => formatThaiDateShort(String(label))}
                  formatter={(value, name) => {
                    const num = Number(value ?? 0);
                    return name === 'count'
                      ? [`${num.toLocaleString('th-TH')} จุด`, 'จำนวนจุด']
                      : [`${num.toFixed(2)} MW`, 'FRP เฉลี่ย'];
                  }}
                  contentStyle={{
                    borderRadius: '12px',
                    borderColor: '#E2E8E4',
                    fontSize: '12px',
                    boxShadow: '0 4px 12px rgba(18,78,42,0.08)',
                  }}
                />
                <Legend
                  formatter={(v) =>
                    v === 'count' ? 'จำนวนจุดความร้อน' : 'FRP เฉลี่ย (MW)'
                  }
                  wrapperStyle={{ fontSize: '12px' }}
                />
                <Bar
                  yAxisId="left"
                  dataKey="count"
                  fill="#347638"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={26}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="avgFrp"
                  stroke="#EA580C"
                  strokeWidth={2.4}
                  dot={{ r: 3, fill: '#EA580C', strokeWidth: 0 }}
                  activeDot={{ r: 5, fill: '#EA580C' }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 doae-card p-5">
          <div className="mb-4">
            <h2 className="font-display text-base font-bold text-[#183526]">
              เปรียบเทียบจุดความร้อนแยกตาม สสก. 1–6
            </h2>
            <p className="text-xs text-[#52606D] mt-0.5">
              คลิกแท่งกราฟเพื่อกรองข้อมูลเฉพาะเขต สสก. นั้น
            </p>
          </div>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={sskData}
                margin={{ top: 8, right: 12, left: -12, bottom: 8 }}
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
                  formatter={(value, _name, item) => {
                    const num = Number(value ?? 0);
                    const p = item?.payload as { percentage?: number; name?: string } | undefined;
                    return [
                      `${num.toLocaleString('th-TH')} จุด (${(p?.percentage ?? 0).toFixed(1)}%)`,
                      p?.name ?? '',
                    ];
                  }}
                  contentStyle={{
                    borderRadius: '12px',
                    borderColor: '#E2E8E4',
                    fontSize: '12px',
                  }}
                />
                <Bar
                  dataKey="count"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={44}
                  cursor="pointer"
                  onClick={(entry) => {
                    const payload = (entry as { payload?: { id?: number } })?.payload;
                    if (payload && typeof payload.id === 'number') {
                      onQuickFilterSsk(payload.id);
                    }
                  }}
                >
                  {sskData.map((item) => (
                    <Cell key={item.id} fill={item.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Row 2: Top 10 Provinces + Land Use Donut */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 doae-card p-5">
          <div className="mb-4">
            <h2 className="font-display text-base font-bold text-[#183526]">
              10 จังหวัดที่พบจุดความร้อนสูงสุด (Top 10)
            </h2>
            <p className="text-xs text-[#52606D] mt-0.5">
              คลิกจังหวัดเพื่อกรองข้อมูลทั่วทั้งระบบ
            </p>
          </div>
          <div className="h-[310px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={topProvinces}
                layout="vertical"
                margin={{ top: 4, right: 24, left: 20, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8E4" horizontal={false} />
                <XAxis
                  type="number"
                  tick={{ fontSize: 11, fill: '#52606D' }}
                  allowDecimals={false}
                />
                <YAxis
                  type="category"
                  dataKey="province"
                  width={108}
                  tick={{ fontSize: 12, fill: '#183526' }}
                />
                <Tooltip
                  formatter={(value, _n, item) => {
                    const num = Number(value ?? 0);
                    const p = item?.payload as { sskShortName?: string; province?: string } | undefined;
                    return [
                      `${num.toLocaleString('th-TH')} จุด (${p?.sskShortName ?? ''})`,
                      p?.province ?? '',
                    ];
                  }}
                  contentStyle={{
                    borderRadius: '12px',
                    borderColor: '#E2E8E4',
                    fontSize: '12px',
                  }}
                />
                <Bar
                  dataKey="count"
                  fill="#15532E"
                  radius={[0, 6, 6, 0]}
                  maxBarSize={22}
                  cursor="pointer"
                  onClick={(entry) => {
                    const payload = (entry as { payload?: { province?: string } })?.payload;
                    if (payload?.province) {
                      onQuickFilterProvince(payload.province);
                    }
                  }}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 doae-card p-5 flex flex-col">
          <div className="mb-3">
            <h2 className="font-display text-base font-bold text-[#183526]">
              แผนภูมิวงกลมการใช้ที่ดิน
            </h2>
            <p className="text-xs text-[#52606D] mt-0.5">
              จำแนกตามรหัสการใช้ที่ดิน (A101, A999, A202, A203, O000, F000)
            </p>
          </div>
          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={activeDonutData}
                  dataKey="count"
                  nameKey="label"
                  cx="50%"
                  cy="50%"
                  innerRadius={56}
                  outerRadius={88}
                  paddingAngle={2}
                  cursor="pointer"
                  onClick={(entry) => {
                    const payload = entry as { payload?: { code?: string }; code?: string };
                    const code = payload?.code ?? payload?.payload?.code;
                    if (code) onQuickFilterLandUse(code);
                  }}
                >
                  {activeDonutData.map((item) => (
                    <Cell key={item.code} fill={item.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value, _n, item) => {
                    const num = Number(value ?? 0);
                    const p = item?.payload as { percentage?: number; label?: string; code?: string } | undefined;
                    return [
                      `${num.toLocaleString('th-TH')} จุด (${(p?.percentage ?? 0).toFixed(1)}%)`,
                      `${p?.label ?? ''} (${p?.code ?? ''})`,
                    ];
                  }}
                  contentStyle={{
                    borderRadius: '12px',
                    borderColor: '#E2E8E4',
                    fontSize: '12px',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-2 space-y-1 border-t border-[#E8EFEA] pt-3">
            {activeDonutData.map((item) => (
              <button
                key={item.code}
                type="button"
                onClick={() => onQuickFilterLandUse(item.code)}
                className="w-full flex items-center justify-between text-xs px-2.5 py-1.5 rounded-lg hover:bg-[#EAF5EE]/60 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2 text-[#334155] truncate">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="truncate font-medium">
                    {item.label}{' '}
                    <span className="text-[#52606D] font-mono">({item.code})</span>
                  </span>
                </span>
                <span className="font-display font-bold text-[#183526] tabular-nums shrink-0 ml-2">
                  {item.count.toLocaleString('th-TH')} ({item.percentage.toFixed(1)}%)
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
