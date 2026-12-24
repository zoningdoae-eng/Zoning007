import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { HelpCircle, X } from 'lucide-react';

interface HelpPopoverButtonProps {
  title: string;
  heading: string;
  widthPx?: number;
  testId?: string;
  popoverTestId?: string;
  children: React.ReactNode;
}

const MOBILE_BREAKPOINT_PX = 640;

/**
 * Compact DOAE-themed "?" HelpCircle trigger that renders:
 * - Desktop (>= 640px): viewport-safe floating Popover via document.body Portal (above Leaflet & charts)
 * - Mobile (< 640px): centered Modal dialog with dark translucent backdrop
 * Stops mouse, click, double-click, and wheel propagation so Leaflet map never pans/zooms accidentally.
 */
export function HelpPopoverButton({
  title,
  heading,
  widthPx = 310,
  testId,
  popoverTestId,
  children,
}: HelpPopoverButtonProps) {
  const [open, setOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  const stopEvent = (e: React.SyntheticEvent) => {
    e.stopPropagation();
  };

  const updatePosition = useCallback(() => {
    if (typeof window === 'undefined') return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const mobile = vw < MOBILE_BREAKPOINT_PX;
    setIsMobile(mobile);
    if (mobile) {
      setCoords(null);
      return;
    }

    const btn = triggerRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const popEl = popoverRef.current;
    const popW = Math.min(widthPx, vw - 24);
    const popH = popEl ? popEl.offsetHeight : 320;
    const margin = 10;

    // Prefer opening above when near bottom of viewport (e.g. map bottom-left Legend), else below
    let top = rect.bottom + margin;
    if (top + popH > vh - 12 && rect.top - popH - margin >= 12) {
      top = rect.top - popH - margin;
    } else if (top + popH > vh - 12) {
      top = Math.max(12, vh - popH - 12);
    }

    // Prefer aligning left edge with trigger, shifting left if overflowing right edge
    let left = rect.left;
    if (left + popW > vw - 12) {
      left = rect.right - popW;
    }
    if (left < 12) {
      left = 12;
    }

    setCoords({ top, left });
  }, [widthPx]);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
    const raf = window.requestAnimationFrame(updatePosition);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };

    const handleOutsideMouseDown = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (triggerRef.current?.contains(target)) return;
      if (popoverRef.current?.contains(target)) return;
      setOpen(false);
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleOutsideMouseDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleOutsideMouseDown);
    };
  }, [open]);

  const handleToggle = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.preventDefault();
    setOpen((prev) => !prev);
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        data-testid={testId}
        title={title}
        aria-label={title}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={handleToggle}
        onMouseDown={stopEvent}
        onDoubleClick={stopEvent}
        onWheel={stopEvent}
        className={`inline-flex items-center justify-center rounded-full p-0.5 transition-colors cursor-pointer shrink-0 focus:outline-none focus:ring-2 focus:ring-[#459E51]/40 ${
          open
            ? 'bg-[#EAF5EE] text-[#124E2A]'
            : 'text-[#124E2A]/85 hover:text-[#124E2A] hover:bg-[#EAF5EE]'
        }`}
      >
        <HelpCircle className="w-4 h-4" aria-hidden="true" />
      </button>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          isMobile ? (
            <div
              role="presentation"
              onClick={(e) => {
                e.stopPropagation();
                if (e.target === e.currentTarget) setOpen(false);
              }}
              onMouseDown={stopEvent}
              onDoubleClick={stopEvent}
              onWheel={stopEvent}
              className="fixed inset-0 z-[1350] flex items-center justify-center bg-[#124E2A]/45 backdrop-blur-[1px] p-4"
            >
              <div
                ref={popoverRef}
                role="dialog"
                aria-modal="true"
                aria-label={heading}
                data-testid={popoverTestId}
                onClick={stopEvent}
                onMouseDown={stopEvent}
                onDoubleClick={stopEvent}
                onWheel={stopEvent}
                className="w-full max-w-[360px] max-h-[85vh] overflow-y-auto rounded-2xl bg-white border border-[#DCE5DF] shadow-xl p-4 text-left"
              >
                <div className="flex items-start justify-between gap-2 pb-2.5 mb-2.5 border-b border-[#E8EFEA]">
                  <h3 className="font-display text-sm font-bold text-[#124E2A] leading-snug">
                    {heading}
                  </h3>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setOpen(false);
                    }}
                    aria-label={`ปิด ${heading}`}
                    className="p-1 rounded-lg text-[#52606D] hover:text-[#183526] hover:bg-[#F1F5F2] cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                {children}
              </div>
            </div>
          ) : (
            <div
              ref={popoverRef}
              role="dialog"
              aria-label={heading}
              data-testid={popoverTestId}
              style={{
                position: 'fixed',
                top: coords ? `${coords.top}px` : '-9999px',
                left: coords ? `${coords.left}px` : '-9999px',
                width: `${widthPx}px`,
              }}
              onClick={stopEvent}
              onMouseDown={stopEvent}
              onDoubleClick={stopEvent}
              onWheel={stopEvent}
              className="z-[1350] max-h-[82vh] overflow-y-auto rounded-2xl bg-white border border-[#DCE5DF] shadow-lg p-3.5 text-left"
            >
              <div className="flex items-start justify-between gap-2 pb-2 mb-2 border-b border-[#E8EFEA]">
                <h3 className="font-display text-xs sm:text-[13px] font-bold text-[#124E2A] leading-snug">
                  {heading}
                </h3>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpen(false);
                  }}
                  aria-label={`ปิด ${heading}`}
                  className="p-0.5 rounded-lg text-[#52606D] hover:text-[#183526] hover:bg-[#F1F5F2] cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              {children}
            </div>
          ),
          document.body
        )}
    </>
  );
}

