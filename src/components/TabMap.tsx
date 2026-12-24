import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { MarkerClusterGroup } from 'leaflet.markercluster';
import {
  AlertTriangle,
  Download,
  ExternalLink,
  Info,
  Layers,
  Loader2,
  LocateFixed,
  Map as MapIcon,
  MapPin,
  X,
} from 'lucide-react';
import { getSskById } from '../constants/sskMap';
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
import { formatThaiDateShort, formatThaiTime } from '../utils/dateThai';
import {
  buildMapDateRangeLabel,
  exportMapToPng,
  getLegendItems,
  getMarkerColor,
  type MapColorMode,
} from '../utils/mapExportCanvas';

export interface BoundarySelection {
  level: Exclude<BoundaryLevel, 'none'>;
  sskId?: number;
  province?: string;
  amphoe?: string;
}

interface TabMapProps {
  records: HotspotRecord[];
  isActive: boolean;
  focusedHotspotId: string | null;
  lastSyncedAt: string;
  activeFilters?: FilterState;
  onClearFocusedHotspot: () => void;
  onSelectBoundary?: (selection: BoundarySelection) => void;
}

type BasemapKey = 'esri' | 'positron' | 'dark';

const THAILAND_LAT_LNG_BOUNDS = L.latLngBounds([5.0, 96.5], [21.0, 106.5]);

function fitBoundsWithinThailand(
  map: L.Map,
  target: L.LatLngBounds,
  options?: L.FitBoundsOptions
): void {
  if (!target.isValid()) {
    map.fitBounds(THAILAND_LAT_LNG_BOUNDS, { padding: [20, 20], ...options });
    return;
  }
  const clamped = L.latLngBounds(
    clampRectToThailand(
      target.getSouth(),
      target.getWest(),
      target.getNorth(),
      target.getEast()
    )
  );
  map.fitBounds(clamped, options);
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
  positron: {
    label: 'แผนที่สว่าง (Positron / Light Gray)',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    overlayUrl:
      'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri — Light Gray Canvas',
  },
  esri: {
    label: 'Esri World Imagery (ภาพถ่ายดาวเทียม)',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    overlayUrl:
      'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri World Imagery',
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
    if (ratio <= 0.25) return { fillColor: '#86EFAC', fillOpacity: 0.25 };
    if (ratio <= 0.5) return { fillColor: '#459E51', fillOpacity: 0.28 };
    if (ratio <= 0.75) return { fillColor: '#F59E0B', fillOpacity: 0.32 };
    return { fillColor: '#EA580C', fillOpacity: 0.35 };
  }
  if (ratio <= 0.25) return { fillColor: '#A7DFB0', fillOpacity: 0.38 };
  if (ratio <= 0.5) return { fillColor: '#459E51', fillOpacity: 0.44 };
  if (ratio <= 0.75) return { fillColor: '#F59E0B', fillOpacity: 0.48 };
  return { fillColor: '#EA580C', fillOpacity: 0.54 };
}

function isFeatureActiveFilter(
  props: BoundaryFeatureProps,
  filters?: FilterState
): boolean {
  if (!filters) return false;
  if (props.__level === 'ssk') {
    return (
      filters.sskIds.length > 0 && filters.sskIds.includes(props.__sskId)
    );
  }
  if (props.__level === 'province') {
    if (!filters.province) return false;
    return (
      normalizeProvinceThaiName(filters.province) === props.__provName &&
      props.__provName !== ''
    );
  }
  if (props.__level === 'district') {
    if (!filters.amphoe) return false;
    const ampMatches =
      normalizeAmphoeThaiName(filters.amphoe) === props.__ampName &&
      props.__ampName !== '';
    if (!ampMatches) return false;
    if (filters.province) {
      return (
        normalizeProvinceThaiName(filters.province) === props.__provName
      );
    }
    return true;
  }
  return false;
}

