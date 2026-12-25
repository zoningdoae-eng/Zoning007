import {
  ALLOWED_AGRI_LAND_USE_CODES,
  LAND_USE_CATALOG,
} from '../constants/sskMap';
import type {
  ComparisonExportBundle,
  ProvinceExportBundle,
} from '../utils/executiveExport';
import { formatCustomDiffText } from '../utils/top10Analytics';

export type ExecutivePrintTarget =
  | { kind: 'compare'; bundle: ComparisonExportBundle }
  | { kind: 'province'; bundle: ProvinceExportBundle };

interface ExecutivePrintReportProps {
  target: ExecutivePrintTarget | null;
  generatedAt: string;
}

export function ExecutivePrintReport({
  target,
  generatedAt,
}: ExecutivePrintReportProps) {
  if (!target) return null;

  if (target.kind === 'province') {
    const b = target.bundle;
    const labelA = b.period?.compactLabelA || b.period?.label || '-';
    const labelB = b.compareEnabled
      ? b.period?.compactLabelB || b.period?.prevLabel || '-'
      : 'ไม่เปรียบเทียบ';
    const maxLu = Math.max(1, ...b.landUseBreakdown.map((l) => l.count));

    return (
      <section
        data-testid="executive-print-report"
        data-print-kind="province"
        aria-label="รายงานผู้บริหารรายจังหวัดสำหรับพิมพ์ PDF A4"
        className="executive-print-only text-[#111827]"
      >
        {/* Official DOAE Print Header */}
        <div className="border-b-2 border-[#124E2A] pb-3 mb-4 flex items-start justify-between gap-4">
          <div>
            <div className="text-[11px] font-bold tracking-wide text-[#347638] uppercase">
              HOTSPOT REPORT · DEPARTMENT OF AGRICULTURAL EXTENSION
            </div>
            <h1 className="text-[19px] font-bold text-[#124E2A] leading-snug mt-0.5">
              รายงานสรุปจุดความร้อนในพื้นที่เกษตร รายจังหวัด | กรมส่งเสริมการเกษตร
            </h1>
            <p className="text-[12px] text-[#334155] mt-1">
              จังหวัด: <strong className="text-[#124E2A]">จ.{b.province}</strong> ({b.sskName})
              {' · '}ขอบเขตข้อมูล: {b.scopeLabel}
            </p>
            <p className="text-[11.5px] text-[#52606D] mt-0.5">
              ช่วงหลัก (A): <strong>{labelA}</strong> ({b.daysA} วัน)
              {b.compareEnabled && (
                <>
                  {' · '}ช่วงเปรียบเทียบ (B): <strong>{labelB}</strong> ({b.daysB} วัน)
                </>
              )}
            </p>
          </div>
          <div className="text-right shrink-0">
            <div className="inline-block px-2.5 py-1 rounded bg-[#EAF5EE] border border-[#CFE2D5] text-[11px] font-bold text-[#124E2A]">
              {b.rank ? `อันดับที่ ${b.rank} ของประเทศ` : 'ไม่พบจุดในช่วง A'}
            </div>
            <div className="text-[10px] text-[#52606D] mt-1 tabular-nums">
              พิมพ์เมื่อ {generatedAt}
            </div>
          </div>
        </div>

        {/* KPI Cards Row */}
        <div className="grid grid-cols-4 gap-2.5 mb-4">
          <div className="print-card rounded-lg border border-[#CFE2D5] bg-[#FAFDFB] p-2.5">
            <div className="text-[10px] font-semibold text-[#52606D]">
              ยอดจุดความร้อนช่วงหลัก (A)
            </div>
            <div className="text-[20px] font-bold text-[#124E2A] tabular-nums mt-0.5">
              {b.countA.toLocaleString('th-TH')}{' '}
              <span className="text-[11px] font-normal text-[#52606D]">จุด</span>
            </div>
            <div className="text-[10px] text-[#52606D] tabular-nums">
              สัดส่วน {b.sharePct.toFixed(1)}% ของขอบเขต
            </div>
          </div>

          <div className="print-card rounded-lg border border-[#E2E8E4] bg-white p-2.5">
            <div className="text-[10px] font-semibold text-[#52606D]">
              เฉลี่ยต่อวัน (ช่วง A)
            </div>
            <div className="text-[20px] font-bold text-[#183526] tabular-nums mt-0.5">
              {b.avgPerDayA.toFixed(1)}{' '}
              <span className="text-[11px] font-normal text-[#52606D]">จุด/วัน</span>
            </div>
            <div className="text-[10px] text-[#52606D] tabular-nums">
              {b.compareEnabled
                ? `ช่วง B: ${b.avgPerDayB.toFixed(1)} จุด/วัน`
                : `รวม ${b.daysA} วัน`}
            </div>
          </div>

          <div className="print-card rounded-lg border border-[#E2E8E4] bg-white p-2.5">
            <div className="text-[10px] font-semibold text-[#52606D]">
              เปลี่ยนแปลงเทียบช่วง B
            </div>
            <div
              className={`text-[15px] font-bold tabular-nums mt-1 ${
                !b.compareEnabled || b.diff === 0
                  ? 'text-[#334155]'
                  : b.diff > 0
                    ? 'text-[#B91C1C]'
                    : 'text-[#124E2A]'
              }`}
            >
              {b.compareEnabled
                ? formatCustomDiffText(b.diff, b.changePct, b.hasPrevPeriodData)
                : 'ไม่เปรียบเทียบ'}
            </div>
            <div className="text-[10px] text-[#52606D] tabular-nums">
              {b.compareEnabled
                ? `ช่วง B: ${b.countB.toLocaleString('th-TH')} จุด`
                : '-'}
            </div>
          </div>

          <div className="print-card rounded-lg border border-[#E2E8E4] bg-white p-2.5">
            <div className="text-[10px] font-semibold text-[#52606D]">
              ค่าความร้อน FRP (เฉลี่ย/สูงสุด)
            </div>
            <div className="text-[16px] font-bold text-[#EA580C] tabular-nums mt-1">
              {b.avgFrp.toFixed(1)} / {b.maxFrp.toFixed(1)}{' '}
              <span className="text-[10px] font-normal text-[#52606D]">MW</span>
            </div>
            <div className="text-[10px] text-[#52606D] truncate">
              พื้นที่หลัก: {b.mainLandUseLabel}
            </div>
          </div>
        </div>

        {/* 6-Class Land Use Proportion Bar + Table */}
        <div className="print-card rounded-lg border border-[#DCE6E0] p-3 mb-4">
          <h2 className="text-[13px] font-bold text-[#124E2A] mb-2">
            1. สัดส่วนจุดความร้อนตามประเภทการใช้ที่ดินในพื้นที่เกษตร (6 ประเภท)
          </h2>

          {/* Stacked Proportion Bar */}
          {b.countA > 0 && (
            <div className="w-full h-4 rounded overflow-hidden flex border border-[#E2E8E4] mb-3">
              {b.landUseBreakdown
                .filter((lu) => lu.count > 0)
                .map((lu) => (
                  <div
                    key={lu.code}
                    style={{
                      width: `${Math.max(1.5, lu.sharePct)}%`,
                      backgroundColor: lu.color,
                    }}
                    title={`${lu.label}: ${lu.count}`}
                  />
                ))}
            </div>
          )}

          <table className="executive-print-table w-full text-[11px] border-collapse">
            <thead>
              <tr className="bg-[#F4F8F5] text-[#183526] border-y border-[#CFE2D5]">
                <th className="py-1.5 px-2 text-left font-bold w-16">รหัส</th>
                <th className="py-1.5 px-2 text-left font-bold">ประเภทการใช้ที่ดิน</th>
                <th className="py-1.5 px-2 text-left font-bold w-44">สัดส่วนเชิงเปรียบเทียบ</th>
                <th className="py-1.5 px-2 text-right font-bold w-24">จำนวน (จุด)</th>
                <th className="py-1.5 px-2 text-right font-bold w-20">ร้อยละ (%)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5EAE7]">
              {b.landUseBreakdown.map((lu) => (
                <tr key={lu.code}>
                  <td className="py-1.5 px-2 font-mono font-semibold text-[#334155]">
                    {lu.code}
                  </td>
                  <td className="py-1.5 px-2 font-medium text-[#183526]">
                    <span
                      className="inline-block w-2.5 h-2.5 rounded-xs mr-1.5 align-middle"
                      style={{ backgroundColor: lu.color }}
                    />
                    {lu.label}
                  </td>
                  <td className="py-1.5 px-2">
                    <div className="w-full h-2.5 rounded bg-[#EEF3F0] overflow-hidden">
                      {lu.count > 0 && (
                        <div
                          className="h-full rounded"
                          style={{
                            width: `${Math.max(3, (lu.count / maxLu) * 100)}%`,
                            backgroundColor: lu.color,
                          }}
                        />
                      )}
                    </div>
                  </td>
                  <td className="py-1.5 px-2 text-right font-bold tabular-nums text-[#124E2A]">
                    {lu.count.toLocaleString('th-TH')}
                  </td>
                  <td className="py-1.5 px-2 text-right tabular-nums text-[#334155]">
                    {lu.sharePct.toFixed(1)}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Top 10 Amphoes Table */}
        <div className="print-card rounded-lg border border-[#DCE6E0] p-3 mb-4">
          <h2 className="text-[13px] font-bold text-[#124E2A] mb-2">
            2. อำเภอที่พบจุดความร้อนสูงสุด 10 อันดับแรกใน จ.{b.province} (รวมทั้งหมด{' '}
            {b.amphoeBreakdown.length.toLocaleString('th-TH')} อำเภอ)
          </h2>

          {b.top10Amphoes.length === 0 ? (
            <div className="py-6 text-center text-[11.5px] text-[#52606D]">
              ไม่พบจุดความร้อนใน จ.{b.province} ช่วงเวลา {labelA}
            </div>
          ) : (
            <table className="executive-print-table w-full text-[11px] border-collapse">
              <thead>
                <tr className="bg-[#F4F8F5] text-[#183526] border-y border-[#CFE2D5]">
                  <th className="py-1.5 px-2 text-center font-bold w-14">อันดับ</th>
                  <th className="py-1.5 px-2 text-left font-bold">อำเภอ</th>
                  <th className="py-1.5 px-2 text-left font-bold w-56">สัดส่วนภายในจังหวัด</th>
                  <th className="py-1.5 px-2 text-right font-bold w-24">จำนวน (จุด)</th>
                  <th className="py-1.5 px-2 text-right font-bold w-20">ร้อยละ (%)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5EAE7]">
                {b.top10Amphoes.map((amp) => {
                  const maxAmp = Math.max(1, b.top10Amphoes[0].count);
                  return (
                    <tr key={amp.amphoe}>
                      <td className="py-1.5 px-2 text-center font-bold tabular-nums">
                        {amp.rank}
                      </td>
                      <td className="py-1.5 px-2 font-semibold text-[#183526]">
                        อ.{amp.amphoe}
                      </td>
                      <td className="py-1.5 px-2">
                        <div className="w-full h-2.5 rounded bg-[#EEF3F0] overflow-hidden">
                          <div
                            className="h-full rounded"
                            style={{
                              width: `${Math.max(4, (amp.count / maxAmp) * 100)}%`,
                              backgroundColor:
                                amp.rank === 1 ? '#EA580C' : '#347638',
                            }}
                          />
                        </div>
                      </td>
                      <td className="py-1.5 px-2 text-right font-bold tabular-nums text-[#124E2A]">
                        {amp.count.toLocaleString('th-TH')}
                      </td>
                      <td className="py-1.5 px-2 text-right tabular-nums text-[#334155]">
                        {amp.sharePct.toFixed(1)}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Official Print Footer */}
        <footer className="border-t border-[#CFE2D5] pt-2 mt-4 flex items-center justify-between text-[10px] text-[#52606D]">
          <div>
            แหล่งข้อมูล: ดาวเทียม VIIRS (GISTDA) / Google Sheets · ระบบติดตามจุดความร้อน กรมส่งเสริมการเกษตร (สสก. 1–6)
          </div>
          <div className="tabular-nums">จัดทำเมื่อ {generatedAt}</div>
        </footer>
      </section>
    );
  }

  /* ================= COMPARISON PDF A4 LAYOUT ================= */
  const b = target.bundle;
  const labelA = b.period?.compactLabelA || b.period?.label || '-';
  const labelB = b.compareEnabled
    ? b.period?.compactLabelB || b.period?.prevLabel || '-'
    : 'ไม่เปรียบเทียบ';
  const maxBar = Math.max(
    1,
    ...b.rows.flatMap((r) => (b.compareEnabled ? [r.countA, r.countB] : [r.countA]))
  );

  return (
    <section
      data-testid="executive-print-report"
      data-print-kind="compare"
      aria-label="รายงานเปรียบเทียบจุดความร้อนสำหรับพิมพ์ PDF A4"
      className="executive-print-only text-[#111827]"
    >
      {/* Official DOAE Print Header */}
      <div className="border-b-2 border-[#124E2A] pb-3 mb-3 flex items-start justify-between gap-4">
        <div>
          <div className="text-[11px] font-bold tracking-wide text-[#347638] uppercase">
            HOTSPOT REPORT · EXECUTIVE COMPARISON BRIEF
          </div>
          <h1 className="text-[19px] font-bold text-[#124E2A] leading-snug mt-0.5">
            รายงานเปรียบเทียบจุดความร้อนในพื้นที่เกษตร | กรมส่งเสริมการเกษตร
          </h1>
          <p className="text-[12px] text-[#334155] mt-1">
            <strong>{b.title}</strong> · {b.subtitle}
          </p>
          <p className="text-[11px] text-[#52606D] mt-0.5">
            ช่วงหลัก (A): <strong>{labelA}</strong> ({b.daysA} วัน)
            {b.compareEnabled && (
              <>
                {' · '}ช่วงเปรียบเทียบ (B): <strong>{labelB}</strong> ({b.daysB} วัน)
              </>
            )}
          </p>
        </div>
        <div className="text-right shrink-0">
          <div className="inline-block px-2.5 py-1 rounded bg-[#EAF5EE] border border-[#CFE2D5] text-[11px] font-bold text-[#124E2A]">
            {b.target === 'top10' ? 'Top 10 จังหวัดสูงสุด' : `เปรียบเทียบ ${b.rows.length} จังหวัด`}
          </div>
          <div className="text-[10px] text-[#52606D] mt-1 tabular-nums">
            พิมพ์เมื่อ {generatedAt}
          </div>
        </div>
      </div>

      {/* Executive Summary Banner */}
      <div className="print-card rounded-lg bg-[#EAF5EE] border border-[#CFE2D5] px-3 py-2 mb-3 text-[11.5px] font-semibold text-[#124E2A]">
        สรุปผู้บริหาร: {b.executiveSummary}
      </div>

      {/* Horizontal Bar Chart A vs B (Print-safe CSS bars with exact color adjust) */}
      <div className="print-card rounded-lg border border-[#DCE6E0] p-3 mb-4">
        <div className="flex items-center justify-between gap-2 mb-2">
          <h2 className="text-[12.5px] font-bold text-[#124E2A]">
            1. กราฟแท่งเปรียบเทียบจุดความร้อน ช่วงหลัก (A) vs ช่วงเปรียบเทียบ (B)
          </h2>
          <div className="flex items-center gap-3 text-[10px]">
            <span className="inline-flex items-center gap-1 font-semibold text-[#124E2A]">
              <span className="inline-block w-2.5 h-2.5 rounded-xs bg-[#124E2A]" />
              ช่วง A ({labelA})
            </span>
            {b.compareEnabled && (
              <span className="inline-flex items-center gap-1 font-semibold text-[#475569]">
                <span className="inline-block w-2.5 h-2.5 rounded-xs bg-[#CBD5E1] border border-[#94A3B8]" />
                ช่วง B ({labelB})
              </span>
            )}
          </div>
        </div>

        <div className="space-y-1.5">
          {b.rows.map((row) => (
            <div key={row.province} className="flex items-center gap-2 text-[10.5px]">
              <div className="w-36 shrink-0 font-semibold text-[#183526] truncate">
                {row.rank}. {row.province} ({row.sskShortName})
              </div>
              <div className="flex-1 space-y-0.5">
                <div className="w-full h-2.5 rounded-xs bg-[#EEF3F0] overflow-hidden">
                  {row.countA > 0 && (
                    <div
                      className="h-full rounded-xs"
                      style={{
                        width: `${Math.max(2, (row.countA / maxBar) * 100)}%`,
                        backgroundColor: row.rank === 1 ? '#EA580C' : '#124E2A',
                      }}
                    />
                  )}
                </div>
                {b.compareEnabled && (
                  <div className="w-full h-2 rounded-xs bg-[#F1F5F9] overflow-hidden">
                    {row.countB > 0 && (
                      <div
                        className="h-full rounded-xs"
                        style={{
                          width: `${Math.max(2, (row.countB / maxBar) * 100)}%`,
                          backgroundColor: '#CBD5E1',
                        }}
                      />
                    )}
                  </div>
                )}
              </div>
              <div className="w-36 shrink-0 text-right tabular-nums font-semibold">
                <span className="text-[#124E2A]">
                  {row.countA.toLocaleString('th-TH')}
                </span>
                {b.compareEnabled && (
                  <span className="text-[#64748B] font-normal">
                    {' / '}
                    {row.countB.toLocaleString('th-TH')}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Full Comparison Table with all 6 Land-Use Classes */}
      <div className="rounded-lg border border-[#DCE6E0] p-3 mb-4">
        <h2 className="text-[12.5px] font-bold text-[#124E2A] mb-2">
          2. ตารางเปรียบเทียบรายจังหวัดและจำแนกประเภทการใช้ที่ดิน 6 ประเภท (ช่วงหลัก A)
        </h2>

        <table className="executive-print-table w-full text-[9.5px] border-collapse">
          <thead>
            <tr className="bg-[#F4F8F5] text-[#183526] border-y border-[#CFE2D5]">
              <th className="py-1.5 px-1 text-center font-bold">อันดับ</th>
              <th className="py-1.5 px-1.5 text-left font-bold">จังหวัด</th>
              <th className="py-1.5 px-1 text-center font-bold">สสก.</th>
              <th className="py-1.5 px-1 text-right font-bold">ช่วง A</th>
              <th className="py-1.5 px-1 text-right font-bold">เฉลี่ย/วัน</th>
              {b.compareEnabled && (
                <>
                  <th className="py-1.5 px-1 text-right font-bold">ช่วง B</th>
                  <th className="py-1.5 px-1 text-right font-bold">ผลต่าง</th>
                </>
              )}
              {LAND_USE_CATALOG.map((lu) => (
                <th
                  key={lu.code}
                  className="py-1.5 px-1 text-right font-bold whitespace-nowrap"
                  title={lu.label}
                >
                  {lu.code}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5EAE7]">
            {b.rows.map((row) => (
              <tr key={row.province}>
                <td className="py-1.5 px-1 text-center font-bold tabular-nums">
                  {row.rank}
                </td>
                <td className="py-1.5 px-1.5 font-semibold text-[#183526] whitespace-nowrap">
                  {row.province}
                </td>
                <td className="py-1.5 px-1 text-center text-[#52606D] whitespace-nowrap">
                  {row.sskShortName}
                </td>
                <td className="py-1.5 px-1 text-right font-bold text-[#124E2A] tabular-nums">
                  {row.countA.toLocaleString('th-TH')}
                </td>
                <td className="py-1.5 px-1 text-right tabular-nums text-[#334155]">
                  {row.avgPerDayA.toFixed(1)}
                </td>
                {b.compareEnabled && (
                  <>
                    <td className="py-1.5 px-1 text-right tabular-nums text-[#475569]">
                      {row.countB.toLocaleString('th-TH')}
                    </td>
                    <td
                      className={`py-1.5 px-1 text-right font-semibold tabular-nums whitespace-nowrap ${
                        row.diff > 0
                          ? 'text-[#B91C1C]'
                          : row.diff < 0
                            ? 'text-[#124E2A]'
                            : 'text-[#52606D]'
                      }`}
                    >
                      {formatCustomDiffText(
                        row.diff,
                        row.changePct,
                        row.hasPrevBaselineData
                      )}
                    </td>
                  </>
                )}
                {ALLOWED_AGRI_LAND_USE_CODES.map((code) => (
                  <td
                    key={code}
                    className="py-1.5 px-1 text-right tabular-nums text-[#334155]"
                  >
                    {(row.landUseCounts[code] ?? 0).toLocaleString('th-TH')}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-2 text-[9px] text-[#52606D]">
          หมายเหตุรหัสการใช้ที่ดิน: A101 = นาข้าว · A999 = เกษตรอื่น ๆ · A202 = ข้าวโพดและไร่หมุนเวียน · A203 = อ้อย · O000 = อื่น ๆ · F000 = พื้นที่ป่า (ในพื้นที่รับผิดชอบ = พื้นที่เกษตร)
        </div>
      </div>

      {/* Official Print Footer */}
      <footer className="border-t border-[#CFE2D5] pt-2 mt-4 flex items-center justify-between text-[10px] text-[#52606D]">
        <div>
          แหล่งข้อมูล: ดาวเทียม VIIRS (GISTDA) / Google Sheets · ระบบติดตามจุดความร้อน กรมส่งเสริมการเกษตร (สสก. 1–6)
        </div>
        <div className="tabular-nums">จัดทำเมื่อ {generatedAt}</div>
      </footer>
    </section>
  );
}
