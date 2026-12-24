import type { Feature, FeatureCollection, Geometry, MultiPolygon, Polygon, Position } from 'geojson';
import {
  SSK_OFFICES,
  getSskById,
  getSskByProvince,
  normalizeProvinceName,
} from '../constants/sskMap';
import type { HotspotRecord } from '../types/hotspot';

export type BoundaryLevel = 'none' | 'ssk' | 'province' | 'district';

export const BOUNDARY_PATHS = {
  provinces: '/data/th-provinces.geojson',
  districts: '/data/th-districts.geojson',
  ssk: '/data/th-ssk.geojson',
} as const;

export const THAILAND_BOUNDS: [[number, number], [number, number]] = [
  [5.0, 96.5],
  [21.0, 106.5],
];

export const UTM_CRS_WARNING_MESSAGE =
  'ไฟล์ขอบเขตพื้นที่ยังเป็นพิกัด UTM (เมตร) กรุณาแปลงเป็น WGS 84 (EPSG:4326) ก่อนนำไปวางใน public/data/';

export interface RawBoundaryProperties {
  // Province / Admin_province fields
  PROV_CODE?: string | number | null;
  PROV_NAMT?: string | null;
  PROV_NAME?: string | null;
  PROV_NAM_E?: string | null;
  Prov?: string | null;
  Province?: string | null;
  P_CODE?: string | null;
  REGION?: string | null;
  // Amphoe / Admin_amphoe fields
  AMPHOE_IDN?: string | number | null;
  AMP_NAMT?: string | null;
  AMP_NAME?: string | null;
  // Area fields
  AREA_RAI?: string | number | null;
  AREA_KM?: string | number | null;
  // SSK / Legacy DOAE fields
  ssk?: string | number | null;
  SSK?: string | number | null;
  SSK_ID?: string | number | null;
  SSK_NAME?: string | null;
  Doae?: string | null;
  DOAE?: string | null;
  DOAE_IDN?: string | null;
  [key: string]: unknown;
}

export interface BoundaryFeatureProps extends RawBoundaryProperties {
  __level: Exclude<BoundaryLevel, 'none'>;
  __sskId: number;
  __provCode: string;
  __amphoeIdn: string;
  __provName: string;
  __ampName: string;
  __displayName: string;
  __areaRai: number | null;
  __areaKm: number | null;
}

export type BoundaryFeature = Feature<Geometry, BoundaryFeatureProps>;
export type BoundaryFeatureCollection = FeatureCollection<Geometry, BoundaryFeatureProps>;

export interface CrsCheckResult {
  isValidWgs84: boolean;
  sampleCoord: [number, number] | null;
  warningMessage?: string;
}

export interface BoundaryLayerResult {
  status: 'idle' | 'ready' | 'missing' | 'invalid_crs' | 'error';
  collection: BoundaryFeatureCollection | null;
  derivedFromProvinces?: boolean;
  warningMessage?: string;
  errorMessage?: string;
  path: string;
}

export interface BoundaryBundle {
  ssk: BoundaryLayerResult;
  province: BoundaryLayerResult;
  district: BoundaryLayerResult;
}

export interface BoundaryMetric {
  count: number;
  totalFrp: number;
  avgFrp: number;
  maxFrp: number;
}

export interface BoundaryMetricsIndex {
  bySsk: Map<number, BoundaryMetric>;
  byProvCode: Map<string, BoundaryMetric>;
  byProvName: Map<string, BoundaryMetric>;
  byAmphoeIdn: Map<string, BoundaryMetric>;
  byProvAndAmphoe: Map<string, BoundaryMetric>;
}

/**
 * Strips whitespace and Thai administrative prefixes ("จ.", "จังหวัด", "อ.", "อำเภอ", "เขต").
 */
