import * as XLSX from 'xlsx';
import { SSK_OFFICES } from '../constants/sskMap';
import type { HotspotRecord } from '../types/hotspot';
import {
  computeDailySskMatrix,
  computeLandUseBreakdown,
} from './analytics';
import { formatThaiDateShort } from './dateThai';
import { sanitizeRowForExport } from './piiFilter';

function escapeCsvValue(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function buildSafeRawExportRows(records: HotspotRecord[]): Record<string, unknown>[] {
  return records.map((r) =>
    sanitizeRowForExport({
      HotSpotID: r.hotSpotId,
      เขต_สสก: r.sskName,
      วัน_พศ: r.dateBE,
      วัน_ภาษาไทย: r.thaiDateRaw,
      เวลาไทย: r.thaiTime,
      ACQ_DATE_UTC: r.acqDate,
      ACQ_TIME_UTC: r.acqTime,
      จังหวัด: r.province,
      อำเภอ: r.amphoe,
      ตำบล: r.tambon,
      รหัสรับผิดชอบ: r.respCode,
      พื้นที่รับผิดชอบ: r.respArea,
      รหัสการใช้ที่ดิน: r.landUseCode,
      การใช้ที่ดิน: r.landUse,
      FRP_MW: r.frp,
      BRIGHT_TI4: r.brightTi4,
      BRIGHT_TI5: r.brightTi5,
      CONFIDENCE: r.confidence,
      F_ALARM: r.fAlarm,
      SATELLITE: r.satellite,
      INSTRUMENT: r.instrument,
      LATITUDE: r.latitude,
      LONGITUDE: r.longitude,
      UTM_Zone: r.utmZone,
      UTM_East: r.utmEast,
      UTM_North: r.utmNorth,
      จุดใกล้หมู่บ้าน: r.nearVillage,
      'ห่างหมู่บ้าน(กม)': r.distanceKm ?? '',
      องศาจากหมู่บ้าน: r.angleDeg ?? '',
      ทิศจากหมู่บ้าน: r.direction,
      ตำบลหมู่บ้าน: r.villageTambon,
      อำเภอหมู่บ้าน: r.villageAmphoe,
      จังหวัดหมู่บ้าน: r.villageProvince,
      Link_Google_Map: r.googleMapLink,
    })
  );
}

function timestampSuffix(): string {
  const now = new Date();
  const y = now.getFullYear() + 543;
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}${m}${d}`;
}

/**
 * Exports filtered hotspot rows to CSV with UTF-8 BOM (\uFEFF) so Microsoft Excel opens Thai cleanly.
 */
export function exportFilteredCsv(records: HotspotRecord[]): void {
  const rows = buildSafeRawExportRows(records);
  if (rows.length === 0) return;

  const headers = Object.keys(rows[0]);
  const lines = [
    headers.map(escapeCsvValue).join(','),
    ...rows.map((row) => headers.map((h) => escapeCsvValue(row[h])).join(',')),
  ];

  const csvContent = `\uFEFF${lines.join('\r\n')}`;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  triggerBlobDownload(blob, `DOAE_Hotspot_Filtered_${timestampSuffix()}.csv`);
}

/**
 * Exports filtered hotspot dataset to a 3-sheet Excel workbook (.xlsx):
 * (1) สรุปรายวัน_สสก
 * (2) สรุปการใช้ที่ดิน
 * (3) ข้อมูลดิบที่กรอง
 */
export function exportFilteredExcel(records: HotspotRecord[]): void {
  if (records.length === 0) return;

  const wb = XLSX.utils.book_new();

  // Sheet 1: สรุปรายวัน_สสก
  const matrix = computeDailySskMatrix(records);
  const dailySheetRows = matrix.rows.map((row) => {
    const obj: Record<string, string | number> = {
      วันที่_พศ: row.dateBE,
      วันที่แสดงผล: formatThaiDateShort(row.dateBE),
    };
    for (const office of SSK_OFFICES) {
      obj[office.name] = row.counts[office.id] ?? 0;
    }
    obj['รวมรายวัน'] = row.total;
    return obj;
  });

  const totalRow: Record<string, string | number> = {
    วันที่_พศ: 'รวมทั้งหมด',
    วันที่แสดงผล: `${matrix.rows.length} วัน`,
  };
  for (const office of SSK_OFFICES) {
    totalRow[office.name] = matrix.columnTotals[office.id] ?? 0;
  }
  totalRow['รวมรายวัน'] = matrix.grandTotal;
  dailySheetRows.push(totalRow);

  const wsDaily = XLSX.utils.json_to_sheet(dailySheetRows);
  XLSX.utils.book_append_sheet(wb, wsDaily, 'สรุปรายวัน_สสก');

  // Sheet 2: สรุปการใช้ที่ดิน
  const landUse = computeLandUseBreakdown(records);
  const landUseRows = landUse.map((item) => ({
    รหัสการใช้ที่ดิน: item.code,
    ประเภทการใช้ที่ดิน: item.label,
    จำนวนจุด: item.count,
    ร้อยละ: Number(item.percentage.toFixed(2)),
  }));
  const wsLandUse = XLSX.utils.json_to_sheet(landUseRows);
  XLSX.utils.book_append_sheet(wb, wsLandUse, 'สรุปการใช้ที่ดิน');

  // Sheet 3: ข้อมูลดิบที่กรอง
  const rawRows = buildSafeRawExportRows(records);
  const wsRaw = XLSX.utils.json_to_sheet(rawRows);
  XLSX.utils.book_append_sheet(wb, wsRaw, 'ข้อมูลดิบที่กรอง');

  XLSX.writeFile(wb, `DOAE_Hotspot_Report_${timestampSuffix()}.xlsx`);
}
