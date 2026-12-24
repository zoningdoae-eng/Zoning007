import { useMemo } from 'react';
import { AlertCircle, CheckCircle2, FileWarning } from 'lucide-react';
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
import { SSK_OFFICES } from '../constants/sskMap';
import type { HotspotRecord, TabLoadStatus } from '../types/hotspot';
import { computeMonthlyComparison } from '../utils/analytics';
import { formatThaiMonthFull } from '../utils/dateThai';

interface TabMonthlyCompareProps {
  records: HotspotRecord[];
  tabStatuses: TabLoadStatus[];
}

const YEAR_COLORS = ['#15532E', '#459E51', '#56C1AF', '#EA580C'];

export function TabMonthlyCompare({
  records,
  tabStatuses,
}: TabMonthlyCompareProps) {
  const monthly = useMemo(() => computeMonthlyComparison(records), [records]);

  const chartData = useMemo(() => {
    if (monthly.hasMultiYear) {
      return monthly.yoyRows.map((row) => {
        const entry: Record<string, string | number> = {
          label: row.monthLabel,
        };
        for (const y of monthly.years) {
          entry[`พ.ศ. ${y}`] = row.countsByYear[y] ?? 0;
        }
        return entry;
      });
    }
    return monthly.monthlyRows.map((row) => ({
      label: row.label,
      สสก1: row.sskCounts[1] ?? 0,
      สสก2: row.sskCounts[2] ?? 0,
      สสก3: row.sskCounts[3] ?? 0,
      สสก4: row.sskCounts[4] ?? 0,
      สสก5: row.sskCounts[5] ?? 0,
      สสก6: row.sskCounts[6] ?? 0,
    }));
  }, [monthly]);

  return (
    <div className="space-y-5">
      {/* Grouped Bar Chart */}
      <div className="doae-card p-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
          <div>
            <h2 className="font-display text-base font-bold text-[#183526]">
              {monthly.hasMultiYear
                ? `เปรียบเทียบจุดความร้อนรายเดือนข้ามปี พ.ศ. (${monthly.years.join(' เทียบ ')})`
                : 'สรุปจำนวนจุดความร้อนรายเดือนแยกตาม สสก. 1–6'}
            </h2>
            <p className="text-xs text-[#52606D] mt-0.5">
              {monthly.hasMultiYear
                ? 'เปรียบเทียบเดือนเดียวกันระหว่างปี พ.ศ. พร้อมคำนวณร้อยละการเปลี่ยนแปลง YoY'
                : 'เมื่อเชื่อมต่อ Google Sheets ที่มีข้อมูลมากกว่า 1 ปี พ.ศ. (เช่น 2568 เทียบ 2569) ระบบจะคำนวณ YoY อัตโนมัติ'}
            </p>
          </div>
        </div>

        {monthly.monthlyRows.length === 0 ? (
          <div className="py-12 text-center text-sm text-[#52606D]">
            ไม่พบข้อมูลรายเดือนตามตัวกรองที่เลือก
          </div>
        ) : (
          <div className="h-[310px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                margin={{ top: 10, right: 16, left: -8, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8E4" />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#183526' }} />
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
                {monthly.hasMultiYear
                  ? monthly.years.map((y, idx) => (
                      <Bar
                        key={y}
                        dataKey={`พ.ศ. ${y}`}
                        fill={YEAR_COLORS[idx % YEAR_COLORS.length]}
                        radius={[6, 6, 0, 0]}
                        maxBarSize={36}
                      />
                    ))
                  : SSK_OFFICES.map((office) => (
                      <Bar
                        key={office.id}
                        dataKey={`สสก${office.id}`}
                        name={office.shortName}
                        fill={office.color}
                        radius={[6, 6, 0, 0]}
                        maxBarSize={28}
                      />
                    ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Monthly Summary Table & YoY Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 doae-card p-5">
          <h3 className="font-display text-base font-bold text-[#183526] mb-3">
            ตารางสรุปรายเดือน (แยกเขต สสก. 1–6)
          </h3>
          <div className="overflow-x-auto rounded-xl border border-[#E2E8E4]">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-[#EEF5F0] text-[#124E2A] border-b border-[#D5E3D9]">
                  <th className="text-left px-3 py-2.5 font-display font-bold whitespace-nowrap">
                    เดือน / ปี พ.ศ.
                  </th>
                  {SSK_OFFICES.map((o) => (
                    <th key={o.id} className="text-right px-2.5 py-2.5 font-display font-bold whitespace-nowrap">
                      {o.shortName}
                    </th>
                  ))}
                  <th className="text-right px-3 py-2.5 font-display font-bold whitespace-nowrap">รวม</th>
                  <th className="text-right px-3 py-2.5 font-display font-bold whitespace-nowrap">จังหวัด</th>
                  <th className="text-right px-3 py-2.5 font-display font-bold whitespace-nowrap">FRP เฉลี่ย</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF2EF]">
                {monthly.monthlyRows.map((row) => (
                  <tr
                    key={row.monthBE}
                    className="even:bg-[#FAFCFB] hover:bg-[#F1F7F3] transition-colors"
                  >
                    <td className="px-3 py-2.5 font-semibold text-[#183526] whitespace-nowrap">
                      {formatThaiMonthFull(row.monthBE)}
                    </td>
                    {SSK_OFFICES.map((o) => (
                      <td
                        key={o.id}
                        className="px-2.5 py-2.5 text-right tabular-nums text-[#334155]"
                      >
                        {(row.sskCounts[o.id] ?? 0).toLocaleString('th-TH')}
                      </td>
                    ))}
                    <td className="px-3 py-2.5 text-right font-display font-bold text-[#1C4C2F] tabular-nums">
                      {row.total.toLocaleString('th-TH')}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-[#52606D]">
                      {row.provinceCount}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-[#B07C3C] font-semibold">
                      {row.avgFrp.toFixed(2)} MW
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {monthly.hasMultiYear && (
            <div className="mt-5 pt-4 border-t border-[#E8EFEA]">
              <h4 className="font-display text-sm font-bold text-[#183526] mb-2.5">
                ตารางเปรียบเทียบอัตราการเปลี่ยนแปลงรายปี (% YoY)
              </h4>
              <div className="overflow-x-auto rounded-xl border border-[#E2E8E4]">
                <table className="w-full text-sm border-collapse">
                  <thead>
                    <tr className="bg-[#EEF5F0] text-[#124E2A] border-b border-[#D5E3D9]">
                      <th className="text-left px-3 py-2 font-display font-bold">เดือน</th>
                      {monthly.years.map((y) => (
                        <th key={y} className="text-right px-3 py-2 font-display font-bold">
                          พ.ศ. {y}
                        </th>
                      ))}
                      <th className="text-right px-3 py-2 font-display font-bold">
                        เปลี่ยนแปลง (% YoY)
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDF2EF]">
                    {monthly.yoyRows.map((row) => (
                      <tr key={row.monthNum} className="even:bg-[#FAFCFB] hover:bg-[#F1F7F3]">
                        <td className="px-3 py-2 font-semibold text-[#183526]">
                          {row.monthLabel}
                        </td>
                        {monthly.years.map((y) => (
                          <td
                            key={y}
                            className="px-3 py-2 text-right tabular-nums text-[#334155]"
                          >
                            {(row.countsByYear[y] ?? 0).toLocaleString('th-TH')}
                          </td>
                        ))}
                        <td
                          className={`px-3 py-2 text-right font-display font-bold tabular-nums ${
                            row.yoyPct === null
                              ? 'text-[#52606D]'
                              : row.yoyPct > 0
                                ? 'text-[#DC2626]'
                                : row.yoyPct < 0
                                  ? 'text-[#347638]'
                                  : 'text-[#52606D]'
                          }`}
                        >
                          {row.yoyPct === null
                            ? '-'
                            : `${row.yoyPct > 0 ? '+' : ''}${row.yoyPct.toFixed(1)}%`}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Sheet Tab Load Status List */}
        <div className="lg:col-span-4 doae-card p-5">
          <h3 className="font-display text-base font-bold text-[#183526] mb-1">
            สถานะการโหลดแท็บข้อมูล
          </h3>
          <p className="text-xs text-[#52606D] mb-3">
            รายการแท็บทั้งหมดที่ตั้งค่าเชื่อมต่อใน Google Sheets / ข้อมูลสำรอง
          </p>
          <div className="space-y-2">
            {tabStatuses.map((tab, idx) => (
              <div
                key={`${tab.tabName}-${idx}`}
                className="flex items-start justify-between gap-2 p-3 rounded-xl border border-[#E2E8E4] bg-[#F8FAF9]"
              >
                <div className="flex items-start gap-2 min-w-0">
                  {tab.status === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 text-[#459E51] shrink-0 mt-0.5" />
                  ) : tab.status === 'missing' ? (
                    <FileWarning className="w-4 h-4 text-[#B07C3C] shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#183526] truncate">
                      {tab.tabName}
                    </div>
                    <div className="text-[11px] text-[#52606D]">
                      {tab.message ??
                        (tab.status === 'success' ? 'โหลดสำเร็จ' : 'ไม่พบแท็บ')}
                    </div>
                  </div>
                </div>
                <div className="font-display text-xs font-bold text-[#1C4C2F] tabular-nums shrink-0">
                  {tab.rowCount.toLocaleString('th-TH')} แถว
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
