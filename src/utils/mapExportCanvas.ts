import type L from 'leaflet';
import {
  LAND_USE_CATALOG,
  SSK_OFFICES,
  getLandUseColor,
  getSskById,
} from '../constants/sskMap';
import type { HotspotRecord } from '../types/hotspot';
import { formatThaiDateShort, formatThaiSyncTimestamp } from './dateThai';

export type MapColorMode = 'landuse' | 'ssk' | 'frp';

export function getMarkerColor(rec: HotspotRecord, mode: MapColorMode): string {
  if (mode === 'ssk') {
    return getSskById(rec.sskId).color;
  }
  if (mode === 'frp') {
    if (rec.frp >= 8) return '#DC2626';
    if (rec.frp >= 4) return '#EA580C';
    return '#347638';
  }
  return getLandUseColor(rec.landUseCode);
}

export function getLegendItems(
  mode: MapColorMode
): { label: string; color: string }[] {
  if (mode === 'ssk') {
    return SSK_OFFICES.map((o) => ({ label: o.name, color: o.color }));
  }
  if (mode === 'frp') {
    return [
      { label: 'FRP สูงมาก (≥ 8 MW)', color: '#DC2626' },
      { label: 'FRP ปานกลาง (4–8 MW)', color: '#EA580C' },
      { label: 'FRP ทั่วไป (< 4 MW)', color: '#347638' },
    ];
  }
  return LAND_USE_CATALOG.map((l) => ({
    label: `${l.label} (${l.code})`,
    color: l.color,
  }));
}

interface ExportMapPngOptions {
  map: L.Map;
  mapContainer: HTMLElement;
  records: HotspotRecord[];
  colorMode: MapColorMode;
  basemapLabel: string;
  dateRangeLabel: string;
  lastSyncedAt: string;
}

/**
 * Exports the current Leaflet map viewport + hotspot markers directly onto an HTML5 Canvas,
 * safely avoiding CORS Canvas Tainted errors by drawing tiles onto an isolated probe canvas
 * and falling back to a clean cartographic graticule background if a tile blocks CORS.
 */
