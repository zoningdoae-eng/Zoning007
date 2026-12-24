import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ExternalLink,
  MapPin,
  Search,
  ShieldCheck,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { HotspotRecord } from '../types/hotspot';
import {
  computeDataQualityAudit,
  computeFrpAnalytics,
} from '../utils/analytics';
import { formatThaiDateShort, formatThaiTime } from '../utils/dateThai';
import { DataQualityAuditHelpButton } from './HelpPopoverButton';

interface TabDeepAnalyticsProps {
  records: HotspotRecord[];
  duplicateCount: number;
  strippedPiiColumns: string[];
  hideLowConfidence?: boolean;
  hiddenLowConfidenceCount?: number;
  onFocusHotspotOnMap: (hotSpotId: string) => void;
}

type SortKey =
  | 'dateBE'
  | 'sskId'
  | 'province'
  | 'amphoe'
  | 'landUseCode'
  | 'frp'
  | 'distanceKm'
  | 'confidence';

const PAGE_SIZE = 15;

export function TabDeepAnalytics({
  records,
  duplicateCount,
  strippedPiiColumns,
  hideLowConfidence = false,
  hiddenLowConfidenceCount = 0,
  onFocusHotspotOnMap,
}: TabDeepAnalyticsProps) {
  const frp = useMemo(() => computeFrpAnalytics(records), [records]);
  const audit = useMemo(
    () => computeDataQualityAudit(records, duplicateCount, strippedPiiColumns),
    [records, duplicateCount, strippedPiiColumns]
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('dateBE');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);

  const filteredTableRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matched = q
      ? records.filter((r) => {
          const hay = [
            r.hotSpotId,
            r.dateBE,
            r.thaiDateRaw,
            r.acqDate,
            r.sskName,
            r.province,
            r.amphoe,
            r.tambon,
            r.landUse,
            r.landUseCode,
            r.respArea,
            r.nearVillage,
            r.direction,
            r.utmZone,
            r.utmEast,
            r.utmNorth,
            r.confidence,
            String(r.frp),
          ]
            .join(' ')
            .toLowerCase();
          return hay.includes(q);
        })
      : records;

    const sorted = [...matched].sort((a, b) => {
      let cmp = 0;
      switch (sortKey) {
        case 'dateBE':
          cmp = a.dateBE.localeCompare(b.dateBE);
          break;
        case 'sskId':
          cmp = a.sskId - b.sskId;
          break;
        case 'province':
          cmp = a.province.localeCompare(b.province, 'th');
          break;
        case 'amphoe':
          cmp = a.amphoe.localeCompare(b.amphoe, 'th');
          break;
        case 'landUseCode':
          cmp = a.landUseCode.localeCompare(b.landUseCode);
          break;
        case 'frp':
          cmp = a.frp - b.frp;
          break;
        case 'distanceKm':
          cmp = (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999);
          break;
        case 'confidence':
          cmp = a.confidence.localeCompare(b.confidence);
          break;
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });

    return sorted;
  }, [records, searchQuery, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filteredTableRows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = filteredTableRows.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('desc');
    }
    setPage(1);
  };

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) {
      return <ArrowUpDown className="w-3.5 h-3.5 opacity-55" />;
    }
    return sortDir === 'asc' ? (
      <ArrowUp className="w-3.5 h-3.5" />
    ) : (
      <ArrowDown className="w-3.5 h-3.5" />
    );
  };

  if (records.length === 0) {
    return (
      <div className="doae-card p-10 text-center text-sm text-[#52606D]">
        ไม่พบข้อมูลสำหรับวิเคราะห์เชิงลึกตามตัวกรองที่เลือก
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Row 1: FRP Histogram & Stats + Top 10 Highest FRP */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 doae-card p-5">
          <div className="mb-3">
            <h2 className="font-display text-base font-bold text-[#183526]">
              การกระจายค่าพลังงานความร้อน FRP (MW)
            </h2>
            <p className="text-xs text-[#52606D] mt-0.5">
              Fire Radiative Power แสดงระดับความรุนแรงของการเผาไหม้
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-4 p-3 rounded-xl bg-[#F8FAF9] border border-[#E2E8E4]">
            <div>
              <div className="text-[11px] font-medium text-[#52606D]">ต่ำสุด (Min)</div>
              <div className="font-display text-base font-bold text-[#183526] tabular-nums">
                {frp.min.toFixed(2)} MW
              </div>
            </div>
            <div>
              <div className="text-[11px] font-medium text-[#52606D]">มัธยฐาน (Median)</div>
              <div className="font-display text-base font-bold text-[#347638] tabular-nums">
                {frp.median.toFixed(2)} MW
              </div>
            </div>
            <div>
              <div className="text-[11px] font-medium text-[#52606D]">เฉลี่ย (Mean)</div>
              <div className="font-display text-base font-bold text-[#B07C3C] tabular-nums">
                {frp.mean.toFixed(2)} MW
              </div>
            </div>
            <div>
              <div className="text-[11px] font-medium text-[#52606D]">สูงสุด (Max)</div>
              <div className="font-display text-base font-bold text-[#EA580C] tabular-nums">
                {frp.max.toFixed(2)} MW
              </div>
            </div>
          </div>

          <div className="h-[245px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={frp.histogram}
                margin={{ top: 8, right: 12, left: -12, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8E4" />
                <XAxis dataKey="bin" tick={{ fontSize: 11, fill: '#52606D' }} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#52606D' }}
                  allowDecimals={false}
                />
                <Tooltip
                  formatter={(v) => [`${Number(v ?? 0).toLocaleString('th-TH')} จุด`, 'จำนวนจุด']}
                  contentStyle={{
                    borderRadius: '12px',
                    borderColor: '#E2E8E4',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" fill="#EA580C" radius={[6, 6, 0, 0]} maxBarSize={44} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 doae-card p-5">
          <h2 className="font-display text-base font-bold text-[#183526] mb-1">
            Top 10 จุดที่ค่า FRP สูงสุด
          </h2>
          <p className="text-xs text-[#52606D] mb-3">
            คลิกชื่อพื้นที่เพื่อซูมดูจุดบนแผนที่ GIS
          </p>
          <div className="overflow-x-auto max-h-[325px] overflow-y-auto rounded-xl border border-[#E2E8E4]">
            <table className="w-full text-xs border-collapse">
              <thead className="sticky top-0 bg-[#EEF5F0] text-[#124E2A] border-b border-[#D5E3D9]">
                <tr>
                  <th className="text-left px-2.5 py-2 font-display font-bold">#</th>
                  <th className="text-left px-2.5 py-2 font-display font-bold">พื้นที่ (ต./อ./จ.)</th>
                  <th className="text-left px-2.5 py-2 font-display font-bold">วันที่</th>
                  <th className="text-right px-2.5 py-2 font-display font-bold">FRP (MW)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF2EF]">
                {frp.top10.map((item, idx) => (
                  <tr
                    key={item.hotSpotId}
                    className="even:bg-[#FAFCFB] hover:bg-[#F1F7F3] transition-colors"
                  >
                    <td className="px-2.5 py-2 font-mono text-[#52606D]">{idx + 1}</td>
                    <td className="px-2.5 py-2">
                      <button
                        type="button"
                        onClick={() => onFocusHotspotOnMap(item.hotSpotId)}
                        className="text-left hover:text-[#347638] hover:underline cursor-pointer"
                      >
                        <div className="font-semibold text-[#183526]">
                          ต.{item.tambon} อ.{item.amphoe}
                        </div>
                        <div className="text-[11px] text-[#52606D]">
                          จ.{item.province} · {item.landUse}
                        </div>
                      </button>
                    </td>
                    <td className="px-2.5 py-2 text-[#52606D] whitespace-nowrap tabular-nums">
                      {formatThaiDateShort(item.dateBE)}
                    </td>
                    <td className="px-2.5 py-2 text-right font-display font-bold text-[#EA580C] tabular-nums whitespace-nowrap">
                      {item.frp.toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Row 2: Full-width Data Quality Audit (compact 3-column grid) */}
      <section
        aria-label="Data Quality Audit"
        data-testid="data-quality-audit"
        className="doae-card p-5"
      >
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-[#EAF5EE] text-[#1C4C2F] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4.5 h-4.5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h2 className="font-display text-base font-bold text-[#183526] truncate">
                  Data Quality Audit
                </h2>
                <DataQualityAuditHelpButton
                  testId="audit-help-btn"
                  popoverTestId="audit-help-popover"
                />
              </div>
              <p className="text-xs text-[#52606D] mt-0.5">
                ตรวจสอบความสมบูรณ์ของข้อมูล การตัดซ้ำ และความปลอดภัยข้อมูลส่วนบุคคล
              </p>
            </div>
          </div>
        </div>

        <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-sm">
          <div className="rounded-xl bg-[#F8FAF9] border border-[#E5EFE8] px-3.5 py-3 flex items-center justify-between gap-2">
            <dt className="text-xs font-medium text-[#52606D]">
              HotSpotID ซ้ำที่ถูกตัดออก
            </dt>
            <dd className="font-display text-base font-bold text-[#1C4C2F] tabular-nums whitespace-nowrap">
              {audit.duplicateCount.toLocaleString('th-TH')} แถว
            </dd>
          </div>

          <div className="rounded-xl bg-[#F8FAF9] border border-[#E5EFE8] px-3.5 py-3 flex items-start justify-between gap-2">
            <dt className="text-xs font-medium text-[#52606D] min-w-0">
              <div>ระดับความเชื่อมั่นต่ำ (low)</div>
              {hideLowConfidence && (
                <span
                  data-testid="audit-low-hidden-badge"
                  className="inline-flex items-center mt-1 px-1.5 py-0.5 rounded-md bg-[#FEF3C7] border border-[#F59E0B]/40 text-[10px] font-semibold text-[#92400E]"
                >
                  (ถูกซ่อนจากตัวกรอง · ซ่อนไว้{' '}
                  {hiddenLowConfidenceCount.toLocaleString('th-TH')} จุด)
                </span>
              )}
            </dt>
            <dd className="font-display text-base font-bold text-[#B07C3C] tabular-nums whitespace-nowrap shrink-0">
              {audit.lowConfidenceCount.toLocaleString('th-TH')} จุด
            </dd>
          </div>

          <div className="rounded-xl bg-[#F8FAF9] border border-[#E5EFE8] px-3.5 py-3 flex items-center justify-between gap-2">
            <dt className="text-xs font-medium text-[#52606D]">
              จุดแจ้งเตือน F_ALARM = 1
            </dt>
            <dd className="font-display text-base font-bold text-[#EA580C] tabular-nums whitespace-nowrap">
              {audit.fAlarmCount.toLocaleString('th-TH')} จุด
            </dd>
          </div>

          <div className="rounded-xl bg-[#F8FAF9] border border-[#E5EFE8] px-3.5 py-3 flex items-center justify-between gap-2">
            <dt className="text-xs font-medium text-[#52606D]">
              แถวที่ &quot;จุดใกล้หมู่บ้าน&quot; ว่าง
            </dt>
            <dd className="font-display text-base font-bold text-[#183526] tabular-nums whitespace-nowrap">
              {audit.missingVillageCount.toLocaleString('th-TH')} แถว
            </dd>
          </div>

          <div className="rounded-xl bg-[#F8FAF9] border border-[#E5EFE8] px-3.5 py-3 flex items-center justify-between gap-2">
            <dt className="text-xs font-medium text-[#52606D] whitespace-nowrap">
              พิกัด UTM Zone 47 / 48
            </dt>
            <dd className="font-display font-bold text-[#347638] tabular-nums text-xs text-right">
              Z47: {audit.utmZone47Count.toLocaleString('th-TH')} · Z48:{' '}
              {audit.utmZone48Count.toLocaleString('th-TH')}
              {audit.utmOtherCount > 0
                ? ` · อื่นๆ: ${audit.utmOtherCount.toLocaleString('th-TH')}`
                : ''}
            </dd>
          </div>

          <div className="rounded-xl bg-[#EAF5EE]/70 border border-[#C8DBC9] px-3.5 py-2.5 flex flex-col justify-center text-[11px] text-[#183526] leading-snug">
            <dt className="font-display font-bold text-[#124E2A]">
              ระบบคัดกรอง PII อัตโนมัติ
            </dt>
            <dd className="text-[#3B5244] mt-0.5">
              {audit.strippedPiiColumns.length > 0
                ? `ตรวจพบและซ่อนคอลัมน์อ่อนไหวแล้ว (${audit.strippedPiiColumns.join(', ')})`
                : 'เปิดใช้งาน (ซ่อนเลขบัตรประชาชน/เบอร์โทรศัพท์อัตโนมัติ)'}
            </dd>
          </div>
        </dl>
      </section>

      {/* Raw Data Table */}
      <div className="doae-card p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
          <div>
            <h2 className="font-display text-base font-bold text-[#183526]">
              ตารางข้อมูลดิบจุดความร้อน (Raw Hotspot Data Table)
            </h2>
            <p className="text-xs text-[#52606D] mt-0.5 tabular-nums">
              แสดง {filteredTableRows.length.toLocaleString('th-TH')} รายการ · พิกัด Lat/Lng และ UTM ครบถ้วน
            </p>
          </div>

          <div className="relative w-full sm:w-72">
            <Search
              className="w-4 h-4 text-[#52606D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              aria-label="ค้นหาข้อมูลในตารางทุกคอลัมน์"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="ค้นหา HotSpotID, จังหวัด, ตำบล, หมู่บ้าน..."
              className="w-full rounded-xl border border-[#DCE5DF] pl-9 pr-3 py-2 text-xs text-[#183526] placeholder:text-[#7B8794] focus:outline-none focus:ring-2 focus:ring-[#459E51]/30 focus:border-[#347638]"
            />
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-[#E2E8E4]">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-[#EEF5F0] text-[#124E2A] border-b border-[#D5E3D9]">
                <th className="text-left px-2.5 py-2.5 font-display font-bold whitespace-nowrap">
                  HotSpotID
                </th>
                <th className="text-left px-2.5 py-2.5 font-display font-bold whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('dateBE')}
                    className="inline-flex items-center gap-1 cursor-pointer hover:underline"
                  >
                    <span>วัน/เวลาไทย (UTC)</span>
                    {renderSortIcon('dateBE')}
                  </button>
                </th>
                <th className="text-left px-2.5 py-2.5 font-display font-bold whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('sskId')}
                    className="inline-flex items-center gap-1 cursor-pointer hover:underline"
                  >
                    <span>สสก.</span>
                    {renderSortIcon('sskId')}
                  </button>
                </th>
                <th className="text-left px-2.5 py-2.5 font-display font-bold whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('province')}
                    className="inline-flex items-center gap-1 cursor-pointer hover:underline"
                  >
                    <span>จังหวัด / อำเภอ / ตำบล</span>
                    {renderSortIcon('province')}
                  </button>
                </th>
                <th className="text-left px-2.5 py-2.5 font-display font-bold whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('landUseCode')}
                    className="inline-flex items-center gap-1 cursor-pointer hover:underline"
                  >
                    <span>การใช้ที่ดิน</span>
                    {renderSortIcon('landUseCode')}
                  </button>
                </th>
                <th className="text-right px-2.5 py-2.5 font-display font-bold whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('frp')}
                    className="inline-flex items-center gap-1 cursor-pointer hover:underline"
                  >
                    <span>FRP</span>
                    {renderSortIcon('frp')}
                  </button>
                </th>
                <th className="text-left px-2.5 py-2.5 font-display font-bold whitespace-nowrap">
                  พิกัด Lat/Lng &amp; UTM
                </th>
                <th className="text-left px-2.5 py-2.5 font-display font-bold whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('distanceKm')}
                    className="inline-flex items-center gap-1 cursor-pointer hover:underline"
                  >
                    <span>หมู่บ้านใกล้เคียง</span>
                    {renderSortIcon('distanceKm')}
                  </button>
                </th>
                <th className="text-center px-2.5 py-2.5 font-display font-bold whitespace-nowrap">
                  ลิงก์
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF2EF]">
              {pageRows.map((rec) => (
                <tr
                  key={rec.hotSpotId}
                  className="even:bg-[#FAFCFB] hover:bg-[#F1F7F3] transition-colors"
                >
                  <td className="px-2.5 py-2 font-mono text-[11px] text-[#334155] whitespace-nowrap">
                    <div>{rec.hotSpotId}</div>
                    <div className="text-[10px] text-[#52606D]">
                      {rec.satellite} · {rec.confidence}
                      {rec.fAlarm === 1 ? ' · ALARM' : ''}
                    </div>
                  </td>
                  <td className="px-2.5 py-2 whitespace-nowrap tabular-nums">
                    <div className="font-medium text-[#183526]">
                      {formatThaiDateShort(rec.dateBE)} {formatThaiTime(rec.thaiTime)}
                    </div>
                    <div className="text-[10px] text-[#52606D]">
                      UTC: {rec.acqDate} ({rec.acqTime})
                    </div>
                  </td>
                  <td className="px-2.5 py-2 whitespace-nowrap font-semibold text-[#1C4C2F]">
                    {rec.sskShortName}
                  </td>
                  <td className="px-2.5 py-2 whitespace-nowrap">
                    <div className="font-semibold text-[#183526]">จ.{rec.province}</div>
                    <div className="text-[11px] text-[#52606D]">
                      อ.{rec.amphoe} ต.{rec.tambon}
                    </div>
                  </td>
                  <td className="px-2.5 py-2 whitespace-nowrap">
                    <div className="font-medium text-[#183526]">{rec.landUse}</div>
                    <div className="text-[10px] font-mono text-[#52606D]">
                      {rec.landUseCode} · [{rec.respCode}] {rec.respArea}
                    </div>
                  </td>
                  <td className="px-2.5 py-2 text-right tabular-nums whitespace-nowrap">
                    <div className="font-display font-bold text-[#EA580C]">
                      {rec.frp.toFixed(2)} MW
                    </div>
                    <div className="text-[10px] text-[#52606D]">
                      T4: {rec.brightTi4.toFixed(1)}K
                    </div>
                  </td>
                  <td className="px-2.5 py-2 font-mono text-[11px] text-[#334155] whitespace-nowrap tabular-nums">
                    <div>
                      {rec.latitude.toFixed(5)}, {rec.longitude.toFixed(5)}
                    </div>
                    <div className="text-[10px] text-[#52606D]">
                      Z{rec.utmZone} E:{rec.utmEast} N:{rec.utmNorth}
                    </div>
                  </td>
                  <td className="px-2.5 py-2 whitespace-nowrap">
                    <div className="text-[#183526]">
                      {rec.nearVillage || <span className="text-[#52606D]">-</span>}
                    </div>
                    <div className="text-[10px] text-[#52606D] tabular-nums">
                      {rec.distanceKm !== null
                        ? `${rec.distanceKm} กม. (${rec.direction} ${rec.angleDeg ?? ''}°)`
                        : '-'}
                    </div>
                  </td>
                  <td className="px-2.5 py-2 text-center whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onFocusHotspotOnMap(rec.hotSpotId)}
                        title="ดูบนแผนที่ระบบ"
                        aria-label={`ดูจุด ${rec.hotSpotId} บนแผนที่ระบบ`}
                        className="p-1.5 rounded-lg bg-[#EAF5EE] text-[#1C4C2F] hover:bg-[#347638] hover:text-white transition-colors cursor-pointer"
                      >
                        <MapPin className="w-3.5 h-3.5" />
                      </button>
                      <a
                        href={rec.googleMapLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="เปิดใน Google Maps"
                        aria-label={`เปิดจุด ${rec.hotSpotId} ใน Google Maps`}
                        className="p-1.5 rounded-lg bg-[#F1F5F2] text-[#334155] hover:bg-[#124E2A] hover:text-white transition-colors"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="mt-4 flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-[#E8EFEA] text-xs text-[#52606D]">
          <div className="tabular-nums">
            หน้า {safePage} จาก {totalPages} (แสดง{' '}
            {filteredTableRows.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1}–
            {Math.min(safePage * PAGE_SIZE, filteredTableRows.length)} จาก{' '}
            {filteredTableRows.length.toLocaleString('th-TH')} แถว)
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPage(1)}
              disabled={safePage <= 1}
              className="px-2.5 py-1.5 rounded-lg border border-[#DCE5DF] text-[#183526] hover:bg-[#EAF5EE] disabled:opacity-40 cursor-pointer"
            >
              หน้าแรก
            </button>
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={safePage <= 1}
              className="px-2.5 py-1.5 rounded-lg border border-[#DCE5DF] text-[#183526] hover:bg-[#EAF5EE] disabled:opacity-40 cursor-pointer"
            >
              ก่อนหน้า
            </button>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={safePage >= totalPages}
              className="px-2.5 py-1.5 rounded-lg border border-[#DCE5DF] text-[#183526] hover:bg-[#EAF5EE] disabled:opacity-40 cursor-pointer"
            >
              ถัดไป
            </button>
            <button
              type="button"
              onClick={() => setPage(totalPages)}
              disabled={safePage >= totalPages}
              className="px-2.5 py-1.5 rounded-lg border border-[#DCE5DF] text-[#183526] hover:bg-[#EAF5EE] disabled:opacity-40 cursor-pointer"
            >
              สุดท้าย
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
