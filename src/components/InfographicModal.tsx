import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, Download, X } from 'lucide-react';
import type { HotspotRecord } from '../types/hotspot';
import {
  generateSocialCaption,
  renderInfographicToCanvas,
  type InfographicRatio,
} from '../utils/infographicCanvas';

interface InfographicModalProps {
  isOpen: boolean;
  records: HotspotRecord[];
  lastSyncedAt: string;
  filterSummary: string;
  onClose: () => void;
}

export function InfographicModal({
  isOpen,
  records,
  lastSyncedAt,
  filterSummary,
  onClose,
}: InfographicModalProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [ratio, setRatio] = useState<InfographicRatio>('4:5');
  const [copied, setCopied] = useState(false);

  const caption = useMemo(
    () => generateSocialCaption(records, filterSummary, lastSyncedAt),
    [records, filterSummary, lastSyncedAt]
  );

  useEffect(() => {
    if (!isOpen || !canvasRef.current) return;
    renderInfographicToCanvas(canvasRef.current, {
      ratio,
      records,
      lastSyncedAt,
      filterSummary,
    });
  }, [isOpen, ratio, records, lastSyncedAt, filterSummary]);

  if (!isOpen) return null;

  const handleDownloadPng = () => {
    if (!canvasRef.current) return;
    const now = new Date();
    const y = now.getFullYear() + 543;
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    const link = document.createElement('a');
    link.href = canvasRef.current.toDataURL('image/png');
    link.download = `DOAE_Hotspot_Infographic_${ratio.replace(':', 'x')}_${y}${m}${d}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleCopyCaption = async () => {
    try {
      await navigator.clipboard.writeText(caption);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = caption;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="สร้างและดาวน์โหลด Infographic"
      className="fixed inset-0 z-[1200] flex items-center justify-center bg-[#124E2A]/45 backdrop-blur-[1px] p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl border border-[#E2E8E4] max-w-5xl w-full max-h-[92vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="text-white px-5 py-4 flex items-center justify-between gap-3"
          style={{
            background: 'linear-gradient(135deg, #124E2A 0%, #15532E 52%, #226A3B 100%)',
          }}
        >
          <div>
            <h2 className="font-display text-base font-bold">
              สร้างและดาวน์โหลด Infographic รายงานสรุป (PNG)
            </h2>
            <p className="text-xs text-[#E8F5EC] mt-0.5">
              สร้างภาพความละเอียดสูงด้วยฟอนต์ Prompt + IBM Plex Sans Thai ตามตัวกรองปัจจุบัน
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง Infographic"
            className="p-1.5 rounded-xl hover:bg-white/15 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Ratio Controls + Canvas Preview */}
          <div className="lg:col-span-7 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1 p-1 bg-[#F1F5F2] rounded-xl border border-[#E2E8E4]">
                <button
                  type="button"
                  onClick={() => setRatio('4:5')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    ratio === '4:5'
                      ? 'bg-[#124E2A] text-white shadow-xs'
                      : 'text-[#334155] hover:bg-[#E2EDE6]'
                  }`}
                >
                  4:5 (1080×1350) LINE / Facebook
                </button>
                <button
                  type="button"
                  onClick={() => setRatio('16:9')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    ratio === '16:9'
                      ? 'bg-[#124E2A] text-white shadow-xs'
                      : 'text-[#334155] hover:bg-[#E2EDE6]'
                  }`}
                >
                  16:9 (1920×1080) สไลด์นำเสนอ
                </button>
              </div>

              <button
                type="button"
                onClick={handleDownloadPng}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#459E51] hover:bg-[#347638] text-white text-xs font-semibold shadow-xs cursor-pointer whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                <span>ดาวน์โหลด Infographic (PNG)</span>
              </button>
            </div>

            <div className="bg-[#F5F7F6] rounded-2xl border border-[#E2E8E4] p-3 flex items-center justify-center">
              <canvas
                ref={canvasRef}
                data-testid="infographic-canvas"
                className="max-w-full max-h-[520px] h-auto w-auto rounded-xl shadow-md bg-white"
              />
            </div>
          </div>

          {/* Right: Social Caption */}
          <div className="lg:col-span-5 flex flex-col space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-bold text-[#183526]">
                ข้อความสรุปสำหรับโพสต์ (LINE / Facebook)
              </h3>
              <button
                type="button"
                onClick={handleCopyCaption}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#124E2A] hover:bg-[#15532E] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>คัดลอกแล้ว</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>คัดลอก Caption</span>
                  </>
                )}
              </button>
            </div>

            <textarea
              readOnly
              aria-label="ข้อความสรุปสำหรับโพสต์"
              value={caption}
              rows={18}
              className="w-full flex-1 rounded-xl border border-[#DCE5DF] bg-[#F8FAF9] p-3 text-xs text-[#183526] leading-relaxed font-sans focus:outline-none"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
