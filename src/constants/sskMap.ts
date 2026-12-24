export interface SskOffice {
  id: number;
  code: string;
  shortName: string;
  name: string;
  hq: string;
  color: string;
  provinces: string[];
}

export const SSK_OFFICES: SskOffice[] = [
  {
    id: 1,
    code: 'SSK1',
    shortName: 'สสก.1',
    name: 'สสก.1 ชัยนาท',
    hq: 'ชัยนาท',
    color: '#15532E',
    provinces: [
      'กรุงเทพมหานคร',
      'ชัยนาท',
      'นนทบุรี',
      'ปทุมธานี',
      'พระนครศรีอยุธยา',
      'ลพบุรี',
      'สระบุรี',
      'สิงห์บุรี',
      'อ่างทอง',
    ],
  },
  {
    id: 2,
    code: 'SSK2',
    shortName: 'สสก.2',
    name: 'สสก.2 ราชบุรี',
    hq: 'ราชบุรี',
    color: '#347638',
    provinces: [
      'กาญจนบุรี',
      'นครปฐม',
      'ประจวบคีรีขันธ์',
      'เพชรบุรี',
      'ราชบุรี',
      'สมุทรสงคราม',
      'สมุทรสาคร',
      'สุพรรณบุรี',
    ],
  },
  {
    id: 3,
    code: 'SSK3',
    shortName: 'สสก.3',
    name: 'สสก.3 ระยอง',
    hq: 'ระยอง',
    color: '#459E51',
    provinces: [
      'จันทบุรี',
      'ฉะเชิงเทรา',
      'ชลบุรี',
      'ตราด',
      'นครนายก',
      'ปราจีนบุรี',
      'ระยอง',
      'สมุทรปราการ',
      'สระแก้ว',
    ],
  },
  {
    id: 4,
    code: 'SSK4',
    shortName: 'สสก.4',
    name: 'สสก.4 ขอนแก่น',
    hq: 'ขอนแก่น',
    color: '#56C1AF',
    provinces: [
      'กาฬสินธุ์',
      'ขอนแก่น',
      'ชัยภูมิ',
      'นครพนม',
      'นครราชสีมา',
      'บึงกาฬ',
      'บุรีรัมย์',
      'มหาสารคาม',
      'มุกดาหาร',
      'ยโสธร',
      'ร้อยเอ็ด',
      'เลย',
      'ศรีสะเกษ',
      'สกลนคร',
      'สุรินทร์',
      'หนองคาย',
      'หนองบัวลำภู',
      'อำนาจเจริญ',
      'อุดรธานี',
      'อุบลราชธานี',
    ],
  },
  {
    id: 5,
    code: 'SSK5',
    shortName: 'สสก.5',
    name: 'สสก.5 สงขลา',
    hq: 'สงขลา',
    color: '#B07C3C',
    provinces: [
      'กระบี่',
      'ชุมพร',
      'ตรัง',
      'นครศรีธรรมราช',
      'นราธิวาส',
      'ปัตตานี',
      'พังงา',
      'พัทลุง',
      'ภูเก็ต',
      'ยะลา',
      'ระนอง',
      'สงขลา',
      'สตูล',
      'สุราษฎร์ธานี',
    ],
  },
  {
    id: 6,
    code: 'SSK6',
    shortName: 'สสก.6',
    name: 'สสก.6 เชียงใหม่',
    hq: 'เชียงใหม่',
    color: '#EA580C',
    provinces: [
      'กำแพงเพชร',
      'เชียงราย',
      'เชียงใหม่',
      'ตาก',
      'นครสวรรค์',
      'น่าน',
      'พะเยา',
      'พิจิตร',
      'พิษณุโลก',
      'เพชรบูรณ์',
      'แพร่',
      'แม่ฮ่องสอน',
      'ลำปาง',
      'ลำพูน',
      'สุโขทัย',
      'อุตรดิตถ์',
      'อุทัยธานี',
    ],
  },
];

const PROVINCE_TO_SSK_MAP = new Map<string, SskOffice>();
for (const office of SSK_OFFICES) {
  for (const province of office.provinces) {
    PROVINCE_TO_SSK_MAP.set(province.trim(), office);
  }
}

