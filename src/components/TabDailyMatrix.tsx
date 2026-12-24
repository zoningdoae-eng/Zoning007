import { useMemo, useState } from 'react';
import { ExternalLink, MapPin, X } from 'lucide-react';
import { SSK_OFFICES, getSskById } from '../constants/sskMap';
import type { HotspotRecord } from '../types/hotspot';
import { computeDailySskMatrix } from '../utils/analytics';
import { formatThaiDateShort, formatThaiTime } from '../utils/dateThai';

interface TabDailyMatrixProps {
  records: HotspotRecord[];
  onInspectOnMap: (dateBE: string, sskId: number) => void;
}

function getHeatCellStyle(value: number, maxCell: number): {
  bg: string;
  text: string;
} {
  if (value <= 0) return { bg: 'transparent', text: '#CBD5E1' };
  const ratio = maxCell > 0 ? value / maxCell : 0;
  if (ratio >= 0.75) return { bg: '#EA580C', text: '#FFFFFF' };
  if (ratio >= 0.5) return { bg: '#15532E', text: '#FFFFFF' };
  if (ratio >= 0.25) return { bg: '#459E51', text: '#FFFFFF' };
  return { bg: '#EAF5EE', text: '#124E2A' };
}

export function TabDailyMatrix({ records, onInspectOnMap }: TabDailyMatrixProps) {
  const matrix = useMemo(() => computeDailySskMatrix(records), [records]);
  const [selectedCell, setSelectedCell] = useState<{
    dateBE: string;
    sskId: number | 'all';
  } | null>(null);

  const selectedRecords = useMemo(() => {
    if (!selectedCell) return [];
    return records.filter(
      (r) =>
        r.dateBE === selectedCell.dateBE &&
        (selectedCell.sskId === 'all' || r.sskId === selectedCell.sskId)
    );
  }, [records, selectedCell]);

  if (records.length === 0) {
    return (
      <div className="doae-card p-10 text-center text-sm text-[#52606D]">
        ไม่พบข้อมูลรายวันตามตัวกรองที่เลือก
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="doae-card p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
          <div>
            <h2 className="font-display text-base font-bold text-[#183526]">
              ตารางความเข้มข้นจุดความร้อนรายวัน × เขต สสก. 1–6 (Heat Table)
            </h2>
            <p className="text-xs text-[#52606D] mt-0.5">
              คลิกที่ตัวเลขในเซลล์ใดก็ได้เพื่อดูรายการจุดความร้อนของวันและเขต สสก. นั้น
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#52606D]">
            <span>ความเข้มข้น:</span>
            <span className="px-2 py-0.5 rounded-md bg-[#EAF5EE] text-[#124E2A] font-medium">
              น้อย
            </span>
            <span className="px-2 py-0.5 rounded-md bg-[#459E51] text-white font-medium">
              ปานกลาง
            </span>
            <span className="px-2 py-0.5 rounded-md bg-[#15532E] text-white font-medium">
              สูง
            </span>
            <span className="px-2 py-0.5 rounded-md bg-[#EA580C] text-white font-medium">
              พีคสูงสุด
            </span>
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-[#E2E8E4]">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="bg-[#EEF5F0] text-[#124E2A] border-b border-[#D5E3D9]">
                <th className="text-left px-3.5 py-2.5 font-display font-bold whitespace-nowrap">
                  วันที่ (พ.ศ.)
                </th>
                {SSK_OFFICES.map((office) => (
                  <th
                    key={office.id}
                    className="text-center px-3 py-2.5 font-display font-bold whitespace-nowrap"
                  >
                    <div>{office.shortName}</div>
                    <div className="text-[11px] font-sans font-medium text-[#52606D]">
                      {office.hq}
                    </div>
                  </th>
                ))}
                <th className="text-right px-3.5 py-2.5 font-display font-bold whitespace-nowrap">
                  รวมรายวัน
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF2EF]">
              {matrix.rows.map((row) => (
                <tr
                  key={row.dateBE}
                  className="even:bg-[#FAFCFB] hover:bg-[#F1F7F3] transition-colors"
                >
                  <td className="px-3.5 py-2 font-medium text-[#183526] whitespace-nowrap tabular-nums">
                    <span>{formatThaiDateShort(row.dateBE)}</span>
                    <span className="ml-2 text-[11px] text-[#52606D] font-mono">
                      {row.dateBE}
                    </span>
                  </td>
                  {SSK_OFFICES.map((office) => {
                    const val = row.counts[office.id] ?? 0;
                    const style = getHeatCellStyle(val, matrix.maxCell);
                    return (
                      <td key={office.id} className="p-1 text-center">
                        {val > 0 ? (
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedCell({
                                dateBE: row.dateBE,
                                sskId: office.id,
                              })
                            }
                            aria-label={`ดูรายละเอียด ${formatThaiDateShort(
                              row.dateBE
                            )} ${office.name} จำนวน ${val} จุด`}
                            style={{
                              backgroundColor: style.bg,
                              color: style.text,
                            }}
                            className="w-full py-1.5 rounded-lg font-display font-bold tabular-nums text-sm hover:opacity-90 transition-opacity cursor-pointer"
                          >
                            {val.toLocaleString('th-TH')}
                          </button>
                        ) : (
                          <span className="inline-block w-full py-1.5 text-slate-300 tabular-nums">
                            0
                          </span>
                        )}
                      </td>
                    );
                  })}
                  <td className="px-3.5 py-2 text-right font-display font-bold text-[#1C4C2F] tabular-nums">
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedCell({ dateBE: row.dateBE, sskId: 'all' })
                      }
                      className="hover:underline cursor-pointer"
                    >
                      {row.total.toLocaleString('th-TH')}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-[#EEF5F0] font-display font-bold text-[#124E2A] border-t-2 border-[#C8DBC9]">
                <td className="px-3.5 py-3">รวมทั้งหมด ({matrix.rows.length} วัน)</td>
                {SSK_OFFICES.map((office) => (
                  <td key={office.id} className="px-3 py-3 text-center tabular-nums">
                    {(matrix.columnTotals[office.id] ?? 0).toLocaleString('th-TH')}
                  </td>
                ))}
                <td className="px-3.5 py-3 text-right tabular-nums text-[#EA580C]">
                  {matrix.grandTotal.toLocaleString('th-TH')}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Cell Drilldown Drawer */}
      {selectedCell && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="รายละเอียดจุดความร้อนตามวันและเขต สสก."
          className="fixed inset-0 z-[1200] flex justify-end bg-[#124E2A]/35 backdrop-blur-[1px]"
          onClick={() => setSelectedCell(null)}
        >
          <div
            className="w-full max-w-xl bg-white h-full shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="text-white px-5 py-4 flex items-center justify-between gap-3"
              style={{
                background: 'linear-gradient(135deg, #124E2A 0%, #15532E 52%, #226A3B 100%)',
              }}
            >
              <div>
                <h3 className="font-display text-base font-bold">
                  {formatThaiDateShort(selectedCell.dateBE)} ·{' '}
                  {selectedCell.sskId === 'all'
                    ? 'ทุกเขต สสก.'
                    : getSskById(selectedCell.sskId).name}
                </h3>
                <p className="text-xs text-[#E8F5EC] mt-0.5 tabular-nums">
                  พบทั้งหมด {selectedRecords.length.toLocaleString('th-TH')} จุด
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCell(null)}
                aria-label="ปิดหน้าต่างรายละเอียด"
                className="p-1.5 rounded-xl hover:bg-white/15 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {selectedCell.sskId !== 'all' && (
              <div className="px-5 py-3 bg-[#F5F7F6] border-b border-[#E2E8E4] flex items-center justify-between gap-2">
                <span className="text-xs text-[#52606D]">
                  ต้องการดูตำแหน่งทั้งหมดบนแผนที่ GIS?
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const { dateBE, sskId } = selectedCell;
                    setSelectedCell(null);
                    if (typeof sskId === 'number') {
                      onInspectOnMap(dateBE, sskId);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#347638] text-white text-xs font-semibold hover:bg-[#2a622e] cursor-pointer"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  <span>กรองไปดูบนแผนที่</span>
                </button>
              </div>
            )}

            <div className="flex-1 overflow-y-auto divide-y divide-[#EDF2EF] px-5">
              {selectedRecords.map((rec) => (
                <div key={rec.hotSpotId} className="py-3.5 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-semibold text-[#183526]">
                        ต.{rec.tambon} อ.{rec.amphoe} จ.{rec.province}
                      </div>
                      <div className="text-xs text-[#52606D] font-mono">
                        {rec.hotSpotId} · เวลา {formatThaiTime(rec.thaiTime)} (UTC:{' '}
                        {rec.acqDate})
                      </div>
                    </div>
                    <a
                      href={rec.googleMapLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#347638] hover:underline shrink-0"
                    >
                      <span>Google Maps</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-[#334155] tabular-nums">
                    <span>
                      การใช้ที่ดิน: <strong>{rec.landUse}</strong> ({rec.landUseCode})
                    </span>
                    <span>
                      FRP: <strong className="text-[#EA580C]">{rec.frp.toFixed(2)} MW</strong>
                    </span>
                    <span>
                      ใกล้หมู่บ้าน: {rec.nearVillage || '-'}{' '}
                      {rec.distanceKm !== null
                        ? `(${rec.distanceKm} กม. ทิศ ${rec.direction})`
                        : ''}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
