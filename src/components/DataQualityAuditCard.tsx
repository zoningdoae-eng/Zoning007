import { useMemo } from 'react';
import { ShieldCheck } from 'lucide-react';
import type { HotspotRecord } from '../types/hotspot';
import { computeDataQualityAudit } from '../utils/analytics';
import { DataQualityAuditHelpButton } from './HelpPopoverButton';

interface DataQualityAuditCardProps {
  records: HotspotRecord[];
  duplicateCount: number;
  strippedPiiColumns: string[];
  hideLowConfidence?: boolean;
  hiddenLowConfidenceCount?: number;
}

export function DataQualityAuditCard({
  records,
  duplicateCount,
  strippedPiiColumns,
  hideLowConfidence = false,
  hiddenLowConfidenceCount = 0,
}: DataQualityAuditCardProps) {
  const audit = useMemo(
    () => computeDataQualityAudit(records, duplicateCount, strippedPiiColumns),
    [records, duplicateCount, strippedPiiColumns]
  );

  return (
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
  );
}
