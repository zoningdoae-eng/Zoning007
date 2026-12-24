import type {
  DatasetResult,
  HotspotRecord,
  SheetConfig,
  TabLoadStatus,
} from '../types/hotspot';
import { deduplicateHotspots, parseHotspotCsv } from '../utils/hotspotParser';

const STORAGE_CONFIG_KEY = 'doae_hotspot_sheet_config_v3';
const FALLBACK_CSV_PATH = '/data/hotspot_fallback.csv';

export const DEFAULT_AUTO_REFRESH_HOURS = 24;
export const DEFAULT_GOOGLE_SHEET_ID =
  '1-RRFp9bLsazdQXD6QeDPC5b5BdQ2hoUMg8WMmaKFU7M';
export const DEFAULT_GOOGLE_SHEET_GID = '1484762986';

/** Primary default tab: combined "All" sheet (gid=1484762986) */
export const DEFAULT_SHEET_TABS: string[] = ['All'];

/** Exact monthly tab names in the live Google Sheet (note "มกราคม2569" without space) */
export const MONTHLY_SHEET_TABS: string[] = [
  'มกราคม2569',
  'กุมภาพันธ์ 2569',
  'มีนาคม 2569',
  'เมษายน 2569',
  'พฤษภาคม 2569',
  'มิถุนายน 2569',
  'กรกฎาคม 2569',
  'สิงหาคม 2569',
  'กันยายน 2569',
  'ตุลาคม 2569',
  'พฤศจิกายน 2569',
  'ธันวาคม 2569',
  'มกราคม 2570',
];

export function getEnvSheetConfig(): SheetConfig {
  const env =
    (import.meta as unknown as { env?: Record<string, string | undefined> }).env ??
    {};
  const sheetId = (env.VITE_GOOGLE_SHEET_ID || '').trim() || DEFAULT_GOOGLE_SHEET_ID;
  const gid = (env.VITE_GOOGLE_SHEET_GID || '').trim() || DEFAULT_GOOGLE_SHEET_GID;
  const rawTabs = (env.VITE_SHEET_TABS || '').trim();
  const tabs = rawTabs
    ? rawTabs
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
    : [...DEFAULT_SHEET_TABS];

  return {
    sheetId,
    gid,
    tabs,
    autoRefreshHours: DEFAULT_AUTO_REFRESH_HOURS,
  };
}

export function loadSheetConfig(): SheetConfig {
  const defaults = getEnvSheetConfig();
  if (typeof window === 'undefined') return defaults;

  try {
    const raw = window.localStorage.getItem(STORAGE_CONFIG_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<SheetConfig>;
    const savedSheetId =
      typeof parsed.sheetId === 'string' ? parsed.sheetId.trim() : '';
    const savedGid = typeof parsed.gid === 'string' ? parsed.gid.trim() : '';
    return {
      sheetId: savedSheetId || defaults.sheetId,
      gid: savedGid || defaults.gid,
      tabs:
        Array.isArray(parsed.tabs) && parsed.tabs.length > 0
          ? parsed.tabs.map((t) => String(t).trim()).filter(Boolean)
          : defaults.tabs,
      autoRefreshHours:
        typeof parsed.autoRefreshHours === 'number' && parsed.autoRefreshHours >= 1
          ? parsed.autoRefreshHours
          : defaults.autoRefreshHours,
    };
  } catch {
    return defaults;
  }
}

export function saveSheetConfig(config: SheetConfig): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(STORAGE_CONFIG_KEY, JSON.stringify(config));
}

export function resetSheetConfig(): SheetConfig {
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(STORAGE_CONFIG_KEY);
  }
  return getEnvSheetConfig();
}

export function buildGoogleSheetGidCsvUrl(
  sheetId: string,
  gid: string = DEFAULT_GOOGLE_SHEET_GID,
  cacheBust?: number
): string {
  const base = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(sheetId)}/export?format=csv&gid=${encodeURIComponent(gid)}`;
  return cacheBust ? `${base}&t=${cacheBust}` : base;
}

export function buildGoogleSheetGvizGidCsvUrl(
  sheetId: string,
  gid: string = DEFAULT_GOOGLE_SHEET_GID,
  cacheBust?: number
): string {
  const base = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(sheetId)}/gviz/tq?tqx=out:csv&gid=${encodeURIComponent(gid)}`;
  return cacheBust ? `${base}&t=${cacheBust}` : base;
}

