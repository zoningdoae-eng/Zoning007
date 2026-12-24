import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { FeatureCollection } from 'geojson';
import {
  BOUNDARY_PATHS,
  THAILAND_BOUNDS,
  UTM_CRS_WARNING_MESSAGE,
  buildBoundaryMetricsIndex,
  buildThailandInvertedMaskGeoJson,
  checkGeoJsonCrs,
  clampRectToThailand,
  deriveSskCollectionFromProvinces,
  enrichBoundaryCollection,
  formatBoundaryAreaText,
  getMetricForBoundaryFeature,
  normalizeAmphoeCode,
  normalizeProvCode,
  normalizeThaiName,
  resolveSskFromFeature,
} from './boundaryService';
import type { HotspotRecord } from '../types/hotspot';

function makeRecord(overrides: Partial<HotspotRecord>): HotspotRecord {
  return {
    hotSpotId: 'HS-1',
    latitude: 13.75,
    longitude: 100.5,
    brightTi4: 330,
    scan: 0.4,
    track: 0.4,
    acqDate: '2025-10-05',
    acqTime: '0630',
    satellite: 'NOAA-20',
    confidence: 'nominal',
    version: '2.0NRT',
    brightTi5: 295,
    frp: 5.5,
    instrument: 'VIIRS',
    fAlarm: 1,
    thaiDateRaw: '05/10/2568',
    dateBE: '2568-10-05',
    monthBE: '2568-10',
    yearBE: 2568,
    monthNum: 10,
    thaiTime: '13:30',
    countryTh: 'ไทย',
    countryEn: 'Thailand',
    tbIdn: '810301',
    tbCode: '1',
    tambon: 'เกาะลันตาใหญ่',
    tambonEn: 'KO LANTA YAI',
    apIdn: '8103',
    apCode: '3',
    amphoe: 'เกาะลันตา',
    amphoeEn: 'KO LANTA',
    pvIdn: '81',
    pvCode: '81',
    province: 'กระบี่',
    provinceEn: 'KRABI',
    reNesdb: 'ใต้',
    reRoyin: 'ใต้',
    respCode: 'AGR',
    respArea: 'พื้นที่เกษตร',
    landUseCode: 'A101',
    landUse: 'นาข้าว',
    utmZone: '47N',
    utmEast: '500000',
    utmNorth: '850000',
    nearVillage: 'บ้านคลองนิน',
    distanceKm: 1.2,
    angleDeg: 90,
    direction: 'E',
    villageTambon: 'เกาะลันตาใหญ่',
    villageAmphoe: 'เกาะลันตา',
    villageProvince: 'กระบี่',
    googleMapLink: 'https://maps.google.com/?q=13.75,100.5',
    sskId: 5,
    sskShortName: 'สสก. 5',
    sskName: 'สสก. 5 (ภาคใต้ จ.สงขลา)',
    ...overrides,
  };
}

describe('resolveSskFromFeature (9-region legacy -> 6-region current)', () => {
  it('uses explicit current ssk (1..6) as Priority 1', () => {
    assert.equal(resolveSskFromFeature({ ssk: 3, Doae: 'สสก9', DOAE_IDN: '9KPT' }), 3);
    assert.equal(resolveSskFromFeature({ ssk: '6', PROV_NAMT: 'กระบี่' }), 6);
  });

  it('ignores legacy explicit ssk (7..9) and resolves via canonical 77-province sskMap.ts', () => {
    // กระบี่ had legacy Doae="สสก8" / DOAE_IDN="8KBI" -> current สสก. 5
    assert.equal(
      resolveSskFromFeature({
        ssk: 8,
        PROV_NAMT: 'กระบี่',
        Doae: 'สสก8',
        DOAE_IDN: '8KBI',
      }),
      5
    );
    // กำแพงเพชร had legacy Doae="สสก9" / DOAE_IDN="9KPT" -> current สสก. 6
    assert.equal(
      resolveSskFromFeature({
        PROV_NAMT: 'จ.กำแพงเพชร',
        Doae: 'สสก9',
        DOAE_IDN: '9KPT',
      }),
      6
    );
    // ขอนแก่น had legacy Doae="สสก7" -> current สสก. 4
    assert.equal(
      resolveSskFromFeature({
        PROV_NAMT: 'จังหวัดขอนแก่น',
        Doae: 'สสก7',
      }),
      4
    );
  });

  it('falls back to legacy 7->4, 8->5, 9->6 mapping from Doae or DOAE_IDN when province name is absent', () => {
    assert.equal(resolveSskFromFeature({ Doae: 'สสก7' }), 4);
    assert.equal(resolveSskFromFeature({ Doae: 'สสก8' }), 5);
    assert.equal(resolveSskFromFeature({ Doae: 'สสก9' }), 6);
    assert.equal(resolveSskFromFeature({ DOAE_IDN: '7KKN' }), 4);
    assert.equal(resolveSskFromFeature({ DOAE_IDN: '8KBI' }), 5);
    assert.equal(resolveSskFromFeature({ DOAE_IDN: '9KPT' }), 6);
    assert.equal(resolveSskFromFeature({ DOAE_IDN: '2RBR' }), 2);
  });
});

