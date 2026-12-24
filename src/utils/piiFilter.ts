const SENSITIVE_PII_PATTERNS: RegExp[] = [
  /บัตรประชาชน/i,
  /เลขประจำตัวประชาชน/i,
  /เลขบัตร/i,
  /citizen.?id/i,
  /national.?id/i,
  /id.?card/i,
  /passport/i,
  /เบอร์โทร/i,
  /โทรศัพท์/i,
  /มือถือ/i,
  /phone/i,
  /mobile/i,
  /\btel\b/i,
  /อีเมล/i,
  /e[-_]?mail/i,
  /line.?id/i,
  /ที่อยู่ส่วนตัว/i,
  /บ้านเลขที่/i,
  /ชื่อ.?สกุล/i,
  /ชื่อเจ้าของ/i,
  /farmer.?name/i,
  /owner.?name/i,
];

/**
 * Checks whether a column header represents sensitive personally identifiable information (PII)
 * that must be automatically hidden from the UI and excluded from exports.
 */
export function isSensitivePiiColumn(header: string): boolean {
  const trimmed = (header || '').trim();
  if (!trimmed) return false;
  return SENSITIVE_PII_PATTERNS.some((pattern) => pattern.test(trimmed));
}

export function detectSensitivePiiColumns(headers: string[]): string[] {
  return headers.filter((h) => isSensitivePiiColumn(h));
}

export function sanitizeRowForExport<T extends Record<string, unknown>>(row: T): Record<string, unknown> {
  const safe: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(row)) {
    if (!isSensitivePiiColumn(key)) {
      safe[key] = value;
    }
  }
  return safe;
}