export function buildGoogleSheetCsvUrl(
  sheetId: string,
  tabName: string,
  cacheBust?: number
): string {
  const base = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(sheetId)}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(tabName)}`;
  return cacheBust ? `${base}&t=${cacheBust}` : base;
}

async function fetchFallbackCsv(): Promise<DatasetResult> {
  const response = await fetch(FALLBACK_CSV_PATH, { cache: 'no-cache' });
  if (!response.ok) {
    throw new Error(`ไม่สามารถโหลดข้อมูลสำรองได้ (HTTP ${response.status})`);
  }
  const csvText = await response.text();
  const batch = parseHotspotCsv(csvText, 'ข้อมูลสำรอง (ต.ค. 2568)');
  return {
    records: batch.records,
    rawRowCount: batch.rawRowCount,
    duplicateCount: batch.duplicateCount,
    excludedNonAgriCount: batch.excludedNonAgriCount,
    strippedPiiColumns: batch.strippedPiiColumns,
    sourceMode: 'fallback',
    tabStatuses: [
      {
        tabName: 'hotspot_fallback.csv (ต.ค. 2568)',
        status: 'success',
        rowCount: batch.records.length,
        message: 'โหลดจากไฟล์ฐานข้อมูลสำรองในระบบ',
      },
    ],
    lastSyncedAt: new Date().toISOString(),
  };
}

interface FetchTabResult {
  status: TabLoadStatus;
  records: HotspotRecord[];
  rawRowCount: number;
  duplicateCount: number;
  excludedNonAgriCount: number;
  strippedPiiColumns: string[];
}

async function fetchSingleCsvEndpoint(
  url: string,
  label: string,
  cacheMode: RequestCache
): Promise<FetchTabResult> {
  const res = await fetch(url, { mode: 'cors', cache: cacheMode });
  if (res.status === 404) {
    return {
      status: {
        tabName: label,
        status: 'missing',
        rowCount: 0,
        message: 'ไม่พบแท็บหรือชีต (HTTP 404)',
      },
      records: [],
      rawRowCount: 0,
      duplicateCount: 0,
      excludedNonAgriCount: 0,
      strippedPiiColumns: [],
    };
  }
  if (!res.ok) {
    return {
      status: {
        tabName: label,
        status: 'error',
        rowCount: 0,
        message: `เชื่อมต่อไม่สำเร็จ (HTTP ${res.status})`,
      },
      records: [],
      rawRowCount: 0,
      duplicateCount: 0,
      excludedNonAgriCount: 0,
      strippedPiiColumns: [],
    };
  }

  const text = await res.text();
  if (text.trim().startsWith('<!DOCTYPE') || text.trim().startsWith('<html')) {
    return {
      status: {
        tabName: label,
        status: 'error',
        rowCount: 0,
        message: 'ชีตไม่ได้เปิดสิทธิ์อ่านแบบสาธารณะ (Anyone with the link)',
      },
      records: [],
      rawRowCount: 0,
      duplicateCount: 0,
      excludedNonAgriCount: 0,
      strippedPiiColumns: [],
    };
  }

  if (!text.trim()) {
    return {
      status: {
        tabName: label,
        status: 'missing',
        rowCount: 0,
        message: 'ยังไม่มีข้อมูลในแท็บนี้',
      },
      records: [],
      rawRowCount: 0,
      duplicateCount: 0,
      excludedNonAgriCount: 0,
      strippedPiiColumns: [],
    };
  }

  const batch = parseHotspotCsv(text, label);
  if (batch.records.length === 0) {
    return {
      status: {
        tabName: label,
        status: 'missing',
        rowCount: 0,
        message: 'ยังไม่มีข้อมูล HotSpotID ในพื้นที่รับผิดชอบเกษตร (รหัส 5) ในแท็บนี้',
      },
      records: [],
      rawRowCount: batch.rawRowCount,
      duplicateCount: batch.duplicateCount,
      excludedNonAgriCount: batch.excludedNonAgriCount,
      strippedPiiColumns: batch.strippedPiiColumns,
    };
  }

  return {
    status: {
      tabName: label,
      status: 'success',
      rowCount: batch.records.length,
      message:
        batch.duplicateCount > 0
          ? `โหลดสำเร็จ (ตัดซ้ำในแท็บ ${batch.duplicateCount} แถว)`
          : 'โหลดสำเร็จ',
    },
    records: batch.records,
    rawRowCount: batch.rawRowCount,
    duplicateCount: batch.duplicateCount,
    excludedNonAgriCount: batch.excludedNonAgriCount,
    strippedPiiColumns: batch.strippedPiiColumns,
  };
}

export interface FetchHotspotOptions {
  forceRefresh?: boolean;
}

export async function fetchHotspotDataset(
  config: SheetConfig,
  options: FetchHotspotOptions = {}
): Promise<DatasetResult> {
  const sheetId = config.sheetId.trim();
  const gid = (config.gid || DEFAULT_GOOGLE_SHEET_GID).trim();
  const tabs = config.tabs.map((t) => t.trim()).filter(Boolean);
  const cacheBust = options.forceRefresh ? Date.now() : undefined;
  const cacheMode: RequestCache = options.forceRefresh ? 'no-store' : 'no-cache';

  // If no Google Sheet ID is configured, go directly to Fallback CSV
  if (!sheetId) {
    const fallback = await fetchFallbackCsv();
    return {
      ...fallback,
      errorNote: 'ยังไม่ได้ตั้งค่า Google Sheet ID จึงแสดงผลจากฐานข้อมูลสำรอง',
    };
  }

  const useDirectGidAll =
    Boolean(gid) &&
    (tabs.length === 0 ||
      (tabs.length === 1 && tabs[0].toLowerCase() === 'all'));

  const tabStatuses: TabLoadStatus[] = [];
  const allRecords: HotspotRecord[] = [];
  const piiSet = new Set<string>();
  let totalRawRows = 0;
  let totalBatchDupes = 0;
  let totalExcludedNonAgri = 0;

  if (useDirectGidAll) {
    const primaryLabel = `All (gid=${gid})`;
    const exportUrl = buildGoogleSheetGidCsvUrl(sheetId, gid, cacheBust);
    let result: FetchTabResult | null = null;
    try {
      result = await fetchSingleCsvEndpoint(exportUrl, primaryLabel, cacheMode);
    } catch {
      result = null;
    }

    // Fallback transparently to gviz gid endpoint if export?format=csv redirect is blocked by network/CORS
    if (!result || result.records.length === 0) {
      const gvizUrl = buildGoogleSheetGvizGidCsvUrl(sheetId, gid, cacheBust);
      try {
        const gvizResult = await fetchSingleCsvEndpoint(
          gvizUrl,
          primaryLabel,
          cacheMode
        );
        if (gvizResult.records.length > 0 || !result) {
          result = gvizResult;
        }
      } catch (err) {
        if (!result) {
          result = {
            status: {
              tabName: primaryLabel,
              status: 'error',
              rowCount: 0,
              message:
                err instanceof Error
                  ? `CORS/เครือข่ายขัดข้อง: ${err.message}`
                  : 'เชื่อมต่อไม่สำเร็จ',
            },
            records: [],
            rawRowCount: 0,
            duplicateCount: 0,
            excludedNonAgriCount: 0,
            strippedPiiColumns: [],
          };
        }
      }
    }

    if (result) {
      tabStatuses.push(result.status);
      totalRawRows += result.rawRowCount;
      totalBatchDupes += result.duplicateCount;
      totalExcludedNonAgri += result.excludedNonAgriCount;
      result.strippedPiiColumns.forEach((c) => piiSet.add(c));
      allRecords.push(...result.records);
    }
  } else {
    const results = await Promise.all(
      tabs.map(async (tabName) => {
        const url =
          tabName.toLowerCase() === 'all' && gid
            ? buildGoogleSheetGidCsvUrl(sheetId, gid, cacheBust)
            : buildGoogleSheetCsvUrl(sheetId, tabName, cacheBust);
        try {
          return await fetchSingleCsvEndpoint(url, tabName, cacheMode);
        } catch (err) {
          return {
            status: {
              tabName,
              status: 'error' as const,
              rowCount: 0,
              message:
                err instanceof Error
                  ? `CORS/เครือข่ายขัดข้อง: ${err.message}`
                  : 'เชื่อมต่อไม่สำเร็จ',
            },
            records: [],
            rawRowCount: 0,
            duplicateCount: 0,
            excludedNonAgriCount: 0,
            strippedPiiColumns: [],
          };
        }
      })
    );

    for (const r of results) {
      tabStatuses.push(r.status);
      totalRawRows += r.rawRowCount;
      totalBatchDupes += r.duplicateCount;
      totalExcludedNonAgri += r.excludedNonAgriCount;
      r.strippedPiiColumns.forEach((c) => piiSet.add(c));
      allRecords.push(...r.records);
    }
  }

  if (allRecords.length > 0) {
    const deduped = deduplicateHotspots(allRecords);
    const totalDupes = totalBatchDupes + deduped.duplicateCount;
    return {
      records: deduped.records,
      rawRowCount: totalRawRows,
      duplicateCount: totalDupes,
      excludedNonAgriCount: totalExcludedNonAgri,
      strippedPiiColumns: Array.from(piiSet),
      sourceMode: 'live',
      tabStatuses,
      lastSyncedAt: new Date().toISOString(),
    };
  }

  // Fallback to local bundled CSV if live fetch yielded 0 valid records
  const fallback = await fetchFallbackCsv();
  return {
    ...fallback,
    tabStatuses: [...tabStatuses, ...fallback.tabStatuses],
    errorNote:
      'ไม่สามารถดึงข้อมูลจาก Google Sheets ได้ (CORS/404/สิทธิ์การเข้าถึง) ระบบจึงสลับมาใช้ข้อมูลสำรองอัตโนมัติ',
  };
}