function buildBoundaryTooltipHtml(
  props: BoundaryFeatureProps,
  metric: BoundaryMetric
): string {
  const title = escapeHtml(props.__displayName);
  const sskOffice = props.__sskId >= 1 && props.__sskId <= 6 ? getSskById(props.__sskId) : null;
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

export function TabMap({
  records,
  isActive,
  focusedHotspotId,
  lastSyncedAt,
  activeFilters,
  onClearFocusedHotspot,
  onSelectBoundary,
}: TabMapProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.LayerGroup | null>(null);
  const boundaryLayerRef = useRef<L.GeoJSON | null>(null);
  const boundarySvgRendererRef = useRef<L.SVG | null>(null);
  const markerLayerRef = useRef<L.LayerGroup | null>(null);
  const skipNextAutoFitRef = useRef(false);
  const onSelectBoundaryRef = useRef(onSelectBoundary);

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

  const legendItems = useMemo(() => getLegendItems(colorMode), [colorMode]);
  const metricsIndex = useMemo(
    () => buildBoundaryMetricsIndex(records),
    [records]
  );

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

  // Ensure invalidateSize() when switching to Map tab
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
      // Use dedicated SVG renderer in boundaryPane so polygons stay cleanly below hotspotPane (650)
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
                fitBoundsWithinThailand(map, bounds, {
                  padding: [36, 36],
                  maxZoom:
                    props.__level === 'district'
                      ? 12
                      : props.__level === 'province'
                        ? 10
                        : 8,
                });
              }
            }

            onSelectBoundaryRef.current?.({
              level: props.__level,
              sskId: props.__sskId >= 1 && props.__sskId <= 6 ? props.__sskId : undefined,
              province: props.__provName || undefined,
              amphoe: props.__ampName || undefined,
            });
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

  // Render Hotspot markers in dedicated hotspotPane (zIndex: 650) above boundaryPane (420)
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (markerLayerRef.current) {
      map.removeLayer(markerLayerRef.current);
      markerLayerRef.current = null;
    }

    const layerGroup: L.LayerGroup = clusterEnabled
      ? (new MarkerClusterGroup({
          chunkedLoading: true,
          maxClusterRadius: 46,
          spiderfyOnMaxZoom: true,
          showCoverageOnHover: false,
          clusterPane: 'hotspotPane',
        } as ConstructorParameters<typeof MarkerClusterGroup>[0]) as unknown as L.LayerGroup)
      : L.layerGroup();

    const boundsLatLngs: [number, number][] = [];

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
      });

      marker.bindTooltip(
        `<div style="font-family:'IBM Plex Sans Thai',sans-serif;font-size:12px;color:#183526;">
          <strong>ต.${escapeHtml(rec.tambon)} อ.${escapeHtml(rec.amphoe)} จ.${escapeHtml(rec.province)}</strong><br/>
          ${escapeHtml(rec.landUse)} (${escapeHtml(rec.landUseCode)}) · FRP ${rec.frp.toFixed(2)} MW
        </div>`,
        { direction: 'top', offset: [0, -6] }
      );

      layerGroup.addLayer(marker);
    }

    layerGroup.addTo(map);
    markerLayerRef.current = layerGroup;

    if (skipNextAutoFitRef.current) {
      skipNextAutoFitRef.current = false;
    } else if (autoFitBounds && boundsLatLngs.length > 0 && !focusedHotspotId) {
      const bounds = L.latLngBounds(boundsLatLngs);
      fitBoundsWithinThailand(map, bounds, { padding: [36, 36], maxZoom: 12 });
    }
  }, [records, colorMode, clusterEnabled, autoFitBounds, selectedRecord?.hotSpotId, focusedHotspotId]);

  // Handle focus from another tab (e.g. Top 10 FRP or Raw Table)
  useEffect(() => {
    if (!focusedHotspotId || !mapInstanceRef.current) return;
    const found = records.find((r) => r.hotSpotId === focusedHotspotId);
    if (found) {
      setSelectedRecord(found);
      mapInstanceRef.current.setView([found.latitude, found.longitude], 13, {
        animate: true,
      });
    }
    onClearFocusedHotspot();
  }, [focusedHotspotId, records, onClearFocusedHotspot]);

  const handleFitBoundsNow = () => {
    const map = mapInstanceRef.current;
    if (!map) return;
    if (records.length > 0) {
      const pts = records.map((r): [number, number] => [r.latitude, r.longitude]);
      fitBoundsWithinThailand(map, L.latLngBounds(pts), { padding: [36, 36], maxZoom: 12 });
      return;
    }
    if (boundaryLayerRef.current) {
      const b = boundaryLayerRef.current.getBounds();
      if (b.isValid()) {
        fitBoundsWithinThailand(map, b, { padding: [36, 36], maxZoom: 10 });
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

  const boundaryReady = activeBoundaryLayerData?.status === 'ready';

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

      {/* Map Controls Toolbar */}
      <div className="doae-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            {/* Basemap Switcher */}
            <div className="flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-[#347638]" aria-hidden="true" />
              <label htmlFor="map-basemap" className="text-xs font-semibold text-[#52606D]">
                แผนที่ฐาน:
              </label>
              <select
                id="map-basemap"
                value={basemap}
                onChange={(e) => setBasemap(e.target.value as BasemapKey)}
                className="rounded-xl border border-[#DCE5DF] px-2.5 py-1.5 text-xs text-[#183526] bg-white focus:outline-none focus:ring-2 focus:ring-[#459E51]/30"
              >
                <option value="esri">{BASEMAPS.esri.label}</option>
                <option value="positron">{BASEMAPS.positron.label}</option>
                <option value="dark">{BASEMAPS.dark.label}</option>
              </select>
            </div>

            {/* Administrative Boundary Layer Switcher */}
            <div className="flex items-center gap-1.5">
              <MapIcon className="w-4 h-4 text-[#347638]" aria-hidden="true" />
              <label htmlFor="map-boundary" className="text-xs font-semibold text-[#52606D]">
                ขอบเขตพื้นที่:
              </label>
              <select
                id="map-boundary"
                value={boundaryLevel}
                onChange={(e) => setBoundaryLevel(e.target.value as BoundaryLevel)}
                className="rounded-xl border border-[#DCE5DF] px-2.5 py-1.5 text-xs text-[#183526] bg-white focus:outline-none focus:ring-2 focus:ring-[#459E51]/30"
              >
                <option value="none">ปิดขอบเขต</option>
                <option value="ssk">เขต สสก. 1–6</option>
                <option value="province">ขอบเขตจังหวัด</option>
                <option value="district">ขอบเขตอำเภอ</option>
              </select>
            </div>

            {/* Color By Selector */}
            <div className="flex items-center gap-1.5">
              <label htmlFor="map-colormode" className="text-xs font-semibold text-[#52606D]">
                สีหมุดแยกตาม:
              </label>
              <select
                id="map-colormode"
                value={colorMode}
                onChange={(e) => setColorMode(e.target.value as MapColorMode)}
                className="rounded-xl border border-[#DCE5DF] px-2.5 py-1.5 text-xs text-[#183526] bg-white focus:outline-none focus:ring-2 focus:ring-[#459E51]/30"
              >
                <option value="landuse">การใช้ที่ดิน</option>
                <option value="ssk">เขต สสก. 1–6</option>
                <option value="frp">ระดับความร้อน FRP</option>
              </select>
            </div>

            {/* Choropleth Toggle */}
            {boundaryLevel !== 'none' && (
              <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#334155] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={choroplethEnabled}
                  onChange={(e) => setChoroplethEnabled(e.target.checked)}
                  className="rounded border-[#C8DBC9] accent-[#347638]"
                />
                <span>ระบายสีตามจำนวนจุด (Choropleth)</span>
              </label>
            )}

            {/* Cluster Toggle */}
            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#334155] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={clusterEnabled}
                onChange={(e) => setClusterEnabled(e.target.checked)}
                className="rounded border-[#C8DBC9] accent-[#347638]"
              />
              <span>จัดกลุ่มหมุด (Cluster)</span>
            </label>

            {/* Auto Fit Bounds Toggle */}
            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#334155] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={autoFitBounds}
                onChange={(e) => setAutoFitBounds(e.target.checked)}
                className="rounded border-[#C8DBC9] accent-[#347638]"
              />
              <span>Fit Bounds อัตโนมัติ</span>
            </label>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleFitBoundsNow}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border border-[#DCE5DF] text-[#183526] hover:bg-[#EAF5EE] cursor-pointer whitespace-nowrap"
            >
              <LocateFixed className="w-3.5 h-3.5 text-[#347638]" />
              <span>ปรับมุมมองพอดีจุด</span>
            </button>

            <button
              type="button"
              onClick={handleExportPng}
              disabled={isExporting}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-[#124E2A] text-white hover:bg-[#15532E] disabled:opacity-60 cursor-pointer whitespace-nowrap"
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

        {/* Non-blocking status note if selected GeoJSON file is not yet placed in public/data/ */}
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
                <code className="font-mono">public/data/</code> (ที่แปลงจาก{' '}
                <code className="font-mono">Admin_province</code> /{' '}
                <code className="font-mono">Admin_amphoe</code>) เพื่อแสดงขอบเขตพื้นที่อัตโนมัติ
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

      {/* Map Viewport + Click-to-Inspect Side Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div
          className={`${
            selectedRecord ? 'lg:col-span-8' : 'lg:col-span-12'
          } doae-card overflow-hidden relative isolate`}
        >
          <div
            ref={mapContainerRef}
            data-testid="leaflet-map-container"
            className="w-full h-[560px]"
          />

          {/* Compact Floating Legend */}
          <div className="absolute bottom-3 left-3 z-[700] bg-white/95 backdrop-blur-xs rounded-xl border border-[#E2E8E4] shadow-sm px-3 py-2.5 max-w-[245px]">
            <div className="font-display text-[11px] font-bold text-[#124E2A] mb-1.5">
              {colorMode === 'landuse'
                ? 'การใช้ที่ดิน (หมุดพิกัด)'
                : colorMode === 'ssk'
                  ? 'เขต สสก. 1–6 (หมุดพิกัด)'
                  : 'ระดับ FRP MW (หมุดพิกัด)'}
            </div>
            <div className="space-y-1">
              {legendItems.map((item) => (
                <div key={item.label} className="flex items-center gap-1.5 text-[11px] text-[#334155]">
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

          <div className="absolute top-3 right-3 z-[700] bg-white/95 rounded-full border border-[#E2E8E4] shadow-sm px-3.5 py-1.5 text-xs font-semibold text-[#124E2A] tabular-nums">
            แสดง {records.length.toLocaleString('th-TH')} จุดพิกัด ·{' '}
            {boundaryReady
              ? 'คลิกหมุดเพื่อดูรายละเอียด หรือคลิกพื้นที่เพื่อกรอง'
              : 'คลิกหมุดเพื่อตรวจสอบ'}
          </div>
        </div>

        {/* Click-to-Inspect Detail Drawer */}
        {selectedRecord && (
          <aside
            aria-label="รายละเอียดจุดความร้อนที่เลือก"
            className="lg:col-span-4 doae-card flex flex-col max-h-[560px] overflow-hidden"
          >
            <div
              className="text-white px-4 py-3.5 flex items-start justify-between gap-2"
              style={{
                background: 'linear-gradient(135deg, #124E2A 0%, #15532E 52%, #226A3B 100%)',
              }}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs text-[#88C588] font-medium">
                  <MapPin className="w-3.5 h-3.5" />
                  <span>{selectedRecord.sskName}</span>
                </div>
                <h3 className="font-display text-base font-bold mt-0.5 truncate">
                  ต.{selectedRecord.tambon} อ.{selectedRecord.amphoe}
                </h3>
                <p className="text-xs text-[#E8F5EC]">จ.{selectedRecord.province}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRecord(null)}
                aria-label="ปิดแผงรายละเอียดจุดพิกัด"
                className="p-1 rounded-lg hover:bg-white/15 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-3 text-xs flex-1">
              <div className="p-2.5 rounded-xl bg-[#F8FAF9] border border-[#E2E8E4]">
                <div className="text-[11px] text-[#52606D]">HotSpotID</div>
                <div className="font-mono font-semibold text-[#183526] break-all">
                  {selectedRecord.hotSpotId}
                </div>
              </div>

              <dl className="grid grid-cols-2 gap-2.5">
                <div>
                  <dt className="text-[#52606D]">วันที่ / เวลาไทย</dt>
                  <dd className="font-semibold text-[#183526] tabular-nums">
                    {formatThaiDateShort(selectedRecord.dateBE)}{' '}
                    {formatThaiTime(selectedRecord.thaiTime)}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#52606D]">ACQ_DATE (UTC)</dt>
                  <dd className="font-mono text-[#334155] tabular-nums">
                    {selectedRecord.acqDate} ({selectedRecord.acqTime})
                  </dd>
                </div>
                <div>
                  <dt className="text-[#52606D]">การใช้ที่ดิน</dt>
                  <dd className="font-semibold text-[#347638]">
                    {selectedRecord.landUse} ({selectedRecord.landUseCode})
                  </dd>
                </div>
                <div>
                  <dt className="text-[#52606D]">พื้นที่รับผิดชอบ</dt>
                  <dd className="font-medium text-[#183526]">
                    [{selectedRecord.respCode}] {selectedRecord.respArea}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#52606D]">ค่าความร้อน FRP</dt>
                  <dd className="font-display font-bold text-[#EA580C] tabular-nums">
                    {selectedRecord.frp.toFixed(2)} MW
                  </dd>
                </div>
                <div>
                  <dt className="text-[#52606D]">CONFIDENCE / F_ALARM</dt>
                  <dd className="font-semibold text-[#183526]">
                    {selectedRecord.confidence} · Alarm: {selectedRecord.fAlarm}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#52606D]">BRIGHT_TI4 / TI5</dt>
                  <dd className="font-mono text-[#183526] tabular-nums">
                    {selectedRecord.brightTi4.toFixed(2)}K /{' '}
                    {selectedRecord.brightTi5.toFixed(2)}K
                  </dd>
                </div>
                <div>
                  <dt className="text-[#52606D]">ดาวเทียม / เซนเซอร์</dt>
                  <dd className="font-medium text-[#183526]">
                    {selectedRecord.satellite} / {selectedRecord.instrument}
                  </dd>
                </div>
              </dl>

              <div className="pt-2 border-t border-[#EDF2EF] space-y-1.5">
                <div className="font-display font-bold text-[#124E2A]">พิกัดภูมิศาสตร์ &amp; UTM</div>
                <div className="font-mono text-[11px] text-[#334155] tabular-nums">
                  Lat / Lng: {selectedRecord.latitude.toFixed(5)},{' '}
                  {selectedRecord.longitude.toFixed(5)}
                </div>
                <div className="font-mono text-[11px] text-[#334155] tabular-nums">
                  UTM Zone {selectedRecord.utmZone}: E {selectedRecord.utmEast} / N{' '}
                  {selectedRecord.utmNorth}
                </div>
              </div>

              <div className="pt-2 border-t border-[#EDF2EF] space-y-1">
                <div className="font-display font-bold text-[#124E2A]">หมู่บ้านใกล้เคียง</div>
                <div className="text-[#183526] font-medium">
                  {selectedRecord.nearVillage || 'ไม่ระบุชื่อหมู่บ้าน'}
                </div>
                <div className="text-[#334155] tabular-nums">
                  ระยะห่าง:{' '}
                  {selectedRecord.distanceKm !== null
                    ? `${selectedRecord.distanceKm} กม.`
                    : '-'}{' '}
                  · ทิศ: {selectedRecord.direction || '-'}{' '}
                  {selectedRecord.angleDeg !== null ? `(${selectedRecord.angleDeg}°)` : ''}
                </div>
                <div className="text-[#52606D]">
                  ต.{selectedRecord.villageTambon || '-'} อ.
                  {selectedRecord.villageAmphoe || '-'} จ.
                  {selectedRecord.villageProvince || '-'}
                </div>
              </div>
            </div>

            <div className="p-3.5 border-t border-[#E8EFEA]">
              <a
                href={selectedRecord.googleMapLink}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#347638] hover:bg-[#2a622e] text-white text-xs font-semibold transition-colors"
              >
                <span>เปิดพิกัดใน Google Maps</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
