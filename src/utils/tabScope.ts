import {
  LAND_USE_CATALOG,
  SSK_OFFICES,
} from '../constants/sskMap';
import {
  INITIAL_FILTER_STATE,
  type FilterState,
  type HotspotRecord,
} from '../types/hotspot';
import { isLowConfidenceValue } from './analytics';

export interface Top10ScopeFilter {
  sskIds: number[];
  landUseCode: string;
  hideLowConfidence: boolean;
}

export const INITIAL_TOP10_SCOPE_FILTER: Top10ScopeFilter = {
  sskIds: [],
  landUseCode: '',
  hideLowConfidence: false,
};

export interface Top10ScopeResult {
  preLowConfRecords: HotspotRecord[];
  scopedRecords: HotspotRecord[];
  lowConfidenceCount: number;
  scopeLabel: string;
  hasActiveScope: boolean;
}

export interface Top10MapDeepLinkPayload {
  province: string;
  startDate: string;
  endDate: string;
  landUseCode: string;
  hideLowConfidence: boolean;
}

/**
 * Filter full dataset records using ONLY Tab 2's 3 independent compact scope controls:
 * 1) SSK 1-6 multi-select
 * 2) Land-use type (all 6 types in agricultural responsibility area)
 * 3) Hide low confidence toggle
 */
export function filterTop10Records(
  records: HotspotRecord[],
  scope: Top10ScopeFilter
): Top10ScopeResult {
  const sskSet = scope.sskIds.length > 0 ? new Set(scope.sskIds) : null;
  const landUseCode = scope.landUseCode.trim();

  const preLowConfRecords = records.filter((r) => {
    if (sskSet && !sskSet.has(r.sskId)) return false;
    if (landUseCode && r.landUseCode !== landUseCode) return false;
    return true;
  });

  let lowConfidenceCount = 0;
  for (const r of preLowConfRecords) {
    if (isLowConfidenceValue(r.confidence)) {
      lowConfidenceCount += 1;
    }
  }

  const scopedRecords = scope.hideLowConfidence
    ? preLowConfRecords.filter((r) => !isLowConfidenceValue(r.confidence))
    : preLowConfRecords;

  const sskText =
    scope.sskIds.length === 0
      ? 'ทั้งประเทศ'
      : [...scope.sskIds]
          .sort((a, b) => a - b)
          .map(
            (id) => SSK_OFFICES.find((s) => s.id === id)?.shortName ?? `สสก.${id}`
          )
          .join(', ');

  const parts: string[] = [sskText];
  if (landUseCode) {
    const luMeta = LAND_USE_CATALOG.find((c) => c.code === landUseCode);
    parts.push(luMeta ? `${luMeta.label} (${luMeta.code})` : landUseCode);
  }
  if (scope.hideLowConfidence) {
    parts.push('ซ่อนความเชื่อมั่นต่ำ');
  }

  return {
    preLowConfRecords,
    scopedRecords,
    lowConfidenceCount,
    scopeLabel: parts.join(' · '),
    hasActiveScope:
      scope.sskIds.length > 0 ||
      Boolean(landUseCode) ||
      scope.hideLowConfidence,
  };
}

/**
 * Build a clean Tab 1 GlobalFilterBar state when deep-linking from Tab 2 ("ดูบนแผนที่พิกัด").
 * Activates "กำหนดช่วงวัน" with Range A's exact start/end BE dates, selects the province,
 * clears conflicting period/amphoe/search filters, and carries over Tab 2's landUseCode & hideLowConfidence.
 */
export function buildDeepLinkMapFilter(
  payload: Top10MapDeepLinkPayload
): FilterState {
  return {
    ...INITIAL_FILTER_STATE,
    province: payload.province.trim(),
    startDate: payload.startDate.trim(),
    endDate: payload.endDate.trim(),
    yearBE: '',
    monthBE: '',
    sskIds: [],
    amphoe: '',
    tambonQuery: '',
    landUseCode: payload.landUseCode.trim(),
    hideLowConfidence: Boolean(payload.hideLowConfidence),
  };
}