export function FrpHelpButton({
  testId = 'frp-help-btn',
  popoverTestId = 'frp-help-popover',
}: {
  testId?: string;
  popoverTestId?: string;
}) {
  return (
    <HelpPopoverButton
      title="คำอธิบายค่าความร้อน FRP (MW)"
      heading="ค่า FRP (MW) คืออะไร?"
      widthPx={312}
      testId={testId}
      popoverTestId={popoverTestId}
    >
      <div className="space-y-2.5 text-xs text-[#334155] leading-relaxed">
        <p>
          <strong className="text-[#183526]">FRP (Fire Radiative Power)</strong> คือ
          อัตราการแผ่พลังงานความร้อนของไฟ ณ เวลาที่ดาวเทียมบินผ่าน (หน่วย: เมกะวัตต์ /
          MW) ใช้ประเมินความรุนแรงของไฟและจัดลำดับความเร่งด่วนในการเข้าตรวจสอบพื้นที่
          (ไม่ใช่อุณหภูมิ °C)
        </p>

        <ul className="space-y-2">
          <li className="flex items-start gap-2">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0 mt-1 border border-white shadow-xs"
              style={{ backgroundColor: '#DC2626' }}
              aria-hidden="true"
            />
            <span>
              <strong className="text-[#B91C1C]">สูงมาก (≥ 8 MW):</strong>{' '}
              ไฟลุกไหม้รุนแรง เชื้อเพลิงหนาแน่นหรือเผาเป็นวงกว้าง ปล่อยควัน/PM2.5 สูง
              (ควรตรวจสอบเร่งด่วน)
            </span>
          </li>
          <li className="flex items-start gap-2">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0 mt-1 border border-white shadow-xs"
              style={{ backgroundColor: '#EA580C' }}
              aria-hidden="true"
            />
            <span>
              <strong className="text-[#C2410C]">ปานกลาง (4–8 MW):</strong>{' '}
              ไฟกำลังลุกไหม้เต็มที่ เช่น เผาตอซังหรือเศษวัสดุเกษตรในแปลง
              (เฝ้าระวังการลุกลาม)
            </span>
          </li>
          <li className="flex items-start gap-2">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0 mt-1 border border-white shadow-xs"
              style={{ backgroundColor: '#347638' }}
              aria-hidden="true"
            />
            <span>
              <strong className="text-[#1C4C2F]">ทั่วไป (&lt; 4 MW):</strong>{' '}
              ไฟขนาดเล็ก เชื้อเพลิงเบาบาง หรือไฟเพิ่งเริ่มจุด/กำลังมอดดับ
            </span>
          </li>
        </ul>

        <div className="rounded-xl bg-[#F4F9F6] border border-[#DCE8E0] px-2.5 py-2 text-[11px] text-[#3B5244] leading-relaxed">
          <strong className="text-[#124E2A]">หมายเหตุ:</strong>{' '}
          สีหมุดบอกความแรงของไฟแต่ละจุด ณ เวลาที่ดาวเทียมผ่าน (1 พิกเซล VIIRS ≈
          375×375 ม.) ส่วนเฉดสีพื้นจังหวัด/อำเภอบอกจำนวนจุดความร้อนสะสมในพื้นที่
        </div>
      </div>
    </HelpPopoverButton>
  );
}

