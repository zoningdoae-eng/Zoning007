import {
  SSK_OFFICES,
  getSskById,
  normalizeProvinceName,
  type SskOffice,
} from '../constants/sskMap';

export interface ProvincePickerOption {
  province: string;
  sskId: number;
  sskShortName: string;
  sskName: string;
  countA: number;
}

export interface ProvincePickerGroup {
  sskId: number;
  sskShortName: string;
  sskName: string;
  options: ProvincePickerOption[];
}

/**
 * Returns the SSK offices included in the current selection (all 6 when empty).
 */
export function getActiveSskOffices(sskIds: number[]): SskOffice[] {
  if (!sskIds || sskIds.length === 0) {
    return SSK_OFFICES;
  }
  const idSet = new Set(sskIds);
  const matched = SSK_OFFICES.filter((office) => idSet.has(office.id));
  return matched.length > 0 ? matched : SSK_OFFICES;
}

/**
 * Returns the list of allowed province names for the currently selected SSK IDs.
 */
export function getAllowedProvincesForSskIds(sskIds: number[]): string[] {
  return getActiveSskOffices(sskIds).flatMap((office) => office.provinces);
}

/**
 * Formats an accurate Thai label reflecting the active SSK scope and province count:
 * - [] -> "เลือกจังหวัด (77 จังหวัด)"
 * - [1] -> "เลือกจังหวัดใน สสก.1 (9 จังหวัด)"
 * - [1, 4] -> "เลือกจังหวัดใน สสก.1, สสก.4 (29 จังหวัด)"
 */
export function formatProvincePickerLabel(sskIds: number[]): string {
  const offices = getActiveSskOffices(sskIds);
  const totalProvinces = offices.reduce(
    (sum, office) => sum + office.provinces.length,
    0
  );

  if (!sskIds || sskIds.length === 0 || offices.length === SSK_OFFICES.length) {
    return `เลือกจังหวัด (${totalProvinces} จังหวัด)`;
  }

  if (offices.length === 1) {
    return `เลือกจังหวัดใน ${offices[0].shortName} (${totalProvinces} จังหวัด)`;
  }

  const joined = offices.map((o) => o.shortName).join(', ');
  return `เลือกจังหวัดใน ${joined} (${totalProvinces} จังหวัด)`;
}

function compareProvinceOptions(
  a: ProvincePickerOption,
  b: ProvincePickerOption
): number {
  if (b.countA !== a.countA) return b.countA - a.countA;
  return a.province.localeCompare(b.province, 'th');
}

/**
 * Builds grouped province options filtered by SSK IDs and optional Thai search query.
 * Within each group, provinces are sorted by Range A hotspot count descending,
 * then alphabetically in Thai (ก–ฮ) for ties (including 0-hotspot provinces).
 */
export function buildProvincePickerGroups(
  sskIds: number[],
  rangeACountByProvince: ReadonlyMap<string, number>,
  searchQuery = ''
): ProvincePickerGroup[] {
  const offices = getActiveSskOffices(sskIds);
  const q = searchQuery.trim().replace(/^จ\.|^จังหวัด/, '').trim();

  const groups: ProvincePickerGroup[] = [];
  for (const office of offices) {
    const options: ProvincePickerOption[] = [];
    for (const province of office.provinces) {
      if (q && !province.includes(q) && !office.name.includes(q)) {
        continue;
      }
      options.push({
        province,
        sskId: office.id,
        sskShortName: office.shortName,
        sskName: office.name,
        countA: rangeACountByProvince.get(province) ?? 0,
      });
    }
    if (options.length > 0) {
      options.sort(compareProvinceOptions);
      groups.push({
        sskId: office.id,
        sskShortName: office.shortName,
        sskName: office.name,
        options,
      });
    }
  }
  return groups;
}

/**
 * Ensures the selected province always belongs to the active SSK scope.
 * If the currently selected province is empty or outside the newly selected SSK(s),
 * automatically returns the province with the highest Range A hotspot count in that scope
 * (breaking ties alphabetically in Thai ก–ฮ).
 */
export function resolveSelectedProvinceForSsk(
  currentProvince: string,
  sskIds: number[],
  rangeACountByProvince: ReadonlyMap<string, number>
): string {
  const allowed = getAllowedProvincesForSskIds(sskIds);
  if (allowed.length === 0) return '';

  const normalized = normalizeProvinceName(currentProvince);
  if (normalized && allowed.includes(normalized)) {
    return normalized;
  }

  let bestProvince = allowed[0];
  let bestCount = rangeACountByProvince.get(bestProvince) ?? 0;

  for (let i = 1; i < allowed.length; i++) {
    const candidate = allowed[i];
    const count = rangeACountByProvince.get(candidate) ?? 0;
    if (
      count > bestCount ||
      (count === bestCount && candidate.localeCompare(bestProvince, 'th') < 0)
    ) {
      bestProvince = candidate;
      bestCount = count;
    }
  }

  return bestProvince;
}

/**
 * Returns the concise SSK display label for a single-select dropdown value.
 */
export function getSskSelectValue(sskIds: number[]): string {
  if (!sskIds || sskIds.length === 0) return 'all';
  if (sskIds.length === 1) return String(sskIds[0]);
  return 'multi';
}

export function getSskShortSummary(sskIds: number[]): string {
  if (!sskIds || sskIds.length === 0) return 'ทุกเขต (สสก. 1–6)';
  return sskIds.map((id) => getSskById(id).shortName).join(', ');
}