export async function exportMapToPng(options: ExportMapPngOptions): Promise<void> {
  if (typeof document !== 'undefined' && document.fonts) {
    await document.fonts.ready;
  }

  const { map, mapContainer, records, colorMode, basemapLabel, dateRangeLabel, lastSyncedAt } =
    options;

  const mapSize = map.getSize();
  const mapW = Math.max(800, mapSize.x);
  const mapH = Math.max(520, mapSize.y);

  const headerH = 96;
  const footerH = 50;
  const totalW = mapW;
  const totalH = headerH + mapH + footerH;

  const canvas = document.createElement('canvas');
  canvas.width = totalW;
  canvas.height = totalH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // DOAE Green Gradient Header
  const headerGrad = ctx.createLinearGradient(0, 0, totalW, headerH);
  headerGrad.addColorStop(0, '#124E2A');
  headerGrad.addColorStop(0.52, '#15532E');
  headerGrad.addColorStop(1, '#226A3B');
  ctx.fillStyle = headerGrad;
  ctx.fillRect(0, 0, totalW, headerH);

  // Cyan-teal -> lime accent strip
  const accentGrad = ctx.createLinearGradient(0, 0, totalW, 0);
  accentGrad.addColorStop(0, '#56C1AF');
  accentGrad.addColorStop(0.5, '#88C588');
  accentGrad.addColorStop(1, '#459E51');
  ctx.fillStyle = accentGrad;
  ctx.fillRect(0, headerH - 4, totalW, 4);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 21px "Prompt", "IBM Plex Sans Thai", sans-serif';
  ctx.fillText(
    'แผนที่แสดงพิกัดจุดความร้อน (Hotspot) ภาคการเกษตร | กรมส่งเสริมการเกษตร (สสก. 1–6)',
    24,
    40
  );

  ctx.fillStyle = '#E8F5EC';
  ctx.font = '500 14px "IBM Plex Sans Thai", sans-serif';
  ctx.fillText(
    `ช่วงข้อมูล: ${dateRangeLabel}   |   จำนวนจุดที่แสดง: ${records.length.toLocaleString(
      'th-TH'
    )} จุด   |   แผนที่ฐาน: ${basemapLabel}`,
    24,
    70
  );

  // Map Area Background
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, headerH, mapW, mapH);
  ctx.clip();

  ctx.fillStyle = '#EDF2EF';
  ctx.fillRect(0, headerH, mapW, mapH);

  // Attempt to composite visible CORS-enabled tiles
  const containerRect = mapContainer.getBoundingClientRect();
  const tileImgs = Array.from(
    mapContainer.querySelectorAll<HTMLImageElement>('.leaflet-tile-pane img.leaflet-tile')
  );

  let drewAnyTile = false;
  for (const img of tileImgs) {
    if (!img.complete || img.naturalWidth === 0) continue;
    const rect = img.getBoundingClientRect();
    const dx = rect.left - containerRect.left;
    const dy = rect.top - containerRect.top;
    if (rect.width <= 0 || rect.height <= 0) continue;

    try {
      const probe = document.createElement('canvas');
      probe.width = 2;
      probe.height = 2;
      const pctx = probe.getContext('2d');
      if (pctx) {
        pctx.drawImage(img, 0, 0, 2, 2);
        probe.toDataURL('image/png');
      }
      ctx.drawImage(img, dx, headerH + dy, rect.width, rect.height);
      drewAnyTile = true;
    } catch {
      // Skip CORS-blocked tile safely
    }
  }

  // Clean cartographic graticule fallback if tiles were blocked/unavailable
  if (!drewAnyTile) {
    ctx.strokeStyle = '#C8DBC9';
    ctx.lineWidth = 1;
    const bounds = map.getBounds();
    const minLat = Math.floor(bounds.getSouth());
    const maxLat = Math.ceil(bounds.getNorth());
    const minLng = Math.floor(bounds.getWest());
    const maxLng = Math.ceil(bounds.getEast());

    ctx.fillStyle = '#52606D';
    ctx.font = '500 11px "IBM Plex Mono", monospace';
    for (let lat = minLat; lat <= maxLat; lat += 2) {
      const pt = map.latLngToContainerPoint([lat, bounds.getWest()]);
      ctx.beginPath();
      ctx.moveTo(0, headerH + pt.y);
      ctx.lineTo(mapW, headerH + pt.y);
      ctx.stroke();
      ctx.fillText(`${lat}°N`, 8, headerH + pt.y - 4);
    }
    for (let lng = minLng; lng <= maxLng; lng += 2) {
      const pt = map.latLngToContainerPoint([bounds.getNorth(), lng]);
      ctx.beginPath();
      ctx.moveTo(pt.x, headerH);
      ctx.lineTo(pt.x, headerH + mapH);
      ctx.stroke();
      ctx.fillText(`${lng}°E`, pt.x + 4, headerH + 16);
    }
  }

  // Draw Hotspot Markers using map.latLngToContainerPoint
  for (const rec of records) {
    const pt = map.latLngToContainerPoint([rec.latitude, rec.longitude]);
    if (pt.x < -12 || pt.x > mapW + 12 || pt.y < -12 || pt.y > mapH + 12) continue;

    const color = getMarkerColor(rec, colorMode);
    ctx.beginPath();
    ctx.arc(pt.x, headerH + pt.y, 6, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = '#FFFFFF';
    ctx.stroke();
  }

  // North Arrow (Top-Right of Map)
  const naX = mapW - 44;
  const naY = headerH + 46;
  ctx.fillStyle = 'rgba(255,255,255,0.94)';
  ctx.beginPath();
  ctx.arc(naX, naY, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#124E2A';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.fillStyle = '#124E2A';
  ctx.beginPath();
  ctx.moveTo(naX, naY - 14);
  ctx.lineTo(naX + 7, naY + 4);
  ctx.lineTo(naX, naY);
  ctx.lineTo(naX - 7, naY + 4);
  ctx.closePath();
  ctx.fill();

  ctx.font = '700 11px "Prompt", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('N', naX, naY + 17);
  ctx.textAlign = 'left';

  // Legend Overlay (Bottom-Left of Map)
  const legendItems = getLegendItems(colorMode);
  const legW = 240;
  const legH = 36 + legendItems.length * 22 + 10;
  const legX = 16;
  const legY = headerH + mapH - legH - 16;

  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.fillRect(legX, legY, legW, legH);
  ctx.strokeStyle = '#DCE5DF';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(legX, legY, legW, legH);

  ctx.fillStyle = '#124E2A';
  ctx.font = '700 13px "Prompt", "IBM Plex Sans Thai", sans-serif';
  const modeTitle =
    colorMode === 'landuse'
      ? 'สัญลักษณ์: การใช้ที่ดิน'
      : colorMode === 'ssk'
        ? 'สัญลักษณ์: เขต สสก. 1–6'
        : 'สัญลักษณ์: ระดับ FRP (MW)';
  ctx.fillText(modeTitle, legX + 12, legY + 23);

  legendItems.forEach((item, idx) => {
    const iy = legY + 44 + idx * 22;
    ctx.beginPath();
    ctx.arc(legX + 18, iy - 4, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = item.color;
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#183526';
    ctx.font = '500 12px "IBM Plex Sans Thai", sans-serif';
    ctx.fillText(item.label, legX + 32, iy);
  });

  ctx.restore();

  // Footer Bar with DOAE Green Gradient
  const footerGrad = ctx.createLinearGradient(0, headerH + mapH, totalW, totalH);
  footerGrad.addColorStop(0, '#124E2A');
  footerGrad.addColorStop(0.52, '#15532E');
  footerGrad.addColorStop(1, '#226A3B');
  ctx.fillStyle = footerGrad;
  ctx.fillRect(0, headerH + mapH, totalW, footerH);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '500 13px "IBM Plex Sans Thai", sans-serif';
  ctx.fillText(
    `แหล่งข้อมูล: กรมส่งเสริมการเกษตร (สสก. 1–6) | ฐานข้อมูล Hotspot VIIRS`,
    22,
    headerH + mapH + 30
  );

  const syncLabel = `อัปเดตล่าสุด: ${formatThaiSyncTimestamp(lastSyncedAt)}`;
  ctx.fillStyle = '#88C588';
  ctx.font = '500 13px "IBM Plex Sans Thai", sans-serif';
  const sm = ctx.measureText(syncLabel);
  ctx.fillText(syncLabel, totalW - 22 - sm.width, headerH + mapH + 30);

  const now = new Date();
  const y = now.getFullYear() + 543;
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');

  const dataUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = `DOAE_Hotspot_Map_${y}${m}${d}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function buildMapDateRangeLabel(records: HotspotRecord[]): string {
  const dates = Array.from(new Set(records.map((r) => r.dateBE).filter(Boolean))).sort();
  if (dates.length === 0) return 'ไม่ระบุช่วงวันที่';
  if (dates.length === 1) return formatThaiDateShort(dates[0]);
  return `${formatThaiDateShort(dates[0])} – ${formatThaiDateShort(
    dates[dates.length - 1]
  )}`;
}