export function DataQualityAuditHelpButton({
  testId = 'audit-help-btn',
  popoverTestId = 'audit-help-popover',
}: {
  testId?: string;
  popoverTestId?: string;
}) {
  return (
    <HelpPopoverButton
      title="คำอธิบายรายการตรวจสอบคุณภาพข้อมูล"
      heading="คำอธิบาย Data Quality Audit"
      widthPx={352}
      testId={testId}
      popoverTestId={popoverTestId}
    >
      <ul className="space-y-2 text-xs text-[#334155] leading-relaxed">
        <li>
          <strong className="text-[#124E2A]">• HotSpotID ซ้ำที่ถูกตัดออก:</strong>{' '}
          จำนวนรายการที่มีรหัสจุดความร้อนซ้ำกันและระบบตัดออกอัตโนมัติ เพื่อไม่ให้นับซ้ำ
        </li>
        <li>
          <strong className="text-[#9A6727]">• ระดับความเชื่อมั่นต่ำ (low):</strong>{' '}
          จุดที่ดาวเทียม VIIRS ประเมินความเชื่อมั่นต่ำ อาจเป็นไฟขนาดเล็กมาก มีเมฆ/ควันบัง
          หรือสัญญาณลวง (เช่น แสงสะท้อนหลังคาโรงงาน/โซลาร์ฟาร์ม)
        </li>
        <li>
          <strong className="text-[#C2410C]">• จุดแจ้งเตือน F_ALARM = 1:</strong>{' '}
          จุดความร้อนที่ติดธงแจ้งเตือนพิเศษจากฐานข้อมูล ควรให้ความสำคัญในการตรวจสอบเร่งด่วน
        </li>
        <li>
          <strong className="text-[#183526]">
            • แถวที่ &quot;จุดใกล้หมู่บ้าน&quot; ว่าง:
          </strong>{' '}
          รายการที่ฐานข้อมูลต้นทางยังไม่ระบุหมู่บ้านใกล้เคียง
          (ไม่ถูกนำมาคำนวณในกราฟระยะห่างและทิศทางจากหมู่บ้าน)
        </li>
        <li>
          <strong className="text-[#1C4C2F]">• พิกัด UTM Zone 47 / 48:</strong>{' '}
          การแบ่งโซนพิกัดของไทย (Zone 47N ครอบคลุมภาคเหนือ กลาง ตะวันตก ใต้
          และอีสานฝั่งตะวันตก / Zone 48N ครอบคลุมอีสานส่วนใหญ่และภาคตะวันออก)
          ใช้ยืนยันความถูกต้องของพิกัด
        </li>
        <li>
          <strong className="text-[#124E2A]">• ระบบคัดกรอง PII อัตโนมัติ:</strong>{' '}
          ระบบซ่อนข้อมูลส่วนบุคคล (PDPA) เช่น เลขบัตรประชาชนและเบอร์โทรศัพท์
          ทั้งบนหน้าเว็บและไฟล์ส่งออก
        </li>
      </ul>
    </HelpPopoverButton>
  );
}
