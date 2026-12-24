import type { HotspotRecord } from '../types/hotspot';
import {
  computeLandUseBreakdown,
  computeOverviewKPI,
  computeSskBreakdown,
} from './analytics';
import { formatThaiDateShort, formatThaiSyncTimestamp } from './dateThai';

export type InfographicRatio = '4:5' | '16:9';

export interface InfographicOptions {
  ratio: InfographicRatio;
  records: HotspotRecord[];
  lastSyncedAt: string;
  filterSummary: string;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawDoaeGradient(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const grad = ctx.createLinearGradient(x, y, x + w, y + h);
  grad.addColorStop(0, '#124E2A');
  grad.addColorStop(0.52, '#15532E');
  grad.addColorStop(1, '#226A3B');
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);
}

function drawHeaderContours(
  ctx: CanvasRenderingContext2D,
  width: number,
  headerH: number
) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, width, headerH);
  ctx.clip();

  const strokes = [
    { offsetY: 0, color: 'rgba(255,255,255,0.11)', lw: 2 },
    { offsetY: 28, color: 'rgba(136,197,136,0.13)', lw: 1.8 },
    { offsetY: 56, color: 'rgba(86,193,175,0.13)', lw: 1.8 },
    { offsetY: 84, color: 'rgba(255,255,255,0.08)', lw: 1.5 },
  ];
  for (const s of strokes) {
    ctx.beginPath();
    ctx.strokeStyle = s.color;
    ctx.lineWidth = s.lw;
    ctx.moveTo(width * 0.48, headerH + 20 + s.offsetY);
    ctx.bezierCurveTo(
      width * 0.65,
      headerH * 0.45 + s.offsetY,
      width * 0.82,
      headerH * 0.65 + s.offsetY,
      width + 20,
      10 + s.offsetY
    );
    ctx.stroke();
  }
  ctx.restore();
}