export function normalizeThaiName(raw: unknown): string {
  const s = String(raw ?? '').trim();
  if (!s) return '';
  return s
    .replace(/^(จังหวัด|จ\.|อำเภอ|อ\.|เขต)\s*/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeProvinceThaiName(raw: unknown): string {
  const s = String(raw ?? '').trim();
  if (!s) return '';
  return normalizeProvinceName(s).replace(/\s+/g, ' ').trim();
}

export function normalizeAmphoeThaiName(raw: unknown): string {
  const s = String(raw ?? '').trim();
  if (!s) return '';
  return s
    .replace(/^(อำเภอ|อ\.|เขต)\s*/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Normalizes a 2-digit province code (e.g. 81 -> "81", 10 -> "10", "6" -> "06").
 */
export function normalizeProvCode(raw: unknown): string {
  const cleaned = String(raw ?? '')
    .trim()
    .replace(/\.0+$/, '')
    .replace(/\D/g, '');
  if (!cleaned) return '';
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num <= 0) return '';
  return String(num).padStart(2, '0');
}

/**
 * Normalizes a 4-digit amphoe code (e.g. "8103", 1033 -> "1033").
 */
export function normalizeAmphoeCode(raw: unknown): string {
  const cleaned = String(raw ?? '')
    .trim()
    .replace(/\.0+$/, '')
    .replace(/\D/g, '');
  if (!cleaned) return '';
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num <= 0) return '';
  return String(num).padStart(4, '0');
}

function parseNumericArea(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === '') return null;
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : null;
  }
  const cleaned = String(raw).trim().replace(/,/g, '');
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

function mapLegacySskDigit(digit: number): number {
  if (digit >= 1 && digit <= 6) return digit;
  if (digit === 7) return 4;
  if (digit === 8) return 5;
  if (digit === 9) return 6;
  return 0;
}

/**
 * Resolves the current DOAE SSK region ID (1..6) from a GeoJSON feature's properties.
 * Never exposes legacy 9-region IDs (7, 8, 9):
 *   1) props.ssk (or SSK / SSK_ID) if integer 1..6
 *   2) normalizeThaiName(props.PROV_NAMT || props.Prov) matched against 77-province sskMap.ts
 *   3) Legacy fallback from props.Doae / props.DOAE or leading digit of props.DOAE_IDN:
 *      7 -> 4, 8 -> 5, 9 -> 6 (1..6 unchanged)
 */
export function resolveSskFromFeature(
  props: RawBoundaryProperties | null | undefined
): number {
  if (!props) return 0;

  // Priority 1: explicit current ssk 1..6
  const explicitRaw = props.ssk ?? props.SSK ?? props.SSK_ID;
  if (explicitRaw !== undefined && explicitRaw !== null && String(explicitRaw).trim() !== '') {
    const parsed = Number(String(explicitRaw).trim());
    if (Number.isInteger(parsed) && parsed >= 1 && parsed <= 6) {
      return parsed;
    }
  }

  // Priority 2: Thai province name lookup against canonical 77-province 6-SSK map
  const provThai = normalizeProvinceThaiName(props.PROV_NAMT || props.Prov);
  if (provThai) {
    const office = getSskByProvince(provThai);
    if (office.id >= 1 && office.id <= 6) {
      return office.id;
    }
  }

  // Priority 3: legacy Doae ("สสก7".."สสก9") or first digit of DOAE_IDN ("8KBI", "9KPT")
  const doaeRaw = String(props.Doae ?? props.DOAE ?? '').trim();
  if (doaeRaw) {
    const match = doaeRaw.match(/(\d)/);
    if (match) {
      const mapped = mapLegacySskDigit(Number(match[1]));
      if (mapped >= 1 && mapped <= 6) return mapped;
    }
  }

  const doaeIdnRaw = String(props.DOAE_IDN ?? '').trim();
  if (doaeIdnRaw) {
    const firstChar = doaeIdnRaw.charAt(0);
    if (/^[1-9]$/.test(firstChar)) {
      const mapped = mapLegacySskDigit(Number(firstChar));
      if (mapped >= 1 && mapped <= 6) return mapped;
    }
  }

  return 0;
}

function extractFirstCoordFromGeometry(geom: Geometry | null | undefined): [number, number] | null {
  if (!geom) return null;

  switch (geom.type) {
    case 'Point': {
      const c = geom.coordinates;
      return Array.isArray(c) && c.length >= 2 && Number.isFinite(c[0]) && Number.isFinite(c[1])
        ? [c[0], c[1]]
        : null;
    }
    case 'MultiPoint':
    case 'LineString': {
      for (const c of geom.coordinates) {
        if (Array.isArray(c) && c.length >= 2 && Number.isFinite(c[0]) && Number.isFinite(c[1])) {
          return [c[0], c[1]];
        }
      }
      return null;
    }
    case 'MultiLineString':
    case 'Polygon': {
      for (const ring of geom.coordinates) {
        for (const c of ring) {
          if (Array.isArray(c) && c.length >= 2 && Number.isFinite(c[0]) && Number.isFinite(c[1])) {
            return [c[0], c[1]];
          }
        }
      }
      return null;
    }
    case 'MultiPolygon': {
      for (const poly of geom.coordinates) {
        for (const ring of poly) {
          for (const c of ring) {
            if (Array.isArray(c) && c.length >= 2 && Number.isFinite(c[0]) && Number.isFinite(c[1])) {
              return [c[0], c[1]];
            }
          }
        }
      }
      return null;
    }
    case 'GeometryCollection': {
      for (const child of geom.geometries) {
        const found = extractFirstCoordFromGeometry(child);
        if (found) return found;
      }
      return null;
    }
    default:
      return null;
  }
}

/**
 * Checks the first valid coordinate [x, y] of a GeoJSON FeatureCollection or Feature.
 * Rejects projected coordinates (e.g. UTM meters) where |x| > 180 or |y| > 90.
 */
export function checkGeoJsonCrs(
  geojson: FeatureCollection | Feature | null | undefined
): CrsCheckResult {
  if (!geojson) {
    return { isValidWgs84: false, sampleCoord: null };
  }

  let sample: [number, number] | null = null;
  if (geojson.type === 'Feature') {
    sample = extractFirstCoordFromGeometry(geojson.geometry);
  } else if (geojson.type === 'FeatureCollection' && Array.isArray(geojson.features)) {
    for (const f of geojson.features) {
      sample = extractFirstCoordFromGeometry(f?.geometry);
      if (sample) break;
    }
  }

  if (!sample) {
    return { isValidWgs84: true, sampleCoord: null };
  }

  const [x, y] = sample;
  if (Math.abs(x) > 180 || Math.abs(y) > 90) {
    return {
      isValidWgs84: false,
      sampleCoord: [x, y],
      warningMessage: UTM_CRS_WARNING_MESSAGE,
    };
  }

  return { isValidWgs84: true, sampleCoord: [x, y] };
}

/**
 * Enriches raw GeoJSON FeatureCollection with normalized codes, names, areas, and resolved SSK 1..6.
 */
export function enrichBoundaryCollection(
  raw: FeatureCollection,
  level: Exclude<BoundaryLevel, 'none'>
): BoundaryFeatureCollection {
  const features: BoundaryFeature[] = [];

  for (const f of raw.features ?? []) {
    if (!f || !f.geometry) continue;
    const props = (f.properties ?? {}) as RawBoundaryProperties;
    const sskId = resolveSskFromFeature(props);
    const provCode = normalizeProvCode(props.PROV_CODE);
    const amphoeIdn = normalizeAmphoeCode(props.AMPHOE_IDN);
    const provName = normalizeProvinceThaiName(props.PROV_NAMT || props.Prov);
    const ampName = normalizeAmphoeThaiName(props.AMP_NAMT);
    const areaRai = parseNumericArea(props.AREA_RAI);
    const areaKm = parseNumericArea(props.AREA_KM);

    let displayName = '';
    if (level === 'ssk') {
      const office = getSskById(sskId);
      displayName =
        (office.id >= 1 && office.id <= 6 ? office.name : '') ||
        (typeof props.SSK_NAME === 'string' && props.SSK_NAME.trim()) ||
        `สสก. ${sskId || '-'}`;
    } else if (level === 'province') {
      displayName = provName ? `จ.${provName}` : `จังหวัดรหัส ${provCode || '-'}`;
    } else {
      displayName = ampName
        ? `อ.${ampName}${provName ? ` จ.${provName}` : ''}`
        : `อำเภอรหัส ${amphoeIdn || '-'}`;
    }

    features.push({
      type: 'Feature',
      id: f.id,
      geometry: f.geometry,
      properties: {
        ...props,
        __level: level,
        __sskId: sskId,
        __provCode: provCode,
        __amphoeIdn: amphoeIdn,
        __provName: provName,
        __ampName: ampName,
        __displayName: displayName,
        __areaRai: areaRai,
        __areaKm: areaKm,
      },
    });
  }

  return {
    type: 'FeatureCollection',
    features,
  };
}

/**
 * Derives 6 SSK MultiPolygon features by grouping enriched province features by resolved SSK (1..6),
 * summing AREA_RAI and AREA_KM across constituent provinces.
 */
export function deriveSskCollectionFromProvinces(
  provinces: BoundaryFeatureCollection
): BoundaryFeatureCollection {
  const buckets = new Map<
    number,
    {
      polygons: Position[][][];
      areaRai: number;
      hasAreaRai: boolean;
      areaKm: number;
      hasAreaKm: boolean;
      provinceCount: number;
    }
  >();

  for (const office of SSK_OFFICES) {
    buckets.set(office.id, {
      polygons: [],
      areaRai: 0,
      hasAreaRai: false,
      areaKm: 0,
      hasAreaKm: false,
      provinceCount: 0,
    });
  }

  for (const feature of provinces.features) {
    const sskId = feature.properties.__sskId;
    const bucket = buckets.get(sskId);
    if (!bucket || !feature.geometry) continue;

    if (feature.geometry.type === 'Polygon') {
      bucket.polygons.push((feature.geometry as Polygon).coordinates);
    } else if (feature.geometry.type === 'MultiPolygon') {
      for (const polyCoords of (feature.geometry as MultiPolygon).coordinates) {
        bucket.polygons.push(polyCoords);
      }
    } else {
      continue;
    }

    bucket.provinceCount += 1;
    if (feature.properties.__areaRai !== null) {
      bucket.areaRai += feature.properties.__areaRai;
      bucket.hasAreaRai = true;
    }
    if (feature.properties.__areaKm !== null) {
      bucket.areaKm += feature.properties.__areaKm;
      bucket.hasAreaKm = true;
    }
  }

  const features: BoundaryFeature[] = [];
  for (const office of SSK_OFFICES) {
    const b = buckets.get(office.id);
    if (!b || b.polygons.length === 0) continue;

    features.push({
      type: 'Feature',
      id: `SSK_${office.id}`,
      geometry: {
        type: 'MultiPolygon',
        coordinates: b.polygons,
      },
      properties: {
        ssk: office.id,
        SSK_NAME: office.name,
        AREA_RAI: b.hasAreaRai ? b.areaRai : null,
        AREA_KM: b.hasAreaKm ? b.areaKm : null,
        PROVINCE_COUNT: b.provinceCount,
        __level: 'ssk',
        __sskId: office.id,
        __provCode: '',
        __amphoeIdn: '',
        __provName: '',
        __ampName: '',
        __displayName: office.name,
        __areaRai: b.hasAreaRai ? b.areaRai : null,
        __areaKm: b.hasAreaKm ? b.areaKm : null,
      },
    });
  }

  return {
    type: 'FeatureCollection',
    features,
  };
}

function accumulateMetric(map: Map<string | number, BoundaryMetric>, key: string | number, frp: number) {
  const existing = map.get(key);
  if (!existing) {
    map.set(key, {
      count: 1,
      totalFrp: frp,
      avgFrp: frp,
      maxFrp: frp,
    });
    return;
  }
  existing.count += 1;
  existing.totalFrp += frp;
  existing.avgFrp = existing.totalFrp / existing.count;
  if (frp > existing.maxFrp) existing.maxFrp = frp;
}

/**
 * Builds an O(N) lookup index of hotspot metrics from the currently filtered Hotspot records,
 * strictly enforcing the administrative matching rules:
 * - Province: PV_IDN / PV_CODE (2-digit padded) primary, Thai province name fallback (never English)
 * - Amphoe: AP_IDN (4-digit padded) primary, PV_CODE + Thai amphoe name fallback (never name or AP_CODE alone)
 */
export function buildBoundaryMetricsIndex(
  records: HotspotRecord[]
): BoundaryMetricsIndex {
  const bySsk = new Map<number, BoundaryMetric>();
  const byProvCode = new Map<string, BoundaryMetric>();
  const byProvName = new Map<string, BoundaryMetric>();
  const byAmphoeIdn = new Map<string, BoundaryMetric>();
  const byProvAndAmphoe = new Map<string, BoundaryMetric>();

  for (const r of records) {
    const frp = Number.isFinite(r.frp) ? r.frp : 0;

    if (r.sskId >= 1 && r.sskId <= 6) {
      accumulateMetric(bySsk as Map<string | number, BoundaryMetric>, r.sskId, frp);
    }

    // Province codes: index both PV_IDN and PV_CODE (deduped per record)
    const pvIdnCode = normalizeProvCode(r.pvIdn);
    const pvCode = normalizeProvCode(r.pvCode);
    const provCodesForRec = new Set<string>();
    if (pvIdnCode) provCodesForRec.add(pvIdnCode);
    if (pvCode) provCodesForRec.add(pvCode);
    for (const code of provCodesForRec) {
      accumulateMetric(byProvCode as Map<string | number, BoundaryMetric>, code, frp);
    }

    const provName = normalizeProvinceThaiName(r.province);
    if (provName) {
      accumulateMetric(byProvName as Map<string | number, BoundaryMetric>, provName, frp);
    }

    // Amphoe 4-digit primary key (AP_IDN only — never AP_CODE alone)
    const apIdnCode = normalizeAmphoeCode(r.apIdn);
    if (apIdnCode) {
      accumulateMetric(byAmphoeIdn as Map<string | number, BoundaryMetric>, apIdnCode, frp);
    }

    // Amphoe composite fallback key: PROV_CODE + Thai amphoe name (never amphoe name alone)
    const ampName = normalizeAmphoeThaiName(r.amphoe);
    if (ampName && provCodesForRec.size > 0) {
      for (const code of provCodesForRec) {
        const compositeKey = `${code}|${ampName}`;
        accumulateMetric(byProvAndAmphoe as Map<string | number, BoundaryMetric>, compositeKey, frp);
      }
    }
  }

  return {
    bySsk,
    byProvCode,
    byProvName,
    byAmphoeIdn,
    byProvAndAmphoe,
  };
}

const EMPTY_METRIC: BoundaryMetric = {
  count: 0,
  totalFrp: 0,
  avgFrp: 0,
  maxFrp: 0,
};

/**
 * Looks up aggregated Hotspot metrics for a single boundary feature following priority order:
 * - SSK: resolved sskId (1..6)
 * - Province: (1) 2-digit PROV_CODE -> PV_IDN/PV_CODE, (2) fallback Thai PROV_NAMT -> จังหวัด (never English)
 * - District: (1) 4-digit AMPHOE_IDN -> AP_IDN, (2) fallback PROV_CODE + Thai AMP_NAMT -> PV_CODE + อำเภอ
 */
export function getMetricForBoundaryFeature(
  props: BoundaryFeatureProps,
  index: BoundaryMetricsIndex
): BoundaryMetric {
  if (props.__level === 'ssk') {
    return index.bySsk.get(props.__sskId) ?? EMPTY_METRIC;
  }

  if (props.__level === 'province') {
    if (props.__provCode && index.byProvCode.has(props.__provCode)) {
      return index.byProvCode.get(props.__provCode)!;
    }
    if (props.__provName && index.byProvName.has(props.__provName)) {
      return index.byProvName.get(props.__provName)!;
    }
    return EMPTY_METRIC;
  }

  // District (Amphoe)
  if (props.__amphoeIdn && index.byAmphoeIdn.has(props.__amphoeIdn)) {
    return index.byAmphoeIdn.get(props.__amphoeIdn)!;
  }
  if (props.__provCode && props.__ampName) {
    const compositeKey = `${props.__provCode}|${props.__ampName}`;
    if (index.byProvAndAmphoe.has(compositeKey)) {
      return index.byProvAndAmphoe.get(compositeKey)!;
    }
  }
  return EMPTY_METRIC;
}

/**
 * Formats Thai administrative area lines from AREA_RAI and AREA_KM.
 */
export function formatBoundaryAreaText(
  areaRai: number | null,
  areaKm: number | null
): { raiText: string | null; kmText: string | null } {
  const raiText =
    areaRai !== null && Number.isFinite(areaRai)
      ? `${Math.round(areaRai).toLocaleString('th-TH')} ไร่`
      : null;
  const kmText =
    areaKm !== null && Number.isFinite(areaKm)
      ? `${areaKm.toLocaleString('th-TH', {
          minimumFractionDigits: 1,
          maximumFractionDigits: 1,
        })} ตร.กม.`
      : null;
  return { raiText, kmText };
}

async function fetchSingleBoundaryGeoJson(
  path: string,
  level: Exclude<BoundaryLevel, 'none'>
): Promise<BoundaryLayerResult> {
  try {
    const res = await fetch(path, { cache: 'no-cache' });
    if (!res.ok) {
      return {
        status: 'missing',
        collection: null,
        path,
      };
    }

    const contentType = res.headers.get('content-type') || '';
    const rawText = await res.text();
    const trimmed = rawText.trim();
    // Vite SPA dev server returns index.html on missing public/data/*.geojson paths
    if (!trimmed.startsWith('{') || contentType.includes('text/html')) {
      return {
        status: 'missing',
        collection: null,
        path,
      };
    }

    const parsed = JSON.parse(trimmed) as FeatureCollection;
    if (!parsed || parsed.type !== 'FeatureCollection' || !Array.isArray(parsed.features)) {
      return {
        status: 'error',
        collection: null,
        path,
        errorMessage: `ไฟล์ ${path} ไม่ใช่ GeoJSON FeatureCollection ที่ถูกต้อง`,
      };
    }

    const crsCheck = checkGeoJsonCrs(parsed);
    if (!crsCheck.isValidWgs84) {
      return {
        status: 'invalid_crs',
        collection: null,
        path,
        warningMessage: crsCheck.warningMessage ?? UTM_CRS_WARNING_MESSAGE,
      };
    }

    return {
      status: 'ready',
      collection: enrichBoundaryCollection(parsed, level),
      path,
    };
  } catch (err) {
    return {
      status: 'error',
      collection: null,
      path,
      errorMessage:
        err instanceof Error ? err.message : `ไม่สามารถโหลดไฟล์ ${path} ได้`,
    };
  }
}

/**
 * Clamps a geographic bounding rectangle strictly within THAILAND_BOUNDS
 * so map fitBounds never zooms out past Thailand.
 */
export function clampRectToThailand(
  south: number,
  west: number,
  north: number,
  east: number
): [[number, number], [number, number]] {
  const [[minLat, minLng], [maxLat, maxLng]] = THAILAND_BOUNDS;
  const clampedSouth = Math.max(minLat, Math.min(maxLat, south));
  const clampedNorth = Math.max(clampedSouth, Math.min(maxLat, north));
  const clampedWest = Math.max(minLng, Math.min(maxLng, west));
  const clampedEast = Math.max(clampedWest, Math.min(maxLng, east));
  return [
    [clampedSouth, clampedWest],
    [clampedNorth, clampedEast],
  ];
}

/**
 * Builds an Inverted Polygon Mask (world polygon with Thailand outer rings as holes)
 * from a loaded Thailand GeoJSON collection (SSK or Provinces).
 * Extracts only outer rings of Polygon/MultiPolygon features so internal dissolve slivers
 * never create visual artifacts inside Thailand.
 */
export function buildThailandInvertedMaskGeoJson(
  collection: BoundaryFeatureCollection | null | undefined
): Feature<Polygon> | null {
  if (!collection || !Array.isArray(collection.features) || collection.features.length === 0) {
    return null;
  }

  // Web Mercator-safe outer world ring (±85° lat avoids Mercator pole infinity distortion)
  const worldRing: Position[] = [
    [-180, -85],
    [180, -85],
    [180, 85],
    [-180, 85],
    [-180, -85],
  ];

  const holes: Position[][] = [];
  for (const feature of collection.features) {
    const geom = feature.geometry;
    if (!geom) continue;
    if (geom.type === 'Polygon') {
      const outerRing = (geom as Polygon).coordinates[0];
      if (Array.isArray(outerRing) && outerRing.length >= 4) {
        holes.push(outerRing);
      }
    } else if (geom.type === 'MultiPolygon') {
      for (const polyCoords of (geom as MultiPolygon).coordinates) {
        const outerRing = polyCoords[0];
        if (Array.isArray(outerRing) && outerRing.length >= 4) {
          holes.push(outerRing);
        }
      }
    }
  }

  if (holes.length === 0) return null;

  return {
    type: 'Feature',
    properties: {},
    geometry: {
      type: 'Polygon',
      coordinates: [worldRing, ...holes],
    },
  };
}

let cachedInitialBundlePromise: Promise<BoundaryBundle> | null = null;
let cachedDistrictPromise: Promise<BoundaryLayerResult> | null = null;

/**
 * Loads initial lightweight boundary layers (th-provinces.geojson and th-ssk.geojson ONLY).
 * th-districts.geojson is intentionally NOT fetched here — call loadDistrictBoundaryLayer()
 * lazily when the user activates the district boundary mode.
 */
export async function loadBoundaryBundle(forceReload = false): Promise<BoundaryBundle> {
  if (!forceReload && cachedInitialBundlePromise) {
    return cachedInitialBundlePromise;
  }

  cachedInitialBundlePromise = (async () => {
    const [province, sskDirect] = await Promise.all([
      fetchSingleBoundaryGeoJson(BOUNDARY_PATHS.provinces, 'province'),
      fetchSingleBoundaryGeoJson(BOUNDARY_PATHS.ssk, 'ssk'),
    ]);

    let ssk: BoundaryLayerResult = sskDirect;
    if (sskDirect.status === 'missing' && province.status === 'ready' && province.collection) {
      const derived = deriveSskCollectionFromProvinces(province.collection);
      if (derived.features.length > 0) {
        ssk = {
          status: 'ready',
          collection: derived,
          derivedFromProvinces: true,
          path: BOUNDARY_PATHS.provinces,
        };
      }
    }

    const district: BoundaryLayerResult = {
      status: 'idle',
      collection: null,
      path: BOUNDARY_PATHS.districts,
    };

    return { ssk, province, district };
  })();

  return cachedInitialBundlePromise;
}

/**
 * Lazily loads /data/th-districts.geojson only when requested (e.g. user selects district mode).
 */
export async function loadDistrictBoundaryLayer(
  forceReload = false
): Promise<BoundaryLayerResult> {
  if (!forceReload && cachedDistrictPromise) {
    return cachedDistrictPromise;
  }
  cachedDistrictPromise = fetchSingleBoundaryGeoJson(
    BOUNDARY_PATHS.districts,
    'district'
  );
  return cachedDistrictPromise;
}

export function clearBoundaryCache(): void {
  cachedInitialBundlePromise = null;
  cachedDistrictPromise = null;
}
