import {
  formatChangePctCell,
  formatChangePctSummary,
  formatCompareWindowText,
  formatSignedDiff,
  formatThaiDateTimeNow,
  KPI_PENDING_BANNER_TEXT,
  KPI_SCORE_RUBRIC,
  KPI_THREE_MEASURES,
  type Kpi124Report,
  type KpiScoreCategory,
} from '../utils/kpi124';

interface Kpi124PrintReportProps {
  report: Kpi124Report;
  processedAt: Date;
  hideLowConfidence: boolean;
  landUseFilterLabel?: string;
}

function getPrintScoreBadgeStyle(category: KpiScoreCategory): {
  bg: string;
  text: string;
  border: string;
  label: string;
} {
  switch (category) {
    case 'pending':
      return {
        bg: '#F1F5F9',
        text: '#475569',
        border: '#CBD5E1',
        label: 'รอข้อมูล',
      };
    case 'zero_both':
      return {
        bg: '#E0F2FE',
        text: '#0369A1',
        border: '#7DD3FC',
        label: '5 (ปลอดเผา)',
      };
    case 'score_5':
      return {
        bg: '#EAF5EE',
        text: '#124E2A',
        border: '#88C588',
        label: '5',
      };
    case 'score_4':
      return {
        bg: '#ECFDF5',
        text: '#047857',
        border: '#A7F3D0',
        label: '4',
      };
    case 'score_3':
      return {
        bg: '#FEFCE8',
        text: '#A16207',
        border: '#FDE047',
        label: '3',
      };
    case 'score_2':
      return {
        bg: '#FFF7ED',
        text: '#C2410C',
        border: '#FDBA74',
        label: '2',
      };
    case 'score_1':
      return {
        bg: '#FEF2F2',
        text: '#B91C1C',
        border: '#FCA5A5',
        label: '1',
      };
    case 'increased':
    default:
      return {
        bg: '#FEE2E2',
        text: '#991B1B',
        border: '#F87171',
        label: 'เพิ่มขึ้น',
      };
  }
}