describe('Hotspot CSV matching rules (Province & Amphoe)', () => {
  it('normalizes Thai names and zero-padded codes accurately', () => {
    assert.equal(normalizeProvCode(6), '06');
    assert.equal(normalizeProvCode('81'), '81');
    assert.equal(normalizeAmphoeCode('8103'), '8103');
    assert.equal(normalizeAmphoeCode(1033), '1033');
    assert.equal(normalizeThaiName('จังหวัดกระบี่'), 'กระบี่');
    assert.equal(normalizeThaiName('อ.เกาะลันตา'), 'เกาะลันตา');
    assert.equal(normalizeThaiName('เขตคลองเตย'), 'คลองเตย');
  });

  it('matches Province by 2-digit PROV_CODE first, then Thai PROV_NAMT fallback, ignoring misspelled English names', () => {
    const records: HotspotRecord[] = [
      makeRecord({
        hotSpotId: 'BR-1',
        pvIdn: '31',
        pvCode: '31',
        province: 'บุรีรัมย์',
        provinceEn: 'Burirum', // misspelled in CSV
        frp: 10,
      }),
      makeRecord({
        hotSpotId: 'SK-1',
        pvIdn: '',
        pvCode: '',
        province: 'สระแก้ว',
        provinceEn: 'Srakaeo', // misspelled in CSV
        frp: 14,
      }),
      makeRecord({
        hotSpotId: 'UT-1',
        pvIdn: '53',
        pvCode: '53',
        province: 'อุตรดิตถ์',
        provinceEn: 'Auttaradit', // misspelled in CSV
        frp: 8,
      }),
    ];

    const index = buildBoundaryMetricsIndex(records);

    const rawProvinces: FeatureCollection = {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          geometry: {
            type: 'Polygon',
            coordinates: [[[102.5, 14.5], [103.5, 14.5], [103.5, 15.5], [102.5, 15.5], [102.5, 14.5]]],
          },
          properties: {
            PROV_CODE: '31',
            PROV_NAMT: 'บุรีรัมย์',
            PROV_NAME: 'BURI RAM', // differs from "Burirum"
            AREA_RAI: 6451234,
            AREA_KM: 10322.0,
          },
        },
        {
          type: 'Feature',
          geometry: {
            type: 'Polygon',
            coordinates: [[[102.0, 13.5], [102.8, 13.5], [102.8, 14.2], [102.0, 14.2], [102.0, 13.5]]],
          },
          properties: {
            PROV_CODE: '27',
            PROV_NAMT: 'จ.สระแก้ว',
            PROV_NAME: 'SA KAEO', // differs from "Srakaeo"
          },
        },
        {
          type: 'Feature',
          geometry: {
            type: 'Polygon',
            coordinates: [[[100.0, 17.5], [100.8, 17.5], [100.8, 18.2], [100.0, 18.2], [100.0, 17.5]]],
          },
          properties: {
            PROV_CODE: '53',
            PROV_NAMT: 'อุตรดิตถ์',
            PROV_NAME: 'UTTARADIT', // differs from "Auttaradit"
          },
        },
      ],
    };

    const enriched = enrichBoundaryCollection(rawProvinces, 'province');
    const buriramMetric = getMetricForBoundaryFeature(enriched.features[0].properties, index);
    const sakaeoMetric = getMetricForBoundaryFeature(enriched.features[1].properties, index);
    const uttaraditMetric = getMetricForBoundaryFeature(enriched.features[2].properties, index);

    assert.equal(buriramMetric.count, 1);
    assert.equal(buriramMetric.totalFrp, 10);
    assert.equal(sakaeoMetric.count, 1);
    assert.equal(sakaeoMetric.totalFrp, 14);
    assert.equal(uttaraditMetric.count, 1);
    assert.equal(uttaraditMetric.totalFrp, 8);
  });

  it('matches Amphoe by 4-digit AMPHOE_IDN first, then composite PROV_CODE+AMP_NAMT, NEVER bare amphoe name or AP_CODE', () => {
    const records: HotspotRecord[] = [
      // เฉลิมพระเกียรติ in นครราชสีมา (PV_CODE=30, AP_IDN=3032, AP_CODE=32)
      makeRecord({
        hotSpotId: 'NM-1',
        pvIdn: '30',
        pvCode: '30',
        province: 'นครราชสีมา',
        apIdn: '3032',
        apCode: '32',
        amphoe: 'เฉลิมพระเกียรติ',
        frp: 20,
      }),
      // Duplicate amphoe name เฉลิมพระเกียรติ in น่าน (PV_CODE=55, missing AP_IDN -> fallback composite 55|เฉลิมพระเกียรติ)
      makeRecord({
        hotSpotId: 'NN-1',
        pvIdn: '55',
        pvCode: '55',
        province: 'น่าน',
        apIdn: '',
        apCode: '1',
        amphoe: 'อำเภอเฉลิมพระเกียรติ',
        frp: 6,
      }),
    ];

    const index = buildBoundaryMetricsIndex(records);

    const rawDistricts: FeatureCollection = {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          geometry: {
            type: 'Polygon',
            coordinates: [[[102.2, 14.9], [102.4, 14.9], [102.4, 15.1], [102.2, 15.1], [102.2, 14.9]]],
          },
          properties: {
            AMPHOE_IDN: '3032',
            AMP_NAMT: 'เฉลิมพระเกียรติ',
            PROV_CODE: '30',
            PROV_NAMT: 'นครราชสีมา',
          },
        },
        {
          type: 'Feature',
          geometry: {
            type: 'Polygon',
            coordinates: [[[101.0, 19.3], [101.2, 19.3], [101.2, 19.5], [101.0, 19.5], [101.0, 19.3]]],
          },
          properties: {
            AMPHOE_IDN: '5515',
            AMP_NAMT: 'เฉลิมพระเกียรติ',
            PROV_CODE: '55',
            PROV_NAMT: 'น่าน',
          },
        },
        {
          // Third province with same amphoe name "เฉลิมพระเกียรติ" (สระบุรี 1913) — must get 0, NOT leak!
          type: 'Feature',
          geometry: {
            type: 'Polygon',
            coordinates: [[[100.8, 14.6], [101.0, 14.6], [101.0, 14.8], [100.8, 14.8], [100.8, 14.6]]],
          },
          properties: {
            AMPHOE_IDN: '1913',
            AMP_NAMT: 'เฉลิมพระเกียรติ',
            PROV_CODE: '19',
            PROV_NAMT: 'สระบุรี',
          },
        },
      ],
    };

    const enriched = enrichBoundaryCollection(rawDistricts, 'district');
    const nmMetric = getMetricForBoundaryFeature(enriched.features[0].properties, index);
    const nanMetric = getMetricForBoundaryFeature(enriched.features[1].properties, index);
    const saraburiMetric = getMetricForBoundaryFeature(enriched.features[2].properties, index);

    assert.equal(nmMetric.count, 1);
    assert.equal(nmMetric.totalFrp, 20);
    assert.equal(nanMetric.count, 1);
    assert.equal(nanMetric.totalFrp, 6);
    assert.equal(saraburiMetric.count, 0);
  });
});

