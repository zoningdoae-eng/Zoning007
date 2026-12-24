import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { MarkerClusterGroup } from 'leaflet.markercluster';
import {
  AlertTriangle,
  Download,
  ExternalLink,
  Flame,
  Info,
  Layers,
  Loader2,
  LocateFixed,
  Map as MapIcon,
  MapPin,
  PieChart as PieChartIcon,
  RotateCcw,
  Sprout,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { LAND_USE_CATALOG, getSskById } from '../constants/sskMap';
import {
  UTM_CRS_WARNING_MESSAGE,
  buildBoundaryMetricsIndex,
  clampRectToThailand,
  formatBoundaryAreaText,
  getMetricForBoundaryFeature,
  loadBoundaryBundle,
  loadDistrictBoundaryLayer,
  normalizeAmphoeThaiName,
  normalizeProvinceThaiName,
  type BoundaryBundle,
  type BoundaryFeature,
  type BoundaryFeatureProps,
  type BoundaryLevel,
  type BoundaryMetric,
} from '../services/boundaryService';
import type { FilterState, HotspotRecord } from '../types/hotspot';
import {
  computeDailySeries,
  computeLandUseBreakdown,
  computeOverviewKPI,
  computeSskBreakdown,
  computeTopAmphoes,
  computeTopProvinces,
} from '../utils/analytics';
import { formatThaiDateShort, formatThaiDateShortNoYear, formatThaiTime } from '../utils/dateThai';
import {
  buildMapDateRangeLabel,
  exportMapToPng,
  getLegendItems,
  getMarkerColor,
  type MapColorMode,
} from '../utils/mapExportCanvas';
import { FrpHelpButton } from './HelpPopoverButton';

export interface BoundarySelection {
  level: Exclude<BoundaryLevel, 'none'>;
  sskId?: number;
  province?: string;
  amphoe?: string;
}

interface TabOverviewMapProps {
  records: HotspotRecord[];
  totalDatasetCount: number;
  isActive: boolean;
  focusedHotspotId: string | null;
  lastSyncedAt: string;
  activeFilters: FilterState;
  onClearFocusedHotspot: () => void;
  onSelectBoundary: (selection: BoundarySelection) => void;
  onQuickFilterSsk: (sskId: number) => void;
  onQuickFilterProvince: (province: string) => void;
  onQuickFilterAmphoe: (province: string, amphoe: string) => void;
  onQuickFilterLandUse: (code: string) => void;
  onClearAreaSelection: () => void;
}

type BasemapKey = 'esri' | 'positron' | 'dark';

const ORDERED_LAND_USE_CODES = ['A101', 'A999', 'A202', 'A203', 'O000', 'F000'] as const;
const THAILAND_LAT_LNG_BOUNDS = L.latLngBounds([5.0, 96.5], [21.0, 106.5]);

function fitBoundsWithinThailand(
  map: L.Map,
  target: L.LatLngBounds,
  options?: L.FitBoundsOptions,
  animate = false
): void {
  const safeTarget = target.isValid()
    ? L.latLngBounds(
        clampRectToThailand(
          target.getSouth(),
          target.getWest(),
          target.getNorth(),
          target.getEast()
        )
      )
    : THAILAND_LAT_LNG_BOUNDS;

  if (animate) {
    map.flyToBounds(safeTarget, { duration: 0.65, ...options });
  } else {
    map.fitBounds(safeTarget, options);
  }
}

const BASEMAPS: Record<
  BasemapKey,
  {
    label: string;
    url: string;
    attribution: string;
    overlayUrl?: string;
  }
> = {
  esri: {
    label: 'Esri World Imagery (ภาพถ่ายดาวเทียม)',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    overlayUrl:
      'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri World Imagery',
  },
  positron: {
    label: 'แผนที่สว่าง (Positron / Light Gray)',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    overlayUrl:
      'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri — Light Gray Canvas',
  },
  dark: {
    label: 'แผนที่โทนเข้ม (Dark Canvas)',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    overlayUrl:
      'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri — Dark Gray Canvas',
  },
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function createPinIcon(color: string, isSelected: boolean): L.DivIcon {
  const size = isSelected ? 18 : 13;
  const border = isSelected ? 3 : 2;
  return L.divIcon({
    className: 'doae-hotspot-pin',
    html: `<span style="display:block;width:${size}px;height:${size}px;border-radius:9999px;background:${color};border:${border}px solid #ffffff;box-shadow:0 1px 4px rgba(18,78,42,0.45);"></span>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

function getChoroplethFill(
  count: number,
  maxCount: number,
  basemap: BasemapKey
): { fillColor: string; fillOpacity: number } {
  const isSatellite = basemap === 'esri';
  if (count <= 0 || maxCount <= 0) {
    if (isSatellite) {
      return { fillColor: 'transparent', fillOpacity: 0 };
    }
    return {
      fillColor: '#EAF5EE',
      fillOpacity: basemap === 'dark' ? 0.04 : 0.14,
    };
  }
  const ratio = count / maxCount;
  if (isSatellite) {
    if (ratio <= 0.25) return { fillColor: '#86EFAC', fillOpacity: 0.22 };
    if (ratio <= 0.5) return { fillColor: '#459E51', fillOpacity: 0.26 };
    if (ratio <= 0.75) return { fillColor: '#F59E0B', fillOpacity: 0.3 };
    return { fillColor: '#EA580C', fillOpacity: 0.35 };
  }
  if (ratio <= 0.25) return { fillColor: '#A7DFB0', fillOpacity: 0.38 };
  if (ratio <= 0.5) return { fillColor: '#459E51', fillOpacity: 0.44 };
  if (ratio <= 0.75) return { fillColor: '#F59E0B', fillOpacity: 0.48 };
  return { fillColor: '#EA580C', fillOpacity: 0.54 };
}

function isFeatureActiveFilter(
  props: BoundaryFeatureProps,
  filters: FilterState
): boolean {
  if (props.__level === 'ssk') {
    return filters.sskIds.length > 0 && filters.sskIds.includes(props.__sskId);
  }
  if (props.__level === 'province') {
    if (filters.province) {
      return (
        normalizeProvinceThaiName(filters.province) === props.__provName &&
        props.__provName !== ''
      );
    }
    if (filters.sskIds.length > 0) {
      return filters.sskIds.includes(props.__sskId);
    }
    return false;
  }
  if (props.__level === 'district') {
    if (filters.amphoe) {
      const ampMatches =
        normalizeAmphoeThaiName(filters.amphoe) === props.__ampName &&
        props.__ampName !== '';
      if (!ampMatches) return false;
      if (filters.province) {
        return normalizeProvinceThaiName(filters.province) === props.__provName;
      }
      return true;
    }
    if (filters.province) {
      return (
        normalizeProvinceThaiName(filters.province) === props.__provName &&
        props.__provName !== ''
      );
    }
    if (filters.sskIds.length > 0) {
      return filters.sskIds.includes(props.__sskId);
    }
    return false;
  }
  return false;
}

function buildBoundaryTooltipHtml(
  props: BoundaryFeatureProps,
  metric: BoundaryMetric
): string {
  const title = escapeHtml(props.__displayName);
  const sskOffice =
    props.__sskId >= 1 && props.__sskId <= 6 ? getSskById(props.__sskId) : null;
  const sskSubline =
    props.__level !== 'ssk' && sskOffice
      ? `<div style="font-size:11px;color:#347638;font-weight:600;margin-top:1px;">${escapeHtml(sskOffice.name)}</div>`
      : '';

  const { raiText, kmText } = formatBoundaryAreaText(
    props.__areaRai,
    props.__areaKm
  );
  const areaLine =
    raiText || kmText
      ? `<div style="margin-top:4px;padding-top:4px;border-top:1px solid #E2E8E4;font-size:11px;color:#52606D;">
          พื้นที่: <strong style="color:#183526;">${escapeHtml(
            [raiText, kmText ? `(${kmText})` : null].filter(Boolean).join(' ')
          )}</strong>
        </div>`
      : '';

  const countText = metric.count.toLocaleString('th-TH');
  const totalFrpText = metric.totalFrp.toLocaleString('th-TH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const avgFrpText = metric.avgFrp.toLocaleString('th-TH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  return `<div style="font-family:'IBM Plex Sans Thai',sans-serif;font-size:12px;color:#183526;min-width:210px;line-height:1.45;">
    <div style="font-family:'Prompt',sans-serif;font-weight:700;font-size:13px;color:#124E2A;">${title}</div>
    ${sskSubline}
    <div style="margin-top:5px;display:flex;justify-content:space-between;gap:12px;">
      <span style="color:#52606D;">จุดความร้อน (กรองแล้ว)</span>
      <strong style="color:${metric.count > 0 ? '#EA580C' : '#347638'};font-variant-numeric:tabular-nums;">${countText} จุด</strong>
    </div>
    <div style="display:flex;justify-content:space-between;gap:12px;font-size:11px;">
      <span style="color:#52606D;">FRP รวม / เฉลี่ย</span>
      <strong style="color:#183526;font-variant-numeric:tabular-nums;">${totalFrpText} / ${avgFrpText} MW</strong>
    </div>
    ${areaLine}
    <div style="margin-top:5px;font-size:10px;color:#347638;font-weight:600;">
      คลิกขอบเขตเพื่อกรองและซูมเข้าพื้นที่
    </div>
  </div>`;
}

export function TabOverviewMap({
  records,
  totalDatasetCount,
  isActive,
  focusedHotspotId,
  lastSyncedAt,
  activeFilters,
  onClearFocusedHotspot,
  onSelectBoundary,
  onQuickFilterSsk,
  onQuickFilterProvince,
  onQuickFilterAmphoe,
  onQuickFilterLandUse,
  onClearAreaSelection,
}: TabOverviewMapProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.LayerGroup | null>(null);
  const boundaryLayerRef = useRef<L.GeoJSON | null>(null);
  const boundarySvgRendererRef = useRef<L.SVG | null>(null);
  const markerLayerRef = useRef<L.LayerGroup | null>(null);
  const skipNextAutoFitRef = useRef(false);
  const lastZoomedAreaKeyRef = useRef('');
  const onSelectBoundaryRef = useRef(onSelectBoundary);
  const rightPanelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    onSelectBoundaryRef.current = onSelectBoundary;
  }, [onSelectBoundary]);

  const [basemap, setBasemap] = useState<BasemapKey>('esri');
  const [colorMode, setColorMode] = useState<MapColorMode>('landuse');
  const [boundaryLevel, setBoundaryLevel] = useState<BoundaryLevel>('province');
  const [choroplethEnabled, setChoroplethEnabled] = useState(true);
  const [clusterEnabled, setClusterEnabled] = useState(true);
  const [autoFitBounds, setAutoFitBounds] = useState(true);
  const [selectedRecord, setSelectedRecord] = useState<HotspotRecord | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  const [boundaryBundle, setBoundaryBundle] = useState<BoundaryBundle | null>(null);
  const [boundaryLoading, setBoundaryLoading] = useState(true);
  const [districtLoading, setDistrictLoading] = useState(false);

  // Analytics & KPIs derived in real time from filtered records
  const kpi = useMemo(() => computeOverviewKPI(records), [records]);
  const dailySeries = useMemo(() => computeDailySeries(records), [records]);
  const sskData = useMemo(() => computeSskBreakdown(records), [records]);
  const topProvinces = useMemo(() => computeTopProvinces(records, 5), [records]);
  const topAmphoes = useMemo(() => computeTopAmphoes(records, 5), [records]);
  const landUseBreakdown = useMemo(() => computeLandUseBreakdown(records), [records]);

  const stackedLandUseItems = useMemo(() => {
    return ORDERED_LAND_USE_CODES.map((code) => {
      const found = landUseBreakdown.find((item) => item.code === code);
      const meta = LAND_USE_CATALOG.find((c) => c.code === code)!;
      return (
        found ?? {
          code: meta.code,
          label: meta.label,
          color: meta.color,
          count: 0,
          percentage: 0,
        }
      );
    });
  }, [landUseBreakdown]);

  const topLandUse = useMemo(() => {
    const nonZero = landUseBreakdown.filter((item) => item.count > 0);
    return nonZero[0] ?? null;
  }, [landUseBreakdown]);

  const shareOfTotalPct = useMemo(() => {
    if (totalDatasetCount <= 0) return 0;
    return (records.length / totalDatasetCount) * 100;
  }, [records.length, totalDatasetCount]);

  const legendItems = useMemo(() => getLegendItems(colorMode), [colorMode]);
  const metricsIndex = useMemo(() => buildBoundaryMetricsIndex(records), [records]);

  // Clear selectedRecord if it is filtered out
  useEffect(() => {
    if (
      selectedRecord &&
      !records.some((r) => r.hotSpotId === selectedRecord.hotSpotId)
    ) {
      setSelectedRecord(null);
    }
  }, [records, selectedRecord]);

  // Load initial lightweight GeoJSON layers (provinces + SSK ONLY; districts are lazy-loaded)
  useEffect(() => {
    let cancelled = false;
    setBoundaryLoading(true);
    loadBoundaryBundle()
      .then((bundle) => {
        if (cancelled) return;
        setBoundaryBundle(bundle);
        if (bundle.province.status !== 'ready' && bundle.ssk.status === 'ready') {
          setBoundaryLevel('ssk');
        }
      })
      .finally(() => {
        if (!cancelled) setBoundaryLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Auto-switch boundary layer to district level (lazy-loading /data/th-districts.geojson)
  // whenever an amphoe is selected from GlobalFilterBar or the Overview panel
  useEffect(() => {
    if (activeFilters.amphoe) {
      setBoundaryLevel('district');
    }
  }, [activeFilters.amphoe]);

  // Lazy-load /data/th-districts.geojson ONLY when user selects district boundary mode
  useEffect(() => {
    if (boundaryLevel !== 'district') return;
    if (!boundaryBundle || boundaryBundle.district.status !== 'idle') return;

    let cancelled = false;
    setDistrictLoading(true);
    loadDistrictBoundaryLayer()
      .then((districtResult) => {
        if (cancelled) return;
        setBoundaryBundle((prev) =>
          prev ? { ...prev, district: districtResult } : prev
        );
      })
      .finally(() => {
        if (!cancelled) setDistrictLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [boundaryLevel, boundaryBundle]);

  // CRS warning state across all loaded boundary files
  const invalidCrsPaths = useMemo(() => {
    if (!boundaryBundle) return [];
    const bad: string[] = [];
    if (boundaryBundle.ssk.status === 'invalid_crs') bad.push(boundaryBundle.ssk.path);
    if (boundaryBundle.province.status === 'invalid_crs') bad.push(boundaryBundle.province.path);
    if (boundaryBundle.district.status === 'invalid_crs') bad.push(boundaryBundle.district.path);
    return bad;
  }, [boundaryBundle]);

  const activeBoundaryLayerData = useMemo(() => {
    if (!boundaryBundle || boundaryLevel === 'none') return null;
    return boundaryBundle[boundaryLevel];
  }, [boundaryBundle, boundaryLevel]);

  // Derive active area metadata (including GeoJSON AREA_RAI / AREA_KM) for Selected Area Card
  const selectedAreaSummary = useMemo(() => {
    const hasArea =
      Boolean(activeFilters.amphoe) ||
      Boolean(activeFilters.province) ||
      activeFilters.sskIds.length > 0;
    if (!hasArea) return null;

    let title = '';
    let subtitle = '';
    let areaRai: number | null = null;
    let areaKm: number | null = null;

    if (activeFilters.amphoe) {
      const normAmp = normalizeAmphoeThaiName(activeFilters.amphoe);
      const normProv = normalizeProvinceThaiName(activeFilters.province);
      title = `อ.${normAmp}${normProv ? ` จ.${normProv}` : ''}`;
      const match = boundaryBundle?.district.collection?.features.find(
        (f) =>
          f.properties.__ampName === normAmp &&
          (!normProv || f.properties.__provName === normProv)
      );
      if (match) {
        areaRai = match.properties.__areaRai;
        areaKm = match.properties.__areaKm;
        if (match.properties.__sskId >= 1 && match.properties.__sskId <= 6) {
          subtitle = getSskById(match.properties.__sskId).name;
        }
      }
    } else if (activeFilters.province) {
      const normProv = normalizeProvinceThaiName(activeFilters.province);
      title = `จ.${normProv}`;
      const match = boundaryBundle?.province.collection?.features.find(
        (f) => f.properties.__provName === normProv
      );
      if (match) {
        areaRai = match.properties.__areaRai;
        areaKm = match.properties.__areaKm;
        if (match.properties.__sskId >= 1 && match.properties.__sskId <= 6) {
          subtitle = getSskById(match.properties.__sskId).name;
        }
      }
    } else if (activeFilters.sskIds.length > 0) {
      const offices = activeFilters.sskIds
        .map((id) => getSskById(id))
        .filter((o) => o.id >= 1 && o.id <= 6);
      title = offices.map((o) => o.name).join(', ');
      subtitle = 'เขตสำนักงานส่งเสริมและพัฒนาการเกษตร';
      if (boundaryBundle?.ssk.collection) {
        let raiSum = 0;
        let kmSum = 0;
        let hasRai = false;
        let hasKm = false;
        for (const f of boundaryBundle.ssk.collection.features) {
          if (activeFilters.sskIds.includes(f.properties.__sskId)) {
            if (f.properties.__areaRai !== null) {
              raiSum += f.properties.__areaRai;
              hasRai = true;
            }
            if (f.properties.__areaKm !== null) {
              kmSum += f.properties.__areaKm;
              hasKm = true;
            }
          }
        }
        areaRai = hasRai ? raiSum : null;
        areaKm = hasKm ? kmSum : null;
      }
    }

    const totalFrp = records.reduce((acc, r) => acc + (Number.isFinite(r.frp) ? r.frp : 0), 0);
    const { raiText, kmText } = formatBoundaryAreaText(areaRai, areaKm);

    return {
      title,
      subtitle,
      raiText,
      kmText,
      totalFrp,
    };
  }, [activeFilters, boundaryBundle, records]);

  // Initialize Leaflet map locked to Thailand bounds with dedicated panes:
  // boundaryPane (420) < hotspotPane (650) < tooltipPane (680)
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container || mapInstanceRef.current) return;

    const map = L.map(container, {
      center: [13.2, 101.2],
      zoom: 6,
      minZoom: 5,
      maxZoom: 18,
      maxBounds: THAILAND_LAT_LNG_BOUNDS,
      maxBoundsViscosity: 1.0,
      zoomControl: true,
      preferCanvas: true,
    });

    const boundaryPane = map.createPane('boundaryPane');
    boundaryPane.style.zIndex = '420';

    const hotspotPane = map.createPane('hotspotPane');
    hotspotPane.style.zIndex = '650';

    const tooltipPane = map.getPane('tooltipPane');
    if (tooltipPane) tooltipPane.style.zIndex = '680';

    boundarySvgRendererRef.current = L.svg({ pane: 'boundaryPane' });
    mapInstanceRef.current = map;

    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize();
    });
    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
      map.remove();
      mapInstanceRef.current = null;
      tileLayerRef.current = null;
      boundaryLayerRef.current = null;
      boundarySvgRendererRef.current = null;
      markerLayerRef.current = null;
    };
  }, []);

  // Ensure invalidateSize() when switching back to Overview & Map tab
  useEffect(() => {
    if (!isActive || !mapInstanceRef.current) return;
    const map = mapInstanceRef.current;
    const t1 = setTimeout(() => map.invalidateSize(), 60);
    const t2 = setTimeout(() => map.invalidateSize(), 260);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [isActive]);

  // Update basemap tile layer bounded to Thailand (opacity: 1, zIndex: 1)
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
      tileLayerRef.current = null;
    }

    const cfg = BASEMAPS[basemap];
    const baseLayer = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      minZoom: 5,
      maxZoom: 18,
      opacity: 1,
      zIndex: 1,
      bounds: THAILAND_LAT_LNG_BOUNDS,
      crossOrigin: 'anonymous',
    });

    const layers: L.Layer[] = [baseLayer];
    if (cfg.overlayUrl) {
      layers.push(
        L.tileLayer(cfg.overlayUrl, {
          minZoom: 5,
          maxZoom: 18,
          opacity: 0.9,
          zIndex: 2,
          bounds: THAILAND_LAT_LNG_BOUNDS,
          crossOrigin: 'anonymous',
        })
      );
    }

    const group = L.layerGroup(layers);
    group.addTo(map);
    tileLayerRef.current = group;
  }, [basemap]);

  // Render active GeoJSON administrative boundary layer in boundaryPane (zIndex: 420)
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (boundaryLayerRef.current) {
      map.removeLayer(boundaryLayerRef.current);
      boundaryLayerRef.current = null;
    }

    if (
      boundaryLevel === 'none' ||
      !activeBoundaryLayerData ||
      activeBoundaryLayerData.status !== 'ready' ||
      !activeBoundaryLayerData.collection
    ) {
      return;
    }

    const collection = activeBoundaryLayerData.collection;
    let maxCount = 0;
    for (const feature of collection.features) {
      const m = getMetricForBoundaryFeature(feature.properties, metricsIndex);
      if (m.count > maxCount) maxCount = m.count;
    }

    const isSatellite = basemap === 'esri';
    const isDark = basemap === 'dark';

    const computeStyle = (feature?: BoundaryFeature): L.PathOptions => {
      const props = feature?.properties;
      if (!props) {
        return {
          color: isSatellite ? '#FFFFFF' : isDark ? '#88C588' : '#15532E',
          weight: 1,
          fillColor: isSatellite ? 'transparent' : '#EAF5EE',
          fillOpacity: isSatellite ? 0 : 0.12,
        };
      }
      const metric = getMetricForBoundaryFeature(props, metricsIndex);
      const isActiveArea = isFeatureActiveFilter(props, activeFilters);

      const baseFill = choroplethEnabled
        ? getChoroplethFill(metric.count, maxCount, basemap)
        : isSatellite
          ? { fillColor: 'transparent', fillOpacity: 0 }
          : { fillColor: '#459E51', fillOpacity: 0.08 };

      const borderColor = isSatellite
        ? isActiveArea
          ? '#FEF08A'
          : '#E2F5E8'
        : isDark
          ? isActiveArea
            ? '#86EFAC'
            : '#6BB87B'
          : isActiveArea
            ? '#124E2A'
            : '#1E6637';

      const activeOpacity = isSatellite
        ? Math.min(0.4, baseFill.fillOpacity + 0.08)
        : Math.min(0.68, baseFill.fillOpacity + 0.12);

      return {
        color: borderColor,
        weight: isActiveArea
          ? 2.6
          : boundaryLevel === 'ssk'
            ? 2.0
            : isSatellite
              ? 1.3
              : 1.15,
        opacity: isActiveArea ? 1 : isSatellite ? 0.9 : 0.78,
        fillColor: baseFill.fillColor,
        fillOpacity: isActiveArea ? activeOpacity : baseFill.fillOpacity,
      };
    };

    const geoJsonLayer = L.geoJSON(collection, {
      pane: 'boundaryPane',
      ...({ renderer: boundarySvgRendererRef.current ?? undefined } as object),
      style: (feature) => computeStyle(feature as BoundaryFeature | undefined),
      onEachFeature: (feature, layer) => {
        const props = (feature as BoundaryFeature).properties;
        const metric = getMetricForBoundaryFeature(props, metricsIndex);
        const tooltipHtml = buildBoundaryTooltipHtml(props, metric);

        layer.bindTooltip(tooltipHtml, {
          sticky: true,
          direction: 'auto',
          opacity: 0.97,
        });

        layer.on({
          mouseover: (e) => {
            const target = e.target as L.Path;
            const currentStyle = computeStyle(feature as BoundaryFeature);
            target.setStyle({
              color: isSatellite ? '#FEF08A' : '#124E2A',
              weight: 2.8,
              opacity: 1,
              fillOpacity: isSatellite
                ? Math.min(0.42, (currentStyle.fillOpacity ?? 0) + 0.12)
                : Math.min(0.72, (currentStyle.fillOpacity ?? 0.2) + 0.14),
            });
            if (typeof target.bringToFront === 'function') {
              target.bringToFront();
            }
          },
          mouseout: (e) => {
            geoJsonLayer.resetStyle(e.target);
          },
          click: (e) => {
            const target = e.target as L.Polygon;
            if (typeof target.getBounds === 'function') {
              const bounds = target.getBounds();
              if (bounds.isValid()) {
                skipNextAutoFitRef.current = true;
                fitBoundsWithinThailand(
                  map,
                  bounds,
                  {
                    padding: [36, 36],
                    maxZoom:
                      props.__level === 'district'
                        ? 12
                        : props.__level === 'province'
                          ? 10
                          : 8,
                  },
                  true
                );
              }
            }

            setSelectedRecord(null);
            onSelectBoundaryRef.current({
              level: props.__level,
              sskId: props.__sskId >= 1 && props.__sskId <= 6 ? props.__sskId : undefined,
              province: props.__provName || undefined,
              amphoe: props.__ampName || undefined,
            });
            rightPanelRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
          },
        });
      },
    });

    geoJsonLayer.addTo(map);
    boundaryLayerRef.current = geoJsonLayer;

    return () => {
      if (boundaryLayerRef.current === geoJsonLayer) {
        map.removeLayer(geoJsonLayer);
        boundaryLayerRef.current = null;
      }
    };
  }, [
    boundaryLevel,
    activeBoundaryLayerData,
    metricsIndex,
    choroplethEnabled,
    activeFilters,
    basemap,
  ]);

  // Cross-filtering: when user selects a Province / Amphoe / SSK from the Right Panel or Filter Bar,
  // fly/zoom the Leaflet map smoothly to the matching administrative boundary!
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !boundaryBundle) return;

    const hasArea =
      Boolean(activeFilters.amphoe) ||
      Boolean(activeFilters.province) ||
      activeFilters.sskIds.length > 0;
    if (!hasArea) {
      lastZoomedAreaKeyRef.current = '';
      return;
    }

    const hasDistrictGeo = Boolean(boundaryBundle.district.collection);
    const areaKey = `${activeFilters.sskIds.join(',')}|${activeFilters.province}|${activeFilters.amphoe}|${hasDistrictGeo ? '1' : '0'}`;
    if (areaKey === lastZoomedAreaKeyRef.current) return;

    // Skip if this filter update was just triggered by a direct map polygon click (already zoomed)
    if (skipNextAutoFitRef.current) {
      lastZoomedAreaKeyRef.current = areaKey;
      return;
    }

    let matchedFeatures: BoundaryFeature[] = [];
    let maxZoom = 9;

    if (activeFilters.amphoe) {
      if (!boundaryBundle.district.collection) {
        // Wait for lazy-loaded /data/th-districts.geojson to finish before zooming to the district polygon
        return;
      }
      const normAmp = normalizeAmphoeThaiName(activeFilters.amphoe);
      const normProv = normalizeProvinceThaiName(activeFilters.province);
      matchedFeatures = boundaryBundle.district.collection.features.filter(
        (f) =>
          f.properties.__ampName === normAmp &&
          (!normProv || f.properties.__provName === normProv)
      );
      maxZoom = 12;
    } else if (activeFilters.province && boundaryBundle.province.collection) {
      const normProv = normalizeProvinceThaiName(activeFilters.province);
      matchedFeatures = boundaryBundle.province.collection.features.filter(
        (f) => f.properties.__provName === normProv
      );
      maxZoom = 10;
    } else if (activeFilters.sskIds.length > 0 && boundaryBundle.ssk.collection) {
      matchedFeatures = boundaryBundle.ssk.collection.features.filter((f) =>
        activeFilters.sskIds.includes(f.properties.__sskId)
      );
      maxZoom = 8;
    }

    if (matchedFeatures.length > 0) {
      const tempLayer = L.geoJSON({
        type: 'FeatureCollection',
        features: matchedFeatures,
      } as GeoJSON.FeatureCollection);
      const bounds = tempLayer.getBounds();
      if (bounds.isValid()) {
        lastZoomedAreaKeyRef.current = areaKey;
        skipNextAutoFitRef.current = true;
        fitBoundsWithinThailand(map, bounds, { padding: [36, 36], maxZoom }, true);
      }
    }
  }, [
    activeFilters.sskIds,
    activeFilters.province,
    activeFilters.amphoe,
    boundaryBundle,
  ]);

  // Render Hotspot markers in dedicated hotspotPane (zIndex: 650) above boundaryPane (420)
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (markerLayerRef.current) {
      map.removeLayer(markerLayerRef.current);
      markerLayerRef.current = null;
    }

    const boundsLatLngs: [number, number][] = [];

    if (clusterEnabled) {
      const clusterGroup = new MarkerClusterGroup({
        chunkedLoading: true,
        chunkInterval: 100,
        chunkDelay: 20,
        maxClusterRadius: 46,
        spiderfyOnMaxZoom: true,
        showCoverageOnHover: false,
        clusterPane: 'hotspotPane',
      } as ConstructorParameters<typeof MarkerClusterGroup>[0]);

      const markers: L.Marker[] = [];
      for (const rec of records) {
        if (!Number.isFinite(rec.latitude) || !Number.isFinite(rec.longitude)) continue;
        boundsLatLngs.push([rec.latitude, rec.longitude]);
        const color = getMarkerColor(rec, colorMode);
        const isSelected = selectedRecord?.hotSpotId === rec.hotSpotId;

        const marker = L.marker([rec.latitude, rec.longitude], {
          icon: createPinIcon(color, isSelected),
          pane: 'hotspotPane',
          title: `${rec.hotSpotId} | ต.${rec.tambon} อ.${rec.amphoe} จ.${rec.province}`,
        });

        marker.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          setSelectedRecord(rec);
          rightPanelRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
        });

        marker.bindTooltip(
          `<div style="font-family:'IBM Plex Sans Thai',sans-serif;font-size:12px;color:#183526;">
            <strong>ต.${escapeHtml(rec.tambon)} อ.${escapeHtml(rec.amphoe)} จ.${escapeHtml(rec.province)}</strong><br/>
            ${escapeHtml(rec.landUse)} (${escapeHtml(rec.landUseCode)}) · FRP ${rec.frp.toFixed(2)} MW
          </div>`,
          { direction: 'top', offset: [0, -6] }
        );

        markers.push(marker);
      }

      clusterGroup.addLayers(markers);
      const asLayerGroup = clusterGroup as unknown as L.LayerGroup;
      asLayerGroup.addTo(map);
      markerLayerRef.current = asLayerGroup;
    } else {
      const layerGroup = L.layerGroup();
      const useCanvasCircles = records.length > 800;

      for (const rec of records) {
        if (!Number.isFinite(rec.latitude) || !Number.isFinite(rec.longitude)) continue;
        boundsLatLngs.push([rec.latitude, rec.longitude]);
        const color = getMarkerColor(rec, colorMode);
        const isSelected = selectedRecord?.hotSpotId === rec.hotSpotId;

        const layer: L.Layer = useCanvasCircles
          ? L.circleMarker([rec.latitude, rec.longitude], {
              pane: 'hotspotPane',
              radius: isSelected ? 7 : 4.5,
              color: '#ffffff',
              weight: isSelected ? 2 : 1,
              fillColor: color,
              fillOpacity: 0.9,
            })
          : L.marker([rec.latitude, rec.longitude], {
              icon: createPinIcon(color, isSelected),
              pane: 'hotspotPane',
              title: `${rec.hotSpotId} | ต.${rec.tambon} อ.${rec.amphoe} จ.${rec.province}`,
            });

        layer.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          setSelectedRecord(rec);
          rightPanelRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
        });

        layer.bindTooltip(
          `<div style="font-family:'IBM Plex Sans Thai',sans-serif;font-size:12px;color:#183526;">
            <strong>ต.${escapeHtml(rec.tambon)} อ.${escapeHtml(rec.amphoe)} จ.${escapeHtml(rec.province)}</strong><br/>
            ${escapeHtml(rec.landUse)} (${escapeHtml(rec.landUseCode)}) · FRP ${rec.frp.toFixed(2)} MW
          </div>`,
          { direction: 'top', offset: [0, -6] }
        );

        layerGroup.addLayer(layer);
      }

      layerGroup.addTo(map);
      markerLayerRef.current = layerGroup;
    }

    if (skipNextAutoFitRef.current) {
      skipNextAutoFitRef.current = false;
    } else if (autoFitBounds && boundsLatLngs.length > 0 && !focusedHotspotId) {
      const bounds = L.latLngBounds(boundsLatLngs);
      fitBoundsWithinThailand(map, bounds, { padding: [36, 36], maxZoom: 12 });
    }
  }, [
    records,
    colorMode,
    clusterEnabled,
    autoFitBounds,
    selectedRecord?.hotSpotId,
    focusedHotspotId,
  ]);

  // Handle focus from another tab (e.g. Top 10 FRP or Raw Table)
  useEffect(() => {
    if (!focusedHotspotId || !mapInstanceRef.current) return;
    const found = records.find((r) => r.hotSpotId === focusedHotspotId);
    if (found) {
      setSelectedRecord(found);
      mapInstanceRef.current.flyTo([found.latitude, found.longitude], 13, {
        duration: 0.7,
      });
      rightPanelRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    }
    onClearFocusedHotspot();
  }, [focusedHotspotId, records, onClearFocusedHotspot]);

  const handleFitBoundsNow = () => {
    const map = mapInstanceRef.current;
    if (!map) return;
    if (records.length > 0) {
      const pts = records.map((r): [number, number] => [r.latitude, r.longitude]);
      fitBoundsWithinThailand(map, L.latLngBounds(pts), { padding: [36, 36], maxZoom: 12 }, true);
      return;
    }
    if (boundaryLayerRef.current) {
      const b = boundaryLayerRef.current.getBounds();
      if (b.isValid()) {
        fitBoundsWithinThailand(map, b, { padding: [36, 36], maxZoom: 10 }, true);
        return;
      }
    }
    map.fitBounds(THAILAND_LAT_LNG_BOUNDS, { padding: [20, 20] });
  };

  const handleExportPng = async () => {
    if (!mapInstanceRef.current || !mapContainerRef.current) return;
    setIsExporting(true);
    try {
      await exportMapToPng({
        map: mapInstanceRef.current,
        mapContainer: mapContainerRef.current,
        records,
        colorMode,
        basemapLabel: BASEMAPS[basemap].label,
        dateRangeLabel: buildMapDateRangeLabel(records),
        lastSyncedAt,
      });
    } finally {
      setIsExporting(false);
    }
  };

  const handleResetSelection = () => {
    setSelectedRecord(null);
    onClearAreaSelection();
    const map = mapInstanceRef.current;
    if (map) {
      map.flyToBounds(THAILAND_LAT_LNG_BOUNDS, { padding: [20, 20], duration: 0.6 });
    }
  };

  const handleClickRightProvince = (province: string) => {
    setSelectedRecord(null);
    if (boundaryLevel === 'none') {
      setBoundaryLevel('province');
    }
    onQuickFilterProvince(province);
  };

  const handleClickRightSsk = (sskId: number) => {
    setSelectedRecord(null);
    onQuickFilterSsk(sskId);
  };

  const handleClickRightAmphoe = (province: string, amphoe: string) => {
    setSelectedRecord(null);
    if (boundaryLevel !== 'district') {
      setBoundaryLevel('district');
    }
    onQuickFilterAmphoe(province, amphoe);
  };

  const boundaryReady = activeBoundaryLayerData?.status === 'ready';

  // Reusable 4-Card KPI Summary Grid (used above map on Mobile, inside right panel on Desktop)
  const renderKpiGrid = (extraClassName: string) => (
    <div className={`grid grid-cols-2 gap-3 ${extraClassName}`}>
      {/* KPI 1: Total Hotspots */}
      <div
        data-testid="kpi-total"
        className="doae-card p-3.5 flex flex-col justify-between gap-1.5"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold text-[#52606D] leading-snug">
            จุดความร้อนรวม
          </span>
          <span className="w-7 h-7 rounded-lg bg-[#EAF5EE] text-[#1C4C2F] flex items-center justify-center shrink-0">
            <Sprout className="w-3.5 h-3.5" aria-hidden="true" />
          </span>
        </div>
        <div>
          <p className="font-display text-xl sm:text-2xl font-bold text-[#1C4C2F] tabular-nums leading-tight">
            {kpi.totalPoints.toLocaleString('th-TH')}
            <span className="text-xs font-medium text-[#52606D] ml-1">จุด</span>
          </p>
          <p className="text-[11px] text-[#52606D] tabular-nums mt-0.5 truncate">
            {kpi.uniqueDays} วัน · {kpi.provinceCount}/77 จังหวัด
          </p>
        </div>
      </div>

      {/* KPI 2: Share vs Total Dataset */}
      <div
        data-testid="kpi-share"
        className="doae-card p-3.5 flex flex-col justify-between gap-1.5"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold text-[#52606D] leading-snug">
            สัดส่วนเทียบทั้งหมด
          </span>
          <span className="w-7 h-7 rounded-lg bg-[#EAF5EE] text-[#347638] flex items-center justify-center shrink-0">
            <PieChartIcon className="w-3.5 h-3.5" aria-hidden="true" />
          </span>
        </div>
        <div>
          <p className="font-display text-xl sm:text-2xl font-bold text-[#347638] tabular-nums leading-tight">
            {shareOfTotalPct.toFixed(1)}%
          </p>
          <p className="text-[11px] text-[#52606D] tabular-nums mt-0.5 truncate">
            จากทั้งหมด {totalDatasetCount.toLocaleString('th-TH')} จุด
          </p>
        </div>
      </div>

      {/* KPI 3: FRP Mean / Max */}
      <div
        data-testid="kpi-frp"
        className="doae-card p-3.5 flex flex-col justify-between gap-1.5"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#52606D] leading-snug">
            <span>FRP เฉลี่ย / สูงสุด</span>
            <FrpHelpButton
              testId="frp-kpi-help-btn"
              popoverTestId="frp-kpi-help-popover"
            />
          </span>
          <span className="w-7 h-7 rounded-lg bg-[#FFF3EB] text-[#EA580C] flex items-center justify-center shrink-0">
            <Flame className="w-3.5 h-3.5" aria-hidden="true" />
          </span>
        </div>
        <div>
          <p className="font-display text-xl sm:text-2xl font-bold text-[#EA580C] tabular-nums leading-tight">
            {kpi.frpMean.toFixed(2)}
            <span className="text-xs font-medium text-[#52606D] ml-1">MW</span>
          </p>
          <p className="text-[11px] text-[#52606D] tabular-nums mt-0.5 truncate">
            สูงสุด <strong className="text-[#183526]">{kpi.frpMax.toFixed(2)} MW</strong>
          </p>
        </div>
      </div>

      {/* KPI 4: Primary Agricultural Land Use */}
      <div
        data-testid="kpi-top-landuse"
        className="doae-card p-3.5 flex flex-col justify-between gap-1.5"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold text-[#52606D] leading-snug">
            พื้นที่เกษตรหลักที่พบ
          </span>
          <span className="w-7 h-7 rounded-lg bg-[#EAF5EE] text-[#1C4C2F] flex items-center justify-center shrink-0">
            <Layers className="w-3.5 h-3.5" aria-hidden="true" />
          </span>
        </div>
        <div>
          <p className="font-display text-base sm:text-lg font-bold text-[#183526] truncate leading-tight">
            {topLandUse ? topLandUse.label : '-'}
          </p>
          <p className="text-[11px] text-[#52606D] tabular-nums mt-0.5 truncate">
            {topLandUse
              ? `${topLandUse.count.toLocaleString('th-TH')} จุด (${topLandUse.percentage.toFixed(1)}%)`
              : 'ไม่มีข้อมูล'}
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      {/* UTM CRS Sanity Check Warning Banner */}
      {invalidCrsPaths.length > 0 && (
        <div
          role="alert"
          data-testid="utm-crs-warning-banner"
          className="rounded-2xl border border-[#F59E0B]/60 bg-[#FFFBEB] px-4 py-3 text-[#92400E] shadow-xs flex items-start gap-3"
        >
          <span className="w-8 h-8 rounded-xl bg-[#FEF3C7] text-[#D97706] flex items-center justify-center shrink-0 mt-0.5">
            <AlertTriangle className="w-4 h-4" aria-hidden="true" />
          </span>
          <div className="min-w-0 text-xs sm:text-sm">
            <div className="font-display font-bold text-[#92400E]">
              {UTM_CRS_WARNING_MESSAGE}
            </div>
            <div className="text-[11px] text-[#B45309] mt-0.5 font-mono">
              ตรวจพบพิกัดนอกช่วง WGS 84 (|lng| &gt; 180 หรือ |lat| &gt; 90):{' '}
              {invalidCrsPaths.join(', ')}
            </div>
          </div>
        </div>
      )}

      {/* Map Controls Toolbar (paired right below Shared Global Filter Bar) */}
      <div className="doae-card px-3.5 py-2.5 space-y-2">
        <div className="flex flex-wrap xl:flex-nowrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 min-w-0">
            {/* Basemap Switcher */}
            <div className="flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-[#347638] shrink-0" aria-hidden="true" />
              <label htmlFor="map-basemap" className="text-[11px] font-semibold text-[#52606D] whitespace-nowrap">
                แผนที่ฐาน:
              </label>
              <select
                id="map-basemap"
                value={basemap}
                onChange={(e) => setBasemap(e.target.value as BasemapKey)}
                className="rounded-lg border border-[#DCE5DF] px-2 py-1 text-xs text-[#183526] bg-white focus:outline-none focus:ring-2 focus:ring-[#459E51]/30 max-w-[185px]"
              >
                <option value="esri">{BASEMAPS.esri.label}</option>
                <option value="positron">{BASEMAPS.positron.label}</option>
                <option value="dark">{BASEMAPS.dark.label}</option>
              </select>
            </div>

            {/* Administrative Boundary Layer Switcher */}
            <div className="flex items-center gap-1.5">
              <MapIcon className="w-3.5 h-3.5 text-[#347638] shrink-0" aria-hidden="true" />
              <label htmlFor="map-boundary" className="text-[11px] font-semibold text-[#52606D] whitespace-nowrap">
                ขอบเขต:
              </label>
              <select
                id="map-boundary"
                value={boundaryLevel}
                onChange={(e) => setBoundaryLevel(e.target.value as BoundaryLevel)}
                className="rounded-lg border border-[#DCE5DF] px-2 py-1 text-xs text-[#183526] bg-white focus:outline-none focus:ring-2 focus:ring-[#459E51]/30"
              >
                <option value="none">ปิดขอบเขต</option>
                <option value="ssk">เขต สสก. 1–6</option>
                <option value="province">ขอบเขตจังหวัด</option>
                <option value="district">ขอบเขตอำเภอ</option>
              </select>
            </div>

            {/* Color By Selector */}
            <div className="flex items-center gap-1.5">
              <label htmlFor="map-colormode" className="text-[11px] font-semibold text-[#52606D] whitespace-nowrap">
                สีหมุด:
              </label>
              <select
                id="map-colormode"
                value={colorMode}
                onChange={(e) => setColorMode(e.target.value as MapColorMode)}
                className="rounded-lg border border-[#DCE5DF] px-2 py-1 text-xs text-[#183526] bg-white focus:outline-none focus:ring-2 focus:ring-[#459E51]/30"
              >
                <option value="landuse">การใช้ที่ดิน</option>
                <option value="ssk">เขต สสก. 1–6</option>
                <option value="frp">ระดับความร้อน FRP</option>
              </select>
            </div>

            {/* Choropleth Toggle */}
            {boundaryLevel !== 'none' && (
              <label className="inline-flex items-center gap-1 text-xs font-medium text-[#334155] cursor-pointer select-none whitespace-nowrap">
                <input
                  type="checkbox"
                  checked={choroplethEnabled}
                  onChange={(e) => setChoroplethEnabled(e.target.checked)}
                  className="rounded border-[#C8DBC9] accent-[#347638]"
                />
                <span>ระบายสี Choropleth</span>
              </label>
            )}

            {/* Cluster Toggle */}
            <label className="inline-flex items-center gap-1 text-xs font-medium text-[#334155] cursor-pointer select-none whitespace-nowrap">
              <input
                type="checkbox"
                checked={clusterEnabled}
                onChange={(e) => setClusterEnabled(e.target.checked)}
                className="rounded border-[#C8DBC9] accent-[#347638]"
              />
              <span>จัดกลุ่มหมุด (Cluster)</span>
            </label>

            {/* Auto Fit Bounds Toggle */}
            <label className="inline-flex items-center gap-1 text-xs font-medium text-[#334155] cursor-pointer select-none whitespace-nowrap">
              <input
                type="checkbox"
                checked={autoFitBounds}
                onChange={(e) => setAutoFitBounds(e.target.checked)}
                className="rounded border-[#C8DBC9] accent-[#347638]"
              />
              <span>Fit Bounds</span>
            </label>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleFitBoundsNow}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-[#DCE5DF] text-[#183526] hover:bg-[#EAF5EE] cursor-pointer whitespace-nowrap"
            >
              <LocateFixed className="w-3.5 h-3.5 text-[#347638]" />
              <span>ปรับมุมมองพอดีจุด</span>
            </button>

            <button
              type="button"
              onClick={handleExportPng}
              disabled={isExporting}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[#124E2A] text-white hover:bg-[#15532E] disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isExporting ? 'กำลังสร้าง PNG...' : 'Export Map PNG'}</span>
            </button>
          </div>
        </div>

        {/* Lazy-load indicator when fetching /data/th-districts.geojson on demand */}
        {districtLoading && boundaryLevel === 'district' && (
          <div
            data-testid="district-lazy-loading"
            className="flex items-center gap-2 rounded-xl bg-[#F4F9F6] border border-[#DCE8E0] px-3 py-2 text-[11px] text-[#183526]"
          >
            <Loader2 className="w-3.5 h-3.5 text-[#347638] animate-spin shrink-0" aria-hidden="true" />
            <span>กำลังโหลดข้อมูลขอบเขตระดับอำเภอ (/data/th-districts.geojson)...</span>
          </div>
        )}

        {/* Non-blocking status note if selected GeoJSON file is missing */}
        {!boundaryLoading &&
          !districtLoading &&
          boundaryLevel !== 'none' &&
          activeBoundaryLayerData?.status === 'missing' && (
            <div className="flex items-center gap-2 rounded-xl bg-[#F4F9F6] border border-[#DCE8E0] px-3 py-2 text-[11px] text-[#3B5244]">
              <Info className="w-3.5 h-3.5 text-[#347638] shrink-0" aria-hidden="true" />
              <span>
                ยังไม่พบไฟล์ขอบเขต{' '}
                <code className="font-mono font-semibold text-[#124E2A]">
                  public{activeBoundaryLayerData.path}
                </code>{' '}
                — กรุณาวางไฟล์ GeoJSON พิกัด WGS 84 (EPSG:4326) ในโฟลเดอร์{' '}
                <code className="font-mono">public/data/</code>
              </span>
            </div>
          )}

        {!boundaryLoading &&
          !districtLoading &&
          boundaryLevel !== 'none' &&
          activeBoundaryLayerData?.status === 'error' && (
            <div className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-[11px] text-red-800">
              <AlertTriangle className="w-3.5 h-3.5 text-red-600 shrink-0" aria-hidden="true" />
              <span>{activeBoundaryLayerData.errorMessage}</span>
            </div>
          )}
      </div>

      {/* Mobile-only KPI Summary Strip: Filter -> KPI -> Map -> Details/Charts */}
      <div className="lg:hidden">{renderKpiGrid('')}</div>

      {/* Split-View Main Workspace: Left 7-col Sticky Map | Right 5-col Scrollable Overview & Detail */}
      <div
        data-testid="split-view-workspace"
        className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start"
      >
        {/* LEFT COLUMN (7/12): Sticky Full-Height Interactive Map */}
        <section
          aria-label="แผนที่พิกัดจุดความร้อน"
          className="lg:col-span-7 lg:sticky lg:top-[128px] doae-card overflow-hidden relative isolate"
        >
          <div
            ref={mapContainerRef}
            data-testid="leaflet-map-container"
            className="w-full h-[400px] lg:h-[calc(100vh-220px)] lg:min-h-[520px]"
          />

          {/* Compact Floating Legend */}
          <div
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            onDoubleClick={(e) => e.stopPropagation()}
            onWheel={(e) => e.stopPropagation()}
            className="absolute bottom-3 left-3 z-[700] bg-white/95 backdrop-blur-xs rounded-xl border border-[#E2E8E4] shadow-sm px-3 py-2.5 max-w-[245px]"
          >
            <div className="flex items-center justify-between gap-1.5 font-display text-[11px] font-bold text-[#124E2A] mb-1.5">
              <span>
                {colorMode === 'landuse'
                  ? 'การใช้ที่ดิน (หมุดพิกัด)'
                  : colorMode === 'ssk'
                    ? 'เขต สสก. 1–6 (หมุดพิกัด)'
                    : 'ระดับ FRP MW (หมุดพิกัด)'}
              </span>
              {colorMode === 'frp' && (
                <FrpHelpButton
                  testId="frp-legend-help-btn"
                  popoverTestId="frp-legend-help-popover"
                />
              )}
            </div>
            <div className="space-y-1">
              {legendItems.map((item) => (
                <div
                  key={item.label}
                  className="flex items-center gap-1.5 text-[11px] text-[#334155]"
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0 border border-white shadow-xs"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="truncate">{item.label}</span>
                </div>
              ))}
            </div>

            {boundaryReady && choroplethEnabled && (
              <div className="mt-2 pt-2 border-t border-[#E6EEE9]">
                <div className="font-display text-[10px] font-bold text-[#124E2A] mb-1">
                  ความหนาแน่นขอบเขตพื้นที่
                </div>
                <div className="flex items-center gap-1 text-[10px] text-[#52606D]">
                  <span>น้อย</span>
                  <span className="h-2 flex-1 rounded-sm bg-[#EAF5EE] border border-[#D4E4D9]" />
                  <span className="h-2 flex-1 rounded-sm bg-[#A7DFB0]" />
                  <span className="h-2 flex-1 rounded-sm bg-[#459E51]" />
                  <span className="h-2 flex-1 rounded-sm bg-[#F59E0B]" />
                  <span className="h-2 flex-1 rounded-sm bg-[#EA580C]" />
                  <span>มาก</span>
                </div>
              </div>
            )}
          </div>

          <div className="absolute top-3 right-3 z-[700] bg-white/95 rounded-full border border-[#E2E8E4] shadow-sm px-3 py-1.5 text-[11px] sm:text-xs font-semibold text-[#124E2A] tabular-nums max-w-[calc(100%-64px)] truncate">
            แสดง {records.length.toLocaleString('th-TH')} จุดพิกัด ·{' '}
            {boundaryReady ? 'คลิกพื้นที่หรือหมุดเพื่อดูรายละเอียด' : 'คลิกหมุดเพื่อตรวจสอบ'}
          </div>
        </section>

        {/* RIGHT COLUMN (5/12): Scrollable Overview KPIs + Selected Detail + Compact Cross-Filter Charts */}
        <aside
          ref={rightPanelRef}
          aria-label="ภาพรวมข้อมูลและรายละเอียดพื้นที่ที่เลือก"
          data-testid="split-view-right-panel"
          className="lg:col-span-5 lg:max-h-[calc(100vh-220px)] lg:overflow-y-auto lg:pr-1 space-y-3.5"
        >
          {/* 1A. Selected Hotspot Pin Detail Card (highest priority at top of right column) */}
          {selectedRecord && (
            <div
              data-testid="selected-hotspot-card"
              aria-label="รายละเอียดจุดความร้อนที่เลือก"
              className="doae-card overflow-hidden border-[#347638]/50 ring-1 ring-[#347638]/20"
            >
              <div
                className="text-white px-4 py-3 flex items-start justify-between gap-2"
                style={{
                  background: 'linear-gradient(135deg, #124E2A 0%, #15532E 52%, #226A3B 100%)',
                }}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[11px] text-[#88C588] font-semibold">
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{selectedRecord.sskName}</span>
                  </div>
                  <h3 className="font-display text-sm sm:text-base font-bold mt-0.5 truncate">
                    ต.{selectedRecord.tambon} อ.{selectedRecord.amphoe} จ.{selectedRecord.province}
                  </h3>
                  <div className="text-[11px] text-[#E8F5EC]/90 font-mono truncate mt-0.5">
                    HotSpotID: {selectedRecord.hotSpotId}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedRecord(null)}
                  aria-label="ปิดรายละเอียดจุดความร้อน"
                  className="p-1 rounded-lg hover:bg-white/15 cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-3.5 space-y-3 text-xs">
                <dl className="grid grid-cols-2 gap-2.5">
                  <div>
                    <dt className="text-[11px] text-[#52606D]">วันที่ / เวลาไทย</dt>
                    <dd className="font-semibold text-[#183526] tabular-nums">
                      {formatThaiDateShort(selectedRecord.dateBE)}{' '}
                      {formatThaiTime(selectedRecord.thaiTime)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-[#52606D]">ค่าความร้อน FRP</dt>
                    <dd className="font-display font-bold text-[#EA580C] tabular-nums">
                      {selectedRecord.frp.toFixed(2)} MW
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-[#52606D]">การใช้ที่ดิน</dt>
                    <dd className="font-semibold text-[#347638]">
                      {selectedRecord.landUse} ({selectedRecord.landUseCode})
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-[#52606D]">พื้นที่รับผิดชอบ</dt>
                    <dd className="font-medium text-[#183526] truncate">
                      [{selectedRecord.respCode}] {selectedRecord.respArea}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-[#52606D]">พิกัด Lat / Lng</dt>
                    <dd className="font-mono text-[11px] text-[#334155] tabular-nums">
                      {selectedRecord.latitude.toFixed(5)}, {selectedRecord.longitude.toFixed(5)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-[#52606D]">ดาวเทียม / ความเชื่อมั่น</dt>
                    <dd className="font-medium text-[#183526]">
                      {selectedRecord.satellite} · {selectedRecord.confidence}
                    </dd>
                  </div>
                </dl>

                <div className="pt-2 border-t border-[#EDF2EF] flex items-center justify-between gap-2 text-[11px] text-[#52606D]">
                  <span className="truncate">
                    หมู่บ้านใกล้เคียง:{' '}
                    <strong className="text-[#183526]">
                      {selectedRecord.nearVillage || 'ไม่ระบุ'}
                    </strong>{' '}
                    {selectedRecord.distanceKm !== null
                      ? `(${selectedRecord.distanceKm} กม. ทิศ ${selectedRecord.direction || '-'})`
                      : ''}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <a
                    href={selectedRecord.googleMapLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#347638] hover:bg-[#2a622e] text-white text-xs font-semibold transition-colors"
                  >
                    <span>เปิดใน Google Maps</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={handleResetSelection}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[#DCE5DF] text-[#183526] hover:bg-[#EAF5EE] text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-[#347638]" />
                    <span>ล้างการเลือก / กลับภาพรวม</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 1B. Selected Area Summary Card (when a SSK / Province / Amphoe is selected) */}
          {!selectedRecord && selectedAreaSummary && (
            <div
              data-testid="selected-area-card"
              className="doae-card overflow-hidden border-[#347638]/50 ring-1 ring-[#347638]/20"
            >
              <div
                className="text-white px-4 py-3 flex items-start justify-between gap-2"
                style={{
                  background: 'linear-gradient(135deg, #124E2A 0%, #15532E 52%, #226A3B 100%)',
                }}
              >
                <div className="min-w-0">
                  <div className="text-[11px] text-[#88C588] font-semibold">
                    รายละเอียดพื้นที่ที่เลือก
                  </div>
                  <h3 className="font-display text-base font-bold mt-0.5 truncate">
                    {selectedAreaSummary.title}
                  </h3>
                  {selectedAreaSummary.subtitle && (
                    <p className="text-[11px] text-[#E8F5EC]/90 truncate">
                      {selectedAreaSummary.subtitle}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleResetSelection}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-[11px] font-semibold cursor-pointer whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>ล้างการเลือก / กลับภาพรวม</span>
                </button>
              </div>

              <div className="p-3.5 grid grid-cols-2 gap-2.5 text-xs">
                <div className="p-2.5 rounded-xl bg-[#F8FAF9] border border-[#E6EEE9]">
                  <div className="text-[11px] text-[#52606D]">จุดความร้อนในพื้นที่</div>
                  <div className="font-display text-base font-bold text-[#1C4C2F] tabular-nums mt-0.5">
                    {records.length.toLocaleString('th-TH')} จุด{' '}
                    <span className="text-[11px] font-medium text-[#347638]">
                      ({shareOfTotalPct.toFixed(1)}%)
                    </span>
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-[#FFF8F3] border border-[#FDE2CE]">
                  <div className="text-[11px] text-[#52606D]">FRP รวม / เฉลี่ย</div>
                  <div className="font-display text-sm font-bold text-[#EA580C] tabular-nums mt-0.5">
                    {selectedAreaSummary.totalFrp.toFixed(1)} / {kpi.frpMean.toFixed(2)} MW
                  </div>
                </div>
                {(selectedAreaSummary.raiText || selectedAreaSummary.kmText) && (
                  <div className="col-span-2 px-2.5 py-2 rounded-xl bg-[#F4F9F6] border border-[#DCE8E0] flex flex-wrap items-center justify-between gap-1 text-[11px]">
                    <span className="text-[#52606D]">ขนาดพื้นที่ทางปกครอง:</span>
                    <span className="font-semibold text-[#183526] tabular-nums">
                      {[
                        selectedAreaSummary.raiText,
                        selectedAreaSummary.kmText ? `(${selectedAreaSummary.kmText})` : null,
                      ]
                        .filter(Boolean)
                        .join(' ')}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 2. Desktop KPI Cards (hidden on mobile because mobile shows KPI above Map) */}
          {renderKpiGrid('hidden lg:grid')}

          {/* Empty state if filters yield 0 records */}
          {records.length === 0 ? (
            <div className="doae-card p-6 text-center space-y-2">
              <p className="font-display text-sm font-bold text-[#183526]">
                ไม่พบจุดความร้อนในพื้นที่หรือเงื่อนไขที่เลือก
              </p>
              <p className="text-xs text-[#52606D]">
                คลิกพื้นที่อื่นบนแผนที่ หรือกดปุ่มด้านล่างเพื่อกลับสู่ภาพรวมทั้งประเทศ
              </p>
              <button
                type="button"
                onClick={handleResetSelection}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#124E2A] text-white text-xs font-semibold hover:bg-[#15532E] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>ล้างการเลือก / กลับภาพรวม</span>
              </button>
            </div>
          ) : (
            <>
              {/* 3. Top 5 Provinces (or Top 5 Amphoes when a province is selected) */}
              <div className="doae-card p-4 space-y-3">
                <div className="flex items-baseline justify-between gap-2">
                  <div>
                    <h2 className="font-display text-sm font-bold text-[#183526]">
                      {activeFilters.province
                        ? `Top 5 อำเภอสูงสุด · จ.${activeFilters.province}`
                        : 'Top 5 จังหวัดที่พบจุดความร้อนสูงสุด'}
                    </h2>
                    <p className="text-[11px] text-[#52606D] mt-0.5">
                      คลิกรายการเพื่อกรองและซูมแผนที่ไปยังพื้นที่ทันที
                    </p>
                  </div>
                  {activeFilters.province && (
                    <button
                      type="button"
                      onClick={handleResetSelection}
                      className="text-[11px] font-semibold text-[#347638] hover:underline cursor-pointer whitespace-nowrap"
                    >
                      ดูทุกจังหวัด
                    </button>
                  )}
                </div>

                {activeFilters.province ? (
                  <div className="space-y-2">
                    {topAmphoes.map((item, idx) => {
                      const isActiveAmp =
                        normalizeAmphoeThaiName(activeFilters.amphoe) ===
                        normalizeAmphoeThaiName(item.amphoe);
                      const maxVal = topAmphoes[0]?.count || 1;
                      const widthPct = Math.max(8, (item.count / maxVal) * 100);
                      return (
                        <button
                          key={`${item.province}-${item.amphoe}`}
                          type="button"
                          onClick={() => handleClickRightAmphoe(item.province, item.amphoe)}
                          className={`w-full text-left p-2 rounded-xl border transition-colors cursor-pointer ${
                            isActiveAmp
                              ? 'bg-[#EAF5EE] border-[#347638]'
                              : 'bg-[#F8FAF9] border-[#E8EFEA] hover:bg-[#EFF6F1]'
                          }`}
                        >
                          <div className="flex items-center justify-between text-xs gap-2">
                            <span className="font-semibold text-[#183526] truncate">
                              {idx + 1}. อ.{item.amphoe}
                            </span>
                            <span className="font-display font-bold text-[#124E2A] tabular-nums shrink-0">
                              {item.count.toLocaleString('th-TH')} จุด{' '}
                              <span className="text-[11px] font-normal text-[#52606D]">
                                ({item.percentage.toFixed(1)}%)
                              </span>
                            </span>
                          </div>
                          <div className="mt-1.5 h-1.5 w-full rounded-full bg-[#E2ECE5] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[#347638]"
                              style={{ width: `${widthPct}%` }}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {topProvinces.map((item, idx) => {
                      const maxVal = topProvinces[0]?.count || 1;
                      const widthPct = Math.max(8, (item.count / maxVal) * 100);
                      return (
                        <button
                          key={item.province}
                          type="button"
                          onClick={() => handleClickRightProvince(item.province)}
                          className="w-full text-left p-2 rounded-xl bg-[#F8FAF9] border border-[#E8EFEA] hover:bg-[#EAF5EE] hover:border-[#BFE0C9] transition-colors cursor-pointer"
                        >
                          <div className="flex items-center justify-between text-xs gap-2">
                            <span className="font-semibold text-[#183526] truncate">
                              {idx + 1}. จ.{item.province}{' '}
                              <span className="text-[10px] font-medium text-[#347638] ml-1">
                                ({item.sskShortName})
                              </span>
                            </span>
                            <span className="font-display font-bold text-[#124E2A] tabular-nums shrink-0">
                              {item.count.toLocaleString('th-TH')} จุด{' '}
                              <span className="text-[11px] font-normal text-[#52606D]">
                                ({item.percentage.toFixed(1)}%)
                              </span>
                            </span>
                          </div>
                          <div className="mt-1.5 h-1.5 w-full rounded-full bg-[#E2ECE5] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[#15532E]"
                              style={{ width: `${widthPct}%` }}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* 4. Compact SSK 1-6 Comparison BarChart (Click to filter & zoom map) */}
              <div className="doae-card p-4">
                <div className="mb-2.5">
                  <h2 className="font-display text-sm font-bold text-[#183526]">
                    เปรียบเทียบตามเขต สสก. 1–6
                  </h2>
                  <p className="text-[11px] text-[#52606D]">
                    คลิกแท่งกราฟเพื่อซูมแผนที่และไฮไลต์เขต สสก.
                  </p>
                </div>
                <div className="h-[170px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={sskData}
                      margin={{ top: 6, right: 8, left: -18, bottom: 2 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8E4" />
                      <XAxis
                        dataKey="shortName"
                        tick={{ fontSize: 11, fill: '#183526', fontWeight: 500 }}
                      />
                      <YAxis
                        tick={{ fontSize: 10, fill: '#52606D' }}
                        allowDecimals={false}
                      />
                      <Tooltip
                        formatter={(value, _name, item) => {
                          const num = Number(value ?? 0);
                          const p = item?.payload as
                            | { percentage?: number; name?: string }
                            | undefined;
                          return [
                            `${num.toLocaleString('th-TH')} จุด (${(p?.percentage ?? 0).toFixed(1)}%)`,
                            p?.name ?? '',
                          ];
                        }}
                        contentStyle={{
                          borderRadius: '10px',
                          borderColor: '#E2E8E4',
                          fontSize: '11px',
                        }}
                      />
                      <Bar
                        dataKey="count"
                        radius={[5, 5, 0, 0]}
                        maxBarSize={36}
                        cursor="pointer"
                        onClick={(entry) => {
                          const payload = (entry as { payload?: { id?: number } })?.payload;
                          if (payload && typeof payload.id === 'number') {
                            handleClickRightSsk(payload.id);
                          }
                        }}
                      >
                        {sskData.map((item) => (
                          <Cell
                            key={item.id}
                            fill={item.color}
                            opacity={
                              activeFilters.sskIds.length === 0 ||
                              activeFilters.sskIds.includes(item.id)
                                ? 1
                                : 0.35
                            }
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* 5. Compact Land-Use Proportion Stacked Bar + Clickable Breakdown */}
              <div className="doae-card p-4 space-y-3" data-testid="landuse-stacked-card">
                <div>
                  <h2 className="font-display text-sm font-bold text-[#183526]">
                    สัดส่วนการใช้ที่ดินภาคเกษตร
                  </h2>
                  <p className="text-[11px] text-[#52606D]">
                    คลิกประเภทพื้นที่เพื่อกรองทั้งแผนที่และกราฟ
                  </p>
                </div>

                <div
                  role="group"
                  aria-label="แถบสัดส่วนร้อยละการใช้ที่ดิน"
                  className="h-6 w-full rounded-full bg-[#EDF2EF] overflow-hidden flex shadow-inner"
                >
                  {stackedLandUseItems.map((item) => {
                    if (item.count <= 0) return null;
                    const isSelected = activeFilters.landUseCode === item.code;
                    const isLightFill = item.code === 'A202' || item.code === 'O000';
                    return (
                      <button
                        key={item.code}
                        type="button"
                        onClick={() => onQuickFilterLandUse(item.code)}
                        title={`${item.label} (${item.code}): ${item.count.toLocaleString('th-TH')} จุด (${item.percentage.toFixed(1)}%)`}
                        style={{
                          width: `${item.percentage}%`,
                          backgroundColor: item.color,
                        }}
                        className={`h-full flex items-center justify-center text-[10px] font-display font-bold tabular-nums cursor-pointer hover:opacity-90 ${
                          isLightFill ? 'text-[#183526]' : 'text-white'
                        } ${isSelected ? 'ring-2 ring-inset ring-[#124E2A]' : ''}`}
                      >
                        {item.percentage >= 10 ? `${item.percentage.toFixed(0)}%` : ''}
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-1.5">
                  {stackedLandUseItems.map((item) => {
                    const isSelected = activeFilters.landUseCode === item.code;
                    return (
                      <button
                        key={item.code}
                        type="button"
                        onClick={() => onQuickFilterLandUse(item.code)}
                        aria-pressed={isSelected}
                        className={`w-full flex items-center justify-between text-xs px-2.5 py-1.5 rounded-xl border transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#EAF5EE] border-[#347638]'
                            : 'bg-[#F8FAF9] border-[#E8EFEA] hover:bg-[#EFF6F1]'
                        }`}
                      >
                        <span className="flex items-center gap-2 text-[#183526] truncate">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: item.color }}
                          />
                          <span className="truncate font-medium">
                            {item.label}{' '}
                            <span className="text-[10px] font-mono text-[#52606D]">
                              ({item.code})
                            </span>
                          </span>
                        </span>
                        <span className="font-display font-bold text-[#183526] tabular-nums shrink-0 ml-2">
                          {item.count.toLocaleString('th-TH')}{' '}
                          <span className="text-[11px] font-medium text-[#347638]">
                            ({item.percentage.toFixed(1)}%)
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 6. Compact Daily Trend + Avg FRP */}
              <div className="doae-card p-4">
                <div className="mb-2">
                  <h2 className="font-display text-sm font-bold text-[#183526]">
                    แนวโน้มรายวัน &amp; ค่า FRP เฉลี่ย
                  </h2>
                  <p className="text-[11px] text-[#52606D] tabular-nums">
                    {formatThaiDateShort(kpi.minDateBE)} – {formatThaiDateShort(kpi.maxDateBE)}
                  </p>
                </div>
                <div className="h-[165px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart
                      data={dailySeries}
                      margin={{ top: 6, right: 6, left: -20, bottom: 2 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8E4" />
                      <XAxis
                        dataKey="dateBE"
                        tickFormatter={formatThaiDateShortNoYear}
                        tick={{ fontSize: 10, fill: '#52606D' }}
                        interval="preserveStartEnd"
                      />
                      <YAxis
                        yAxisId="left"
                        tick={{ fontSize: 10, fill: '#52606D' }}
                        allowDecimals={false}
                      />
                      <YAxis
                        yAxisId="right"
                        orientation="right"
                        tick={{ fontSize: 10, fill: '#EA580C' }}
                        width={36}
                      />
                      <Tooltip
                        labelFormatter={(label) => formatThaiDateShort(String(label))}
                        formatter={(value, name) => {
                          const num = Number(value ?? 0);
                          return name === 'count'
                            ? [`${num.toLocaleString('th-TH')} จุด`, 'จำนวนจุด']
                            : [`${num.toFixed(2)} MW`, 'FRP เฉลี่ย'];
                        }}
                        contentStyle={{
                          borderRadius: '10px',
                          borderColor: '#E2E8E4',
                          fontSize: '11px',
                        }}
                      />
                      <Bar
                        yAxisId="left"
                        dataKey="count"
                        fill="#347638"
                        radius={[4, 4, 0, 0]}
                        maxBarSize={18}
                      />
                      <Line
                        yAxisId="right"
                        type="monotone"
                        dataKey="avgFrp"
                        stroke="#EA580C"
                        strokeWidth={2}
                        dot={false}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