export const UNKNOWN_SSK: SskOffice = {
  id: 0,
  code: 'OTHER',
  shortName: 'ไม่ระบุ',
  name: 'ไม่ระบุเขต สสก.',
  hq: '-',
  color: '#64748B',
  provinces: [],
};

export function normalizeProvinceName(raw: string): string {
  return (raw || '').trim().replace(/^จ\.|^จังหวัด/, '').trim();
}

export function getSskByProvince(province: string): SskOffice {
  const normalized = normalizeProvinceName(province);
  return PROVINCE_TO_SSK_MAP.get(normalized) ?? UNKNOWN_SSK;
}

export function getSskById(id: number): SskOffice {
  return SSK_OFFICES.find((s) => s.id === id) ?? UNKNOWN_SSK;
}

export type AgriLandUseCode =
  | 'A101'
  | 'A999'
  | 'A202'
  | 'A203'
  | 'O000'
  | 'F000';

export const ALLOWED_AGRI_LAND_USE_CODES: readonly AgriLandUseCode[] = [
  'A101',
  'A999',
  'A202',
  'A203',
  'O000',
  'F000',
];

const ALLOWED_AGRI_LAND_USE_SET = new Set<string>(ALLOWED_AGRI_LAND_USE_CODES);

export interface LandUseMeta {
  code: AgriLandUseCode;
  label: string;
  color: string;
}

export const LAND_USE_CATALOG: LandUseMeta[] = [
  { code: 'A101', label: 'นาข้าว', color: '#347638' },
  { code: 'A999', label: 'เกษตรอื่น ๆ', color: '#56C1AF' },
  { code: 'A202', label: 'ข้าวโพดและไร่หมุนเวียน', color: '#F4D55E' },
  { code: 'A203', label: 'อ้อย', color: '#EA580C' },
  { code: 'O000', label: 'อื่น ๆ', color: '#B8B8B8' },
  { code: 'F000', label: 'พื้นที่ป่า', color: '#14532D' },
];

export function isAllowedAgriLandUseCode(
  code: string | undefined | null
): code is AgriLandUseCode {
  if (!code) return false;
  return ALLOWED_AGRI_LAND_USE_SET.has(code.trim().toUpperCase());
}

/**
 * Checks whether a hotspot record belongs to the agricultural responsibility area
 * (column AH รหัสรับผิดชอบ = "5" or column AI พื้นที่รับผิดชอบ = "พื้นที่เกษตร").
 */
export function isAgriRespArea(
  respCode: string | undefined | null,
  respArea: string | undefined | null
): boolean {
  const code = (respCode ?? '').trim();
  const area = (respArea ?? '').trim();
  if (code === '5') return true;
  if (area === 'พื้นที่เกษตร' || area.includes('พื้นที่เกษตร')) return true;
  return false;
}

/**
 * Normalizes a raw land-use code/label to one of the 6 allowed classes within the
 * agricultural responsibility area (A101, A999, A202, A203, O000, F000).
 */
export function normalizeAgriLandUseCode(
  rawCode: string | undefined,
  rawLabel?: string
): AgriLandUseCode | null {
  const code = (rawCode ?? '').trim().toUpperCase();
  if (code) {
    return isAllowedAgriLandUseCode(code) ? code : null;
  }

  const label = (rawLabel ?? '').trim();
  if (!label) return null;

  if (label.includes('นาข้าว')) return 'A101';
  if (label.includes('ข้าวโพด') || label.includes('ไร่หมุนเวียน')) return 'A202';
  if (label.includes('อ้อย')) return 'A203';
  if (label.includes('เกษตรอื่น')) return 'A999';
  if (label === 'อื่น ๆ' || label === 'อื่นๆ') return 'O000';
  if (label.includes('พื้นที่ป่า') || label.includes('ป่า')) return 'F000';

  return null;
}

const LAND_USE_COLOR_FALLBACK = '#64748B';

export function getLandUseColor(code: string): string {
  const norm = code.trim().toUpperCase();
  const found = LAND_USE_CATALOG.find((item) => item.code === norm);
  return found ? found.color : LAND_USE_COLOR_FALLBACK;
}

export function getLandUseDisplayLabel(code: string, rawLabel?: string): string {
  const norm = code.trim().toUpperCase();
  const found = LAND_USE_CATALOG.find((item) => item.code === norm);
  if (found) return found.label;
  return (rawLabel || '').trim() || code || 'ไม่ระบุ';
}