describe('CRS Sanity Check & SSK Derivation', () => {
  it('accepts valid WGS 84 (EPSG:4326) coordinates and rejects UTM meters with exact Thai warning', () => {
    const validGeoJson: FeatureCollection = {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          geometry: {
            type: 'Polygon',
            coordinates: [[[98.8, 8.0], [99.2, 8.0], [99.2, 8.4], [98.8, 8.4], [98.8, 8.0]]],
          },
          properties: { PROV_CODE: '81', PROV_NAMT: 'กระบี่' },
        },
      ],
    };

    const utmGeoJson: FeatureCollection = {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          geometry: {
            type: 'Polygon',
            coordinates: [
              [
                [501234.5, 891234.2],
                [512345.1, 891234.2],
                [512345.1, 902345.8],
                [501234.5, 891234.2],
              ],
            ],
          },
          properties: { PROV_CODE: '81', PROV_NAMT: 'กระบี่' },
        },
      ],
    };

    const ok = checkGeoJsonCrs(validGeoJson);
    assert.equal(ok.isValidWgs84, true);

    const bad = checkGeoJsonCrs(utmGeoJson);
    assert.equal(bad.isValidWgs84, false);
    assert.equal(bad.warningMessage, UTM_CRS_WARNING_MESSAGE);
  });

  it('derives 6 SSK MultiPolygon features from provinces and sums AREA_RAI and AREA_KM', () => {
    const rawProvinces: FeatureCollection = {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          geometry: {
            type: 'Polygon',
            coordinates: [[[98.8, 8.0], [99.2, 8.0], [99.2, 8.4], [98.8, 8.4], [98.8, 8.0]]],
          },
          properties: {
            PROV_CODE: '81',
            PROV_NAMT: 'กระบี่',
            Doae: 'สสก8',
            DOAE_IDN: '8KBI',
            AREA_RAI: 2942820,
            AREA_KM: 4708.5,
          },
        },
        {
          type: 'Feature',
          geometry: {
            type: 'Polygon',
            coordinates: [[[100.3, 6.8], [100.7, 6.8], [100.7, 7.2], [100.3, 7.2], [100.3, 6.8]]],
          },
          properties: {
            PROV_CODE: '90',
            PROV_NAMT: 'สงขลา',
            Doae: 'สสก5',
            AREA_RAI: 4621180,
            AREA_KM: 7393.9,
          },
        },
      ],
    };

    const enrichedProvinces = enrichBoundaryCollection(rawProvinces, 'province');
    const derivedSsk = deriveSskCollectionFromProvinces(enrichedProvinces);

    assert.equal(derivedSsk.features.length, 1);
    const ssk5 = derivedSsk.features[0];
    assert.equal(ssk5.properties.__sskId, 5);
    assert.equal(ssk5.geometry.type, 'MultiPolygon');
    assert.equal(ssk5.properties.__areaRai, 2942820 + 4621180);
    assert.ok(Math.abs((ssk5.properties.__areaKm ?? 0) - (4708.5 + 7393.9)) < 0.001);
  });

  it('formats AREA_RAI (#,### ไร่) and AREA_KM (#,###.# ตร.กม.)', () => {
    const formatted = formatBoundaryAreaText(2942820.4, 4708.54);
    assert.equal(formatted.raiText, '2,942,820 ไร่');
    assert.equal(formatted.kmText, '4,708.5 ตร.กม.');
  });

  it('loads all 3 GeoJSON boundary layers from /data/ and references public/data/ in CRS warning', () => {
    assert.equal(BOUNDARY_PATHS.provinces, '/data/th-provinces.geojson');
    assert.equal(BOUNDARY_PATHS.districts, '/data/th-districts.geojson');
    assert.equal(BOUNDARY_PATHS.ssk, '/data/th-ssk.geojson');
    assert.ok(UTM_CRS_WARNING_MESSAGE.includes('public/data/'));
  });

  it('clamps bounds strictly within THAILAND_BOUNDS [[5.0, 96.5], [21.0, 106.5]]', () => {
    assert.deepEqual(THAILAND_BOUNDS, [
      [5.0, 96.5],
      [21.0, 106.5],
    ]);
    assert.deepEqual(clampRectToThailand(1.0, 90.0, 25.0, 112.0), [
      [5.0, 96.5],
      [21.0, 106.5],
    ]);
    assert.deepEqual(clampRectToThailand(8.5, 98.5, 19.5, 104.5), [
      [8.5, 98.5],
      [19.5, 104.5],
    ]);
  });

  it('builds an Inverted Polygon Mask using only outer rings (ignoring internal dissolve slivers)', () => {
    const raw: FeatureCollection = {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          geometry: {
            type: 'Polygon',
            coordinates: [
              // Outer ring
              [[98.0, 18.0], [100.0, 18.0], [100.0, 20.0], [98.0, 20.0], [98.0, 18.0]],
              // Internal sliver hole that must NOT be copied into mask holes
              [[98.5, 18.5], [98.6, 18.5], [98.6, 18.6], [98.5, 18.6], [98.5, 18.5]],
            ],
          },
          properties: { ssk: 6 },
        },
        {
          type: 'Feature',
          geometry: {
            type: 'MultiPolygon',
            coordinates: [
              [[[99.0, 7.0], [100.0, 7.0], [100.0, 8.0], [99.0, 8.0], [99.0, 7.0]]],
              [[[98.2, 7.8], [98.4, 7.8], [98.4, 8.0], [98.2, 8.0], [98.2, 7.8]]],
            ],
          },
          properties: { ssk: 5 },
        },
      ],
    };

    const enriched = enrichBoundaryCollection(raw, 'ssk');
    const mask = buildThailandInvertedMaskGeoJson(enriched);
    assert.ok(mask);
    assert.equal(mask.geometry.type, 'Polygon');
    // 1 world outer ring + 3 Thailand outer rings (sliver ignored!) = 4 rings total
    assert.equal(mask.geometry.coordinates.length, 4);
    assert.deepEqual(mask.geometry.coordinates[0][0], [-180, -85]);
  });
});
