export type DataSourceMode = 'live' | 'fallback';

export type ActiveTab =
  | 'overview'
  | 'top10'
  | 'daily'
  | 'monthly'
  | 'landuse'
  | 'analytics'
  | 'kpi124';

export interface HotspotRecord {
  hotSpotId: string;
  latitude: number;
  longitude: number;
  brightTi4: number;
  scan: number;
  track: number;
  acqDate: string;
  acqTime: string;
  satellite: string;
  confidence: string;
  version: string;
  brightTi5: number;
  frp: number;
  instrument: string;
  fAlarm: number;
  thaiDateRaw: string;
  dateBE: string; // YYYY-MM-DD in Buddhist Era (e.g. 2568-10-02)
  monthBE: string; // YYYY-MM in Buddhist Era (e.g. 2568-10)
  yearBE: number; // e.g. 2568
  monthNum: number; // 1..12
  thaiTime: string;
  countryTh: string;
  countryEn: string;
  tbIdn: string;
  tbCode: string;
  tambon: string;
  tambonEn: string;
  apIdn: string;
  apCode: string;
  amphoe: string;
  amphoeEn: string;
  pvIdn: string;
  pvCode: string;
  province: string;
  provinceEn: string;
  reNesdb: string;
  reRoyin: string;
  respCode: string;
  respArea: string;
  landUseCode: string;
  landUse: string;
  utmZone: string;
  utmEast: string;
  utmNorth: string;
  nearVillage: string;
  distanceKm: number | null;
  angleDeg: number | null;
  direction: string;
  villageTambon: string;
  villageAmphoe: string;
  villageProvince: string;
  googleMapLink: string;
  // Derived fields
  sskId: number;
  sskShortName: string;
  sskName: string;
  sourceTab?: string;
}

export interface FilterState {
  startDate: string; // YYYY-MM-DD (BE) or ''
  endDate: string; // YYYY-MM-DD (BE) or ''
  yearBE: string; // YYYY (BE) e.g. '2569' or ''
  monthBE: string; // YYYY-MM (BE) or ''
  sskIds: number[]; // multi-select, empty = all
  province: string;
  amphoe: string;
  tambonQuery: string;
  respArea: string;
  landUseCode: string;
  confidence: string;
  hideLowConfidence: boolean;
}

export const INITIAL_FILTER_STATE: FilterState = {
  startDate: '',
  endDate: '',
  yearBE: '',
  monthBE: '',
  sskIds: [],
  province: '',
  amphoe: '',
  tambonQuery: '',
  respArea: '',
  landUseCode: '',
  confidence: '',
  hideLowConfidence: false,
};

export interface TabLoadStatus {
  tabName: string;
  status: 'success' | 'missing' | 'error';
  rowCount: number;
  message?: string;
}

export interface SheetConfig {
  sheetId: string;
  gid?: string;
  tabs: string[];
  autoRefreshHours: number;
}

export interface DatasetResult {
  records: HotspotRecord[];
  rawRowCount: number;
  duplicateCount: number;
  excludedNonAgriCount: number;
  strippedPiiColumns: string[];
  sourceMode: DataSourceMode;
  tabStatuses: TabLoadStatus[];
  lastSyncedAt: string; // ISO string
  errorNote?: string;
}
