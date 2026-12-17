/**
 * Remove HTML tags from untrusted text; output encoders handle HTML escaping.
 */

export function sanitizeString(input: string | null | undefined): string {
  if (!input) return '';
  return input.trim().replace(/<[^>]*>/g, '');
}

export function sanitizeObject<T extends Record<string, any>>(obj: T): T {
  const result: any = {};
  for (const [key, value] of Object.entries(obj)) {
    if (typeof value === 'string') {
      result[key] = sanitizeString(value);
    } else if (value && typeof value === 'object' && !Array.isArray(value)) {
      result[key] = sanitizeObject(value);
    } else {
      result[key] = value;
    }
  }
  return result;
}

/**
 * Validate numeric constraints.
 */
export function validatePositive(value: number, fieldName: string): void {
  if (value < 0) {
    throw new Error(`${fieldName} tidak boleh negatif`);
  }
}

export function validateRange(
  value: number,
  min: number,
  max: number,
  fieldName: string
): void {
  if (value < min || value > max) {
    throw new Error(`${fieldName} harus antara ${min} dan ${max}`);
  }
}
