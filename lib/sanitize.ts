/**
 * Input sanitization untuk XSS prevention.
 * Strip HTML tags + encode special chars.
 */

export function sanitizeString(input: string | null | undefined): string {
  if (!input) return '';
  return input
    .trim()
    .replace(/<[^>]*>/g, '') // strip HTML tags
    .replace(/[<>"'&]/g, (char) => {
      // encode special chars
      const map: Record<string, string> = {
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#x27;',
        '&': '&amp;',
      };
      return map[char] || char;
    });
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