export function Kpi124PrintReport({
  report,
  processedAt,
  hideLowConfidence,
  landUseFilterLabel,
}: Kpi124PrintReportProps) {
  const overallBadge = getPrintScoreBadgeStyle(report.overall.category);
  const processedAtText = formatThaiDateTimeNow(processedAt);

  return (
    <article
      id="kpi124-print-report"
      data-testid="kpi124-print-report"
      aria-label="รายงานสรุปผลการประเมินตัวชี้วัด 1.2.4 สำหรับพิมพ์และบันทึก PDF"
      className="kpi124-print-only bg-white text-[#111827]"
    >
      {/* 1. Official Government Header */}
      <header className="print-card border-b-2 border-[#124E2A] pb-2.5 mb-3">
        <div className="flex items-center gap-3">
          <img
            src="/images/doae-logo.png"
            alt="กรมส่งเสริมการเกษตร (DOAE)"
            referrerPolicy="no-referrer"
            className="h-12 w-auto object-contain rounded-md shrink-0"
          />
          <div className="min-w-0 flex-1">
            <div className="text-[10px] font-semibold text-[#124E2A] tracking-wide">
              กรมส่งเสริมการเกษตร · กองวิจัยและพัฒนางานส่งเสริมการเกษตร
            </div>
            <h1 className="text-[13.5px] font-bold text-[#124E2A] leading-snug mt-0.5">
              รายงานสรุปผลการประเมินตัวชี้วัด 1.2.4 ร้อยละที่ลดลงของจำนวนจุดความร้อน (Hotspot) ในพื้นที่เกษตรกรรม
            </h1>
            <p className="text-[10.5px] text-[#334155] leading-snug mt-0.5">
              กรอบตัวชี้วัดของเกษตรจังหวัด และเกษตรกรุงเทพมหานคร ประจำปีงบประมาณ พ.ศ. 2570
              (1.2 งานที่ได้รับถ่ายทอดจากตัวชี้วัดกรมฯ / ตัวชี้วัดอธิบดี)
            </p>
          </div>
        </div>

        {/* Metadata Bar */}
        <div className="mt-2.5 rounded-md border border-[#CBD5E1] bg-[#F8FAF9] px-2.5 py-1.5 text-[9.5px] leading-relaxed text-[#1E293B]">
          <div className="grid grid-cols-2 gap-x-4 gap-y-0.5">
            <div>
              <span className="font-semibold text-[#124E2A]">รอบการประเมิน:</span>{' '}
              {report.roundMeta.evaluationPeriodLabel}
            </div>
            <div>
              <span className="font-semibold text-[#124E2A]">โหมดเปรียบเทียบ:</span>{' '}
              {report.compareModeMeta.label}
            </div>
            <div>
              <span className="font-semibold text-[#124E2A]">ขอบเขตพื้นที่:</span>{' '}
              {report.scopeLabel}
              {landUseFilterLabel ? ` · การใช้ที่ดิน: ${landUseFilterLabel}` : ''}
              {hideLowConfidence ? ' · ซ่อนความเชื่อมั่นต่ำ (low)' : ''}
            </div>
            <div>
              <span className="font-semibold text-[#124E2A]">วันที่และเวลาประมวลผล:</span>{' '}
              <span className="tabular-nums">{processedAtText}</span>
              {' · '}
              <span className="font-semibold text-[#124E2A]">หน่วยงานตรวจสอบหลักฐาน:</span> กพร.
            </div>
          </div>
          <div className="mt-0.5 text-[9px] text-[#475569] border-t border-[#E2E8E4] pt-0.5">
            <span className="font-semibold">ช่วงข้อมูลเปรียบเทียบ:</span>{' '}
            {formatCompareWindowText(report)}
          </div>
        </div>
      </header>

      {/* 2. KPI Summary & 7-Category Distribution Strip */}
      <section className="print-card mb-3">
        <div className="grid grid-cols-4 gap-2 mb-2">
          <div className="rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1.5">
            <div className="text-[9px] text-[#475569] font-medium">ฐานปีงบประมาณ 2569</div>
            <div className="text-[14px] font-bold text-[#183526] tabular-nums leading-tight mt-0.5">
              {report.totalBase.toLocaleString('th-TH')}{' '}
              <span className="text-[9.5px] font-normal text-[#475569]">จุด</span>
            </div>
          </div>

          <div className="rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1.5">
            <div className="text-[9px] text-[#475569] font-medium">ผลสะสมปีงบประมาณ 2570</div>
            <div className="text-[14px] font-bold text-[#124E2A] tabular-nums leading-tight mt-0.5">
              {report.totalCurrent === null ? (
                <span className="text-[#64748B]">-</span>
              ) : (
                <>
                  {report.totalCurrent.toLocaleString('th-TH')}{' '}
                  <span className="text-[9.5px] font-normal text-[#475569]">จุด</span>
                </>
              )}
            </div>
          </div>

          <div className="rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1.5">
            <div className="text-[9px] text-[#475569] font-medium">เปลี่ยนแปลง (จุด / %)</div>
            <div className="text-[11px] font-bold tabular-nums leading-tight mt-0.5 text-[#183526]">
              {report.overall.diff === null ? (
                <span className="text-[#64748B]">- (รอข้อมูลปีงบ 70)</span>
              ) : (
                <>
                  {formatSignedDiff(report.overall.diff)} จุด{' '}
                  <span
                    className={
                      report.overall.category === 'increased'
                        ? 'text-[#B91C1C]'
                        : 'text-[#124E2A]'
                    }
                  >
                    (
                    {formatChangePctSummary(
                      report.overall.changePct,
                      report.overall.category
                    )}
                    )
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="rounded-md border border-[#CBD5E1] bg-[#F8FAF9] px-2.5 py-1.5 flex items-center justify-between gap-2">
            <div>
              <div className="text-[9px] text-[#475569] font-medium">ระดับคะแนนภาพรวม</div>
              <div className="text-[10px] font-semibold text-[#183526] mt-0.5">
                {report.overall.statusLabel}
              </div>
            </div>
            <span
              className="inline-flex items-center justify-center px-2 py-0.5 rounded font-bold text-[10.5px] border tabular-nums shrink-0"
              style={{
                backgroundColor: overallBadge.bg,
                color: overallBadge.text,
                borderColor: overallBadge.border,
              }}
            >
              {report.overall.category === 'pending'
                ? 'รอข้อมูล'
                : report.overall.score === 0
                  ? 'เพิ่มขึ้น'
                  : `คะแนน ${report.overall.score}`}
            </span>
          </div>
        </div>

        {/* 7-Category Score Breakdown Strip */}
        <div className="rounded-md border border-[#CBD5E1] bg-[#F8FAF9] px-2.5 py-1.5">
          <div className="text-[9px] font-semibold text-[#124E2A] mb-1">
            สรุปจำนวนจังหวัดแยกตามระดับคะแนน (
            {report.hasFy70Data
              ? `รวม ${report.rows.length} จังหวัด`
              : `รอข้อมูลปีงบ 70 · ยังไม่ประเมินคะแนน ${report.rows.length} จังหวัด`}
            )
          </div>
          <div className="grid grid-cols-7 gap-1.5 text-center">
            {[
              {
                label: 'คะแนน 5',
                count: report.distribution.score5,
                bg: '#EAF5EE',
                text: '#124E2A',
                border: '#88C588',
              },
              {
                label: 'คะแนน 4',
                count: report.distribution.score4,
                bg: '#ECFDF5',
                text: '#047857',
                border: '#A7F3D0',
              },
              {
                label: 'คะแนน 3',
                count: report.distribution.score3,
                bg: '#FEFCE8',
                text: '#A16207',
                border: '#FDE047',
              },
              {
                label: 'คะแนน 2',
                count: report.distribution.score2,
                bg: '#FFF7ED',
                text: '#C2410C',
                border: '#FDBA74',
              },
              {
                label: 'คะแนน 1',
                count: report.distribution.score1,
                bg: '#FEF2F2',
                text: '#B91C1C',
                border: '#FCA5A5',
              },
              {
                label: 'เพิ่มขึ้น',
                count: report.distribution.increased,
                bg: '#FEE2E2',
                text: '#991B1B',
                border: '#F87171',
              },
              {
                label: 'ปลอดการเผาต่อเนื่อง',
                count: report.distribution.zeroBoth,
                bg: '#E0F2FE',
                text: '#0369A1',
                border: '#7DD3FC',
              },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded border px-1 py-1"
                style={{
                  backgroundColor: item.bg,
                  borderColor: item.border,
                  color: item.text,
                }}
              >
                <div className="text-[8px] font-semibold leading-tight">{item.label}</div>
                <div className="text-[11px] font-bold tabular-nums leading-tight mt-0.5">
                  {item.count} <span className="text-[8px] font-normal">จว.</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pending Guard Banner in PDF when FY 2570 = 0 */}
      {!report.hasFy70Data && (
        <div className="print-card mb-2.5 rounded-md border border-[#F59E0B] bg-[#FFFBEB] px-2.5 py-1.5 text-[9px] font-semibold text-[#92400E]">
          หมายเหตุสถานะข้อมูล: {KPI_PENDING_BANNER_TEXT}
        </div>
      )}

      {/* 3. Full Provincial Scoring Table (NO pagination — all filtered rows) */}
      <section className="mb-3">
        <div className="text-[10.5px] font-bold text-[#124E2A] mb-1">
          ตารางสรุปผลคะแนนตัวชี้วัด 1.2.4 รายจังหวัด ({report.rows.length} จังหวัด)
        </div>
        <table className="kpi124-print-table w-full border-collapse text-[9px] leading-tight">
          <thead>
            <tr className="bg-[#124E2A] text-white">
              <th className="border border-[#124E2A] px-1 py-1.5 text-center w-[5%]">ลำดับ</th>
              <th className="border border-[#124E2A] px-1.5 py-1.5 text-left w-[17.5%]">จังหวัด / กทม.</th>
              <th className="border border-[#124E2A] px-1 py-1.5 text-center w-[7.5%]">เขต สสก.</th>
              <th className="border border-[#124E2A] px-1 py-1.5 text-right w-[9.5%]">
                ฐานปีงบ 69
                <br />
                <span className="font-normal opacity-90">(จุด)</span>
              </th>
              <th className="border border-[#124E2A] px-1 py-1.5 text-right w-[9.5%]">
                ผลปีงบ 70
                <br />
                <span className="font-normal opacity-90">(จุด)</span>
              </th>
              <th className="border border-[#124E2A] px-1 py-1.5 text-right w-[9.5%]">
                เปลี่ยนแปลง
                <br />
                <span className="font-normal opacity-90">(จุด)</span>
              </th>
              <th className="border border-[#124E2A] px-1 py-1.5 text-right w-[10.5%]">
                เปลี่ยนแปลง
                <br />
                <span className="font-normal opacity-90">(%)</span>
              </th>
              <th className="border border-[#124E2A] px-1 py-1.5 text-center w-[8.5%]">
                คะแนน
                <br />
                <span className="font-normal opacity-90">(1–5)</span>
              </th>
              <th className="border border-[#124E2A] px-1 py-1.5 text-right w-[9.5%]">
                โควตาคะแนน 5
                <br />
                <span className="font-normal opacity-90">(จุด)</span>
              </th>
              <th className="border border-[#124E2A] px-1.5 py-1.5 text-left w-[13%]">สถานะ</th>
            </tr>
          </thead>
          <tbody>
            {report.rows.map((row, idx) => {
              const badge = getPrintScoreBadgeStyle(row.category);
              return (
                <tr
                  key={row.province}
                  className={idx % 2 === 1 ? 'bg-[#F8FAF9]' : 'bg-white'}
                >
                  <td className="border border-[#CBD5E1] px-1 py-1 text-center tabular-nums text-[#475569]">
                    {row.rank}
                  </td>
                  <td className="border border-[#CBD5E1] px-1.5 py-1 font-medium text-[#111827]">
                    {row.province}
                  </td>
                  <td className="border border-[#CBD5E1] px-1 py-1 text-center text-[#334155]">
                    {row.sskShortName}
                  </td>
                  <td className="border border-[#CBD5E1] px-1 py-1 text-right tabular-nums">
                    {row.baseCount.toLocaleString('th-TH')}
                  </td>
                  <td
                    className={`border border-[#CBD5E1] px-1 py-1 text-right tabular-nums ${
                      row.currentCount === null
                        ? 'text-[#64748B]'
                        : 'font-semibold text-[#124E2A]'
                    }`}
                  >
                    {row.currentCount === null
                      ? '-'
                      : row.currentCount.toLocaleString('th-TH')}
                  </td>
                  <td
                    className={`border border-[#CBD5E1] px-1 py-1 text-right tabular-nums font-medium ${
                      row.diff === null
                        ? 'text-[#64748B] font-normal'
                        : row.diff > 0
                          ? 'text-[#B91C1C]'
                          : row.diff < 0
                            ? 'text-[#124E2A]'
                            : 'text-[#475569]'
                    }`}
                  >
                    {formatSignedDiff(row.diff)}
                  </td>
                  <td
                    className={`border border-[#CBD5E1] px-1 py-1 text-right tabular-nums font-semibold ${
                      row.category === 'pending'
                        ? 'text-[#64748B] font-normal'
                        : row.category === 'increased'
                          ? 'text-[#B91C1C]'
                          : 'text-[#124E2A]'
                    }`}
                  >
                    {formatChangePctCell(row.changePct, row.category)}
                  </td>
                  <td className="border border-[#CBD5E1] px-1 py-0.5 text-center">
                    <span
                      className="inline-block px-1.5 py-0.5 rounded border font-bold text-[8.5px] tabular-nums leading-none whitespace-nowrap"
                      style={{
                        backgroundColor: badge.bg,
                        color: badge.text,
                        borderColor: badge.border,
                      }}
                    >
                      {badge.label}
                    </span>
                  </td>
                  <td className="border border-[#CBD5E1] px-1 py-1 text-right tabular-nums text-[#124E2A] font-medium">
                    {row.quotaScore5.toLocaleString('th-TH')}
                  </td>
                  <td
                    className={`border border-[#CBD5E1] px-1.5 py-1 ${
                      row.category === 'pending' ? 'text-[#64748B]' : 'text-[#334155]'
                    }`}
                  >
                    {row.statusLabel}
                  </td>
                </tr>
              );
            })}

            {/* Grand Total Row */}
            <tr className="bg-[#EAF5EE] font-bold text-[#124E2A]">
              <td
                colSpan={3}
                className="border border-[#94A3B8] px-2 py-1.5 text-center"
              >
                รวมทั้งหมด ({report.rows.length} จังหวัด)
              </td>
              <td className="border border-[#94A3B8] px-1 py-1.5 text-right tabular-nums">
                {report.totalBase.toLocaleString('th-TH')}
              </td>
              <td className="border border-[#94A3B8] px-1 py-1.5 text-right tabular-nums">
                {report.totalCurrent === null
                  ? '-'
                  : report.totalCurrent.toLocaleString('th-TH')}
              </td>
              <td className="border border-[#94A3B8] px-1 py-1.5 text-right tabular-nums">
                {formatSignedDiff(report.overall.diff)}
              </td>
              <td className="border border-[#94A3B8] px-1 py-1.5 text-right tabular-nums">
                {formatChangePctCell(
                  report.overall.changePct,
                  report.overall.category
                )}
              </td>
              <td className="border border-[#94A3B8] px-1 py-1 text-center">
                <span
                  className="inline-block px-1.5 py-0.5 rounded border font-bold text-[8.5px] tabular-nums leading-none whitespace-nowrap"
                  style={{
                    backgroundColor: overallBadge.bg,
                    color: overallBadge.text,
                    borderColor: overallBadge.border,
                  }}
                >
                  {overallBadge.label}
                </span>
              </td>
              <td className="border border-[#94A3B8] px-1 py-1.5 text-right tabular-nums">
                {report.overall.quotaScore5.toLocaleString('th-TH')}
              </td>
              <td className="border border-[#94A3B8] px-1.5 py-1.5 text-left">
                {report.overall.statusLabel}
              </td>
            </tr>
          </tbody>
        </table>
      </section>

      {/* 4. Official Rubric, Data Source, 3 Measures, and Official Notes */}
      <section className="print-card rounded-md border border-[#CBD5E1] bg-[#FAFDFB] p-2.5 mb-3 text-[9px] leading-relaxed text-[#1E293B]">
        <div className="font-bold text-[10px] text-[#124E2A] mb-1.5">
          หลักเกณฑ์ประกอบการพิจารณา แหล่งข้อมูล มาตรการ และหมายเหตุท้ายรายงาน
        </div>

        {/* Compact Score 1-5 Rubric Table */}
        <div className="mb-2">
          <div className="font-semibold text-[#183526] mb-1">เกณฑ์ระดับคะแนนตัวชี้วัด 1.2.4 (1–5 คะแนน):</div>
          <div className="grid grid-cols-5 gap-1.5 text-center">
            {KPI_SCORE_RUBRIC.map((item) => (
              <div
                key={item.score}
                className="rounded border px-1.5 py-1"
                style={{
                  backgroundColor: item.badgeBg,
                  borderColor: item.badgeBorder,
                  color: item.badgeText,
                }}
              >
                <div className="font-bold text-[9px]">คะแนน {item.score}</div>
                <div className="text-[8.5px] tabular-nums">{item.rangeLabel}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Data Source */}
        <div className="mb-1.5">
          <span className="font-semibold text-[#124E2A]">แหล่งข้อมูลและหลักฐาน:</span>{' '}
          รายงานข้อมูลจุดความร้อนประจำวันของระบบ VIIRS ผ่านเว็บไซต์ของสำนักงานพัฒนาเทคโนโลยีอวกาศและภูมิสารสนเทศ
          (องค์การมหาชน) (GISTDA) ในพื้นที่เกษตรกรรม
        </div>

        {/* 3 Core Measures FY 69/70 */}
        <div className="mb-1.5">
          <div className="font-semibold text-[#124E2A]">
            สรุป 3 มาตรการหลักป้องกันและแก้ไขปัญหาการเผาในพื้นที่เกษตรกรรม ปี 69/70:
          </div>
          <div className="pl-2 mt-0.5 space-y-0.5">
            {KPI_THREE_MEASURES.map((m) => (
              <div key={m.index}>
                ({m.index}) <span className="font-semibold">{m.title}</span> — {m.detail}
              </div>
            ))}
          </div>
        </div>

        {/* Official Remarks */}
        <div className="border-t border-[#CBD5E1] pt-1.5 mt-1.5">
          <div className="font-semibold text-[#124E2A]">หมายเหตุตามเอกสารทางการ:</div>
          <ol className="list-decimal pl-4 mt-0.5 space-y-0.5">
            <li>
              <span className="font-semibold">การอุทธรณ์:</span> สามารถอุทธรณ์ได้ —
              เกษตรจังหวัด / เกษตรกรุงเทพมหานครอุทธรณ์ตัวชี้วัดภายในระยะเวลาที่กำหนด
            </li>
            <li>
              <span className="font-semibold">กำหนดส่งผล:</span>{' '}
              {report.roundMeta.submissionDeadlineNote}
            </li>
          </ol>
        </div>
      </section>

      {/* 5. Official 2-Column Signature Block */}
      <section className="print-card mt-4 pt-2">
        <div className="grid grid-cols-2 gap-8 text-[9.5px] text-[#1E293B]">
          <div className="text-center space-y-2.5 border border-[#E2E8E4] rounded-md px-4 py-3">
            <div className="font-bold text-[#124E2A]">ผู้จัดทำ / ประมวลผลข้อมูล</div>
            <div className="pt-5">ลงชื่อ ...........................................................................</div>
            <div>( ........................................................................... )</div>
            <div>ตำแหน่ง ...........................................................................</div>
            <div>วันที่ ........../..................../....................</div>
          </div>

          <div className="text-center space-y-2.5 border border-[#E2E8E4] rounded-md px-4 py-3">
            <div className="font-bold text-[#124E2A]">
              ผู้ตรวจสอบ / รับรองผล (กองวิจัยและพัฒนางานส่งเสริมการเกษตร)
            </div>
            <div className="pt-5">ลงชื่อ ...........................................................................</div>
            <div>( ........................................................................... )</div>
            <div>ตำแหน่ง ...........................................................................</div>
            <div>วันที่ ........../..................../....................</div>
          </div>
        </div>

        <div className="mt-3 pt-1.5 border-t border-[#E2E8E4] flex items-center justify-between text-[8px] text-[#64748B]">
          <span>
            ระบบรายงานฐานข้อมูลจุดความร้อน (Hotspot) ภาคการเกษตร · กรมส่งเสริมการเกษตร (สสก. 1–6)
          </span>
          <span className="tabular-nums">ประมวลผลเมื่อ {processedAtText}</span>
        </div>
      </section>
    </article>
  );
}
