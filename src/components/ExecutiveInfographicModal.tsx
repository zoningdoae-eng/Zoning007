import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Image as ImageIcon,
  Monitor,
  Smartphone,
  X,
} from 'lucide-react';
import {
  buildExecutiveFilename,
  buildExecutiveInfographicCaption,
  renderExecutiveInfographicToCanvas,
  type ExecutiveInfographicPayload,
  type InfographicAspectRatio,
} from '../utils/executiveExport';

interface ExecutiveInfographicModalProps {
  isOpen: boolean;
  payload: ExecutiveInfographicPayload | null;
  onClose: () => void;
}

export function ExecutiveInfographicModal({
  isOpen,
  payload,
  onClose,
}: ExecutiveInfographicModalProps) {
  const [ratio, setRatio] = useState<InfographicAspectRatio>('4:5');
  const [isRendering, setIsRendering] = useState(false);
  const [copied, setCopied] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const caption = useMemo(
    () => (payload ? buildExecutiveInfographicCaption(payload) : ''),
    [payload]
  );

  const filename = useMemo(() => {
    if (!payload) return 'Hotspot_Infographic.png';
    if (payload.kind === 'province') {
      return buildExecutiveFilename(
        payload.bundle.province,
        payload.bundle.period?.startBE || '',
        payload.bundle.period?.endBE || '',
        'png'
      );
    }
    const subject =
      payload.bundle.target === 'top10'
        ? 'Top10'
        : `เปรียบเทียบ${payload.bundle.rows.length}จังหวัด`;
    return buildExecutiveFilename(
      subject,
      payload.bundle.period?.startBE || '',
      payload.bundle.period?.endBE || '',
      'png'
    );
  }, [payload]);

  useEffect(() => {
    if (!isOpen || !payload || !canvasRef.current) return;
    let cancelled = false;
    setIsRendering(true);

    renderExecutiveInfographicToCanvas(canvasRef.current, payload, ratio)
      .catch(() => {
        // Canvas rendering error handled gracefully
      })
      .finally(() => {
        if (!cancelled) setIsRendering(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, payload, ratio]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !payload) return null;

  const handleDownloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = filename;
    link.href = canvas.toDataURL('image/png');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleCopyCaption = async () => {
    try {
      await navigator.clipboard.writeText(caption);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  };

  const modalTitle =
    payload.kind === 'province'
      ? `Infographic รายจังหวัด: จ.${payload.bundle.province}`
      : `Infographic รายงานเปรียบเทียบ: ${payload.bundle.title}`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="exec-infographic-title"
      data-testid="exec-infographic-modal"
      className="executive-screen-only fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-[#DCE6E0] w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Top DOAE Dark Green Bar */}
        <div
          className="px-4 sm:px-5 py-3.5 text-white flex items-center justify-between gap-3 shrink-0"
          style={{
            background: 'linear-gradient(135deg, #124E2A 0%, #1C5E36 100%)',
          }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <ImageIcon className="w-4 h-4 text-[#F4D55E]" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2
                id="exec-infographic-title"
                className="font-display text-sm sm:text-base font-bold truncate"
              >
                {modalTitle}
              </h2>
              <p className="text-[11px] text-[#E8F5EC]/85 truncate">
                ความละเอียดสูง 2x PNG · ธีมกรมส่งเสริมการเกษตร พร้อมส่ง LINE ผู้บริหารหรือสไลด์ PowerPoint
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่างพรีวิว Infographic"
            className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Controls Bar: Ratio Switcher + Download */}
        <div className="px-4 sm:px-5 py-3 bg-[#F8FAF9] border-b border-[#E2E8E4] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div
            role="group"
            aria-label="เลือกสัดส่วนภาพ Infographic"
            className="inline-flex items-center p-1 rounded-xl bg-white border border-[#DCE6E0]"
          >
            <button
              type="button"
              data-testid="exec-infographic-ratio-45"
              aria-pressed={ratio === '4:5'}
              onClick={() => setRatio('4:5')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                ratio === '4:5'
                  ? 'bg-[#124E2A] text-white shadow-xs'
                  : 'text-[#334155] hover:text-[#124E2A]'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
              <span>แนวตั้ง 4:5 (1080×1350 · LINE)</span>
            </button>
            <button
              type="button"
              data-testid="exec-infographic-ratio-169"
              aria-pressed={ratio === '16:9'}
              onClick={() => setRatio('16:9')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                ratio === '16:9'
                  ? 'bg-[#124E2A] text-white shadow-xs'
                  : 'text-[#334155] hover:text-[#124E2A]'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" aria-hidden="true" />
              <span>แนวนอน 16:9 (1600×900 · Slide)</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden md:inline text-[11px] font-mono text-[#52606D] bg-white px-2.5 py-1 rounded-lg border border-[#E2E8E4]">
              {filename}
            </span>
            <button
              type="button"
              data-testid="exec-infographic-download-png"
              onClick={handleDownloadPng}
              disabled={isRendering}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[#459E51] hover:bg-[#347638] text-white shadow-xs transition-colors disabled:opacity-60 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>ดาวน์โหลด PNG (ความละเอียดสูง)</span>
            </button>
          </div>
        </div>

        {/* Body: Live Canvas Preview + Executive Caption */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start bg-[#EEF3F0]">
          {/* Left: High-Res Canvas Preview */}
          <div className="lg:col-span-8 flex flex-col items-center justify-center">
            <div className="relative bg-white p-2 sm:p-3 rounded-2xl shadow-md border border-[#DCE6E0] w-full flex items-center justify-center">
              <canvas
                ref={canvasRef}
                data-testid="exec-infographic-canvas"
                data-aspect-ratio={ratio}
                data-payload-kind={payload.kind}
                className={`block rounded-xl shadow-xs h-auto ${
                  ratio === '4:5'
                    ? 'max-h-[58vh] w-auto max-w-full'
                    : 'w-full max-h-[58vh] object-contain'
                }`}
              />
              {isRendering && (
                <div className="absolute inset-0 bg-white/75 rounded-2xl flex items-center justify-center text-xs font-semibold text-[#124E2A]">
                  กำลังเรนเดอร์ภาพความละเอียดสูง...
                </div>
              )}
            </div>
          </div>

          {/* Right: Shareable Caption Card */}
          <div className="lg:col-span-4 bg-white rounded-2xl border border-[#DCE6E0] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-xs sm:text-sm font-bold text-[#183526]">
                ข้อความสรุปประกอบรายงาน (Caption)
              </h3>
              <button
                type="button"
                onClick={handleCopyCaption}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[#EAF5EE] hover:bg-[#D8EDE0] text-[#124E2A] cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3 h-3" aria-hidden="true" />
                    <span>คัดลอกแล้ว</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" aria-hidden="true" />
                    <span>คัดลอกข้อความ</span>
                  </>
                )}
              </button>
            </div>
            <pre className="whitespace-pre-wrap font-sans text-xs text-[#334155] bg-[#F8FAF9] border border-[#E2E8E4] rounded-xl p-3 leading-relaxed select-all">
              {caption}
            </pre>
            <div className="text-[11px] text-[#52606D] leading-snug">
              ไฟล์ภาพ PNG บันทึกที่ความละเอียด 2x ({ratio === '4:5' ? '2160×2700' : '3200×1800'} px) ตัวอักษรภาษาไทยคมชัด ไม่มีปัญหา Cross-Origin
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