export async function renderInfographicToCanvas(
  canvas: HTMLCanvasElement,
  options: InfographicOptions
): Promise<void> {
  if (typeof document !== 'undefined' && document.fonts) {
    await document.fonts.ready;
  }

  const isPortrait = options.ratio === '4:5';
  const width = isPortrait ? 1080 : 1920;
  const height = isPortrait ? 1350 : 1080;

  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const kpi = computeOverviewKPI(options.records);
  const sskData = computeSskBreakdown(options.records);
  const landUse = computeLandUseBreakdown(options.records).filter((l) => l.count > 0);
  const dateRangeText =
    kpi.minDateBE && kpi.maxDateBE
      ? `${formatThaiDateShort(kpi.minDateBE)} – ${formatThaiDateShort(kpi.maxDateBE)}`
      : 'ไม่ระบุช่วงวันที่';

  // Background Canvas (DOAE Light Canvas #F5F7F6)
  ctx.fillStyle = '#F5F7F6';
  ctx.fillRect(0, 0, width, height);

  // Top DOAE Green Gradient Header Banner
  const headerH = isPortrait ? 196 : 166;
  drawDoaeGradient(ctx, 0, 0, width, headerH);
  drawHeaderContours(ctx, width, headerH);

  // Cyan-Teal -> Lime wave accent strip under header
  const accentGrad = ctx.createLinearGradient(0, 0, width, 0);
  accentGrad.addColorStop(0, '#56C1AF');
  accentGrad.addColorStop(0.5, '#88C588');
  accentGrad.addColorStop(1, '#459E51');
  ctx.fillStyle = accentGrad;
  ctx.fillRect(0, headerH, width, 7);

  // Header Typography (Prompt + IBM Plex Sans Thai)
  const padX = isPortrait ? 56 : 72;
  ctx.fillStyle = '#88C588';
  ctx.font = `600 ${isPortrait ? 20 : 22}px "IBM Plex Sans Thai", sans-serif`;
  ctx.fillText(
    'กรมส่งเสริมการเกษตร | ศูนย์ติดตามและวิเคราะห์จุดความร้อนภาคการเกษตร',
    padX,
    isPortrait ? 56 : 50
  );

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 ${isPortrait ? 38 : 42}px "Prompt", "IBM Plex Sans Thai", sans-serif`;
  ctx.fillText('HOTSPOT REPORT · รายงานสรุป (สสก. 1–6)', padX, isPortrait ? 112 : 104);

  ctx.fillStyle = '#E8F5EC';
  ctx.font = `500 ${isPortrait ? 21 : 22}px "IBM Plex Sans Thai", sans-serif`;
  ctx.fillText(
    `ช่วงข้อมูล: ${dateRangeText}   |   ${options.filterSummary}`,
    padX,
    isPortrait ? 158 : 144
  );

  // KPI Cards Grid
  const kpiY = headerH + (isPortrait ? 36 : 34);
  const kpiItems = [
    {
      label: 'จุดความร้อนทั้งหมด',
      value: `${kpi.totalPoints.toLocaleString('th-TH')} จุด`,
      sub: `พบ ${kpi.uniqueDays} วัน · ${kpi.provinceCount} จังหวัด`,
      accent: '#1C4C2F',
    },
    {
      label: 'เขต สสก. สูงสุด',
      value: kpi.topSsk ? kpi.topSsk.name : '-',
      sub: kpi.topSsk ? `${kpi.topSsk.count.toLocaleString('th-TH')} จุด` : '-',
      accent: '#347638',
    },
    {
      label: 'จังหวัดสูงสุด',
      value: kpi.topProvince ? kpi.topProvince.province : '-',
      sub: kpi.topProvince
        ? `${kpi.topProvince.count.toLocaleString('th-TH')} จุด (${kpi.topProvince.sskShortName})`
        : '-',
      accent: '#B07C3C',
    },
    {
      label: 'ค่าความร้อน FRP เฉลี่ย',
      value: `${kpi.frpMean.toFixed(2)} MW`,
      sub: `สูงสุด ${kpi.frpMax.toFixed(2)} MW`,
      accent: '#EA580C',
    },
  ];

  const kpiCols = isPortrait ? 2 : 4;
  const kpiGap = 20;
  const kpiCardW = (width - padX * 2 - kpiGap * (kpiCols - 1)) / kpiCols;
  const kpiCardH = isPortrait ? 136 : 140;

  kpiItems.forEach((item, i) => {
    const col = i % kpiCols;
    const row = Math.floor(i / kpiCols);
    const x = padX + col * (kpiCardW + kpiGap);
    const y = kpiY + row * (kpiCardH + kpiGap);

    drawRoundedRect(ctx, x, y, kpiCardW, kpiCardH, 16);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#E2E8E4';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Top thin semantic accent bar
    drawRoundedRect(ctx, x, y, kpiCardW, 7, 4);
    ctx.fillStyle = item.accent;
    ctx.fill();

    ctx.fillStyle = '#52606D';
    ctx.font = `600 19px "IBM Plex Sans Thai", sans-serif`;
    ctx.fillText(item.label, x + 22, y + 40);

    ctx.fillStyle = item.accent;
    ctx.font = `700 32px "Prompt", "IBM Plex Sans Thai", sans-serif`;
    ctx.fillText(item.value, x + 22, y + 86);

    ctx.fillStyle = '#334155';
    ctx.font = `500 18px "IBM Plex Sans Thai", sans-serif`;
    ctx.fillText(item.sub, x + 22, y + 118);
  });

  const chartsTopY = isPortrait
    ? kpiY + kpiCardH * 2 + kpiGap + 28
    : kpiY + kpiCardH + 34;

  const footerH = 74;
  const availableH = height - chartsTopY - footerH - 28;

  if (isPortrait) {
    const sskBoxH = Math.round(availableH * 0.51);
    drawSskChartBox(ctx, padX, chartsTopY, width - padX * 2, sskBoxH, sskData);

    const landY = chartsTopY + sskBoxH + 22;
    const landH = availableH - sskBoxH - 22;
    drawLandUseBox(ctx, padX, landY, width - padX * 2, landH, landUse);
  } else {
    const totalW = width - padX * 2;
    const gap = 28;
    const leftW = Math.round((totalW - gap) * 0.58);
    const rightW = totalW - gap - leftW;
    drawSskChartBox(ctx, padX, chartsTopY, leftW, availableH, sskData);
    drawLandUseBox(ctx, padX + leftW + gap, chartsTopY, rightW, availableH, landUse);
  }

  // Footer with DOAE Green Gradient
  drawDoaeGradient(ctx, 0, height - footerH, width, footerH);

  const footerFontSize = isPortrait ? 18 : 20;
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `600 ${footerFontSize}px "IBM Plex Sans Thai", sans-serif`;
  ctx.fillText(
    isPortrait
      ? 'แหล่งข้อมูล: กรมส่งเสริมการเกษตร (สสก. 1–6) · VIIRS'
      : 'แหล่งข้อมูล: กรมส่งเสริมการเกษตร (สสก. 1–6) | ฐานข้อมูล Hotspot VIIRS',
    padX,
    height - 29
  );

  const syncText = `อัปเดตข้อมูล: ${formatThaiSyncTimestamp(options.lastSyncedAt)}`;
  ctx.font = `500 ${footerFontSize}px "IBM Plex Sans Thai", sans-serif`;
  ctx.fillStyle = '#88C588';
  const metrics = ctx.measureText(syncText);
  ctx.fillText(syncText, width - padX - metrics.width, height - 29);
}

function drawSskChartBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  sskData: ReturnType<typeof computeSskBreakdown>
) {
  drawRoundedRect(ctx, x, y, w, h, 18);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#E2E8E4';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#183526';
  ctx.font = '700 24px "Prompt", "IBM Plex Sans Thai", sans-serif';
  ctx.fillText('จำนวนจุดความร้อนแยกตามเขต สสก. 1–6', x + 28, y + 46);

  const maxCount = Math.max(1, ...sskData.map((s) => s.count));
  const rowAreaTop = y + 72;
  const rowAreaH = h - 94;
  const rowStep = rowAreaH / sskData.length;
  const labelW = 198;
  const valueW = 134;
  const barMaxW = Math.max(80, w - labelW - valueW - 64);

  sskData.forEach((item, idx) => {
    const cy = rowAreaTop + idx * rowStep + rowStep * 0.5;
    const barH = Math.min(34, rowStep * 0.56);

    ctx.fillStyle = '#183526';
    ctx.font = '600 20px "IBM Plex Sans Thai", sans-serif';
    ctx.fillText(item.name, x + 28, cy + 7);

    // Track
    drawRoundedRect(ctx, x + 28 + labelW, cy - barH / 2, barMaxW, barH, 8);
    ctx.fillStyle = '#EDF2EF';
    ctx.fill();

    // Fill
    const fillW = Math.max(item.count > 0 ? 10 : 0, (item.count / maxCount) * barMaxW);
    if (fillW > 0) {
      drawRoundedRect(ctx, x + 28 + labelW, cy - barH / 2, fillW, barH, 8);
      ctx.fillStyle = item.color;
      ctx.fill();
    }

    ctx.fillStyle = '#1C4C2F';
    ctx.font = '700 20px "Prompt", "IBM Plex Sans Thai", sans-serif';
    ctx.fillText(
      `${item.count.toLocaleString('th-TH')} (${item.percentage.toFixed(1)}%)`,
      x + 28 + labelW + barMaxW + 14,
      cy + 7
    );
  });
}

function drawLandUseBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  landUse: ReturnType<typeof computeLandUseBreakdown>
) {
  drawRoundedRect(ctx, x, y, w, h, 18);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#E2E8E4';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#183526';
  ctx.font = '700 24px "Prompt", "IBM Plex Sans Thai", sans-serif';
  ctx.fillText('สัดส่วนตามประเภทการใช้ที่ดิน', x + 28, y + 46);

  // Rounded-full Stacked Horizontal Proportional Bar
  const barX = x + 28;
  const barY = y + 72;
  const barW = w - 56;
  const barH = 38;

  drawRoundedRect(ctx, barX, barY, barW, barH, barH / 2);
  ctx.save();
  ctx.clip();
  let curX = barX;
  const total = Math.max(1, landUse.reduce((acc, l) => acc + l.count, 0));
  landUse.forEach((item) => {
    const segW = (item.count / total) * barW;
    ctx.fillStyle = item.color;
    ctx.fillRect(curX, barY, segW + 1, barH);
    curX += segW;
  });
  ctx.restore();

  // Legend list
  const listTop = barY + barH + 34;
  const availableListH = Math.max(120, h - (listTop - y) - 18);
  const itemStep = Math.min(44, availableListH / Math.max(1, landUse.length));
  landUse.slice(0, 6).forEach((item, idx) => {
    const ly = listTop + idx * itemStep;

    ctx.beginPath();
    ctx.arc(barX + 9, ly - 5, 8, 0, Math.PI * 2);
    ctx.fillStyle = item.color;
    ctx.fill();

    ctx.fillStyle = '#183526';
    ctx.font = '600 19px "IBM Plex Sans Thai", sans-serif';
    ctx.fillText(`${item.label} (${item.code})`, barX + 28, ly + 2);

    const valText = `${item.count.toLocaleString('th-TH')} จุด (${item.percentage.toFixed(1)}%)`;
    ctx.fillStyle = '#1C4C2F';
    ctx.font = '700 19px "Prompt", "IBM Plex Sans Thai", sans-serif';
    const m = ctx.measureText(valText);
    ctx.fillText(valText, x + w - 28 - m.width, ly + 2);
  });
}

export function generateSocialCaption(
  records: HotspotRecord[],
  filterSummary: string,
  lastSyncedAt: string
): string {
  const kpi = computeOverviewKPI(records);
  const ssk = computeSskBreakdown(records).sort((a, b) => b.count - a.count);
  const landUse = computeLandUseBreakdown(records).filter((l) => l.count > 0);
  const dateRange =
    kpi.minDateBE && kpi.maxDateBE
      ? `${formatThaiDateShort(kpi.minDateBE)} – ${formatThaiDateShort(kpi.maxDateBE)}`
      : '-';

  const topSskLines = ssk
    .filter((s) => s.count > 0)
    .map((s) => `• ${s.name}: ${s.count.toLocaleString('th-TH')} จุด (${s.percentage.toFixed(1)}%)`)
    .join('\n');

  const landLines = landUse
    .slice(0, 6)
    .map(
      (l) =>
        `• ${l.label} (${l.code}): ${l.count.toLocaleString('th-TH')} จุด (${l.percentage.toFixed(1)}%)`
    )
    .join('\n');

  return [
    `รายงานจุดความร้อน (Hotspot) ภาคการเกษตร | กรมส่งเสริมการเกษตร (สสก. 1–6)`,
    `ช่วงวันที่: ${dateRange} (${filterSummary})`,
    ``,
    `ภาพรวมสถานการณ์`,
    `• จุดความร้อนทั้งหมด: ${kpi.totalPoints.toLocaleString('th-TH')} จุด (พบ ${kpi.provinceCount} จังหวัด / ${kpi.uniqueDays} วัน)`,
    `• เขต สสก. สูงสุด: ${kpi.topSsk ? `${kpi.topSsk.name} (${kpi.topSsk.count} จุด)` : '-'}`,
    `• จังหวัดสูงสุด: ${kpi.topProvince ? `จ.${kpi.topProvince.province} (${kpi.topProvince.count} จุด)` : '-'}`,
    `• ค่าความร้อน FRP เฉลี่ย: ${kpi.frpMean.toFixed(2)} MW (สูงสุด ${kpi.frpMax.toFixed(2)} MW)`,
    `• อยู่ห่างหมู่บ้าน ≤ 1 กม.: ${kpi.nearVillageUnder1KmPct.toFixed(1)}% (${kpi.nearVillageUnder1KmCount} จุด)`,
    ``,
    `สรุปรายเขต สสก. 1–6`,
    topSskLines || '• ไม่มีข้อมูล',
    ``,
    `จำแนกตามการใช้ที่ดิน`,
    landLines || '• ไม่มีข้อมูล',
    ``,
    `อัปเดตข้อมูล: ${formatThaiSyncTimestamp(lastSyncedAt)}`,
    `#กรมส่งเสริมการเกษตร #Hotspotภาคการเกษตร #ลดการเผาในพื้นที่เกษตร`,
  ].join('\n');
}
