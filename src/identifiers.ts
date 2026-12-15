// Country-specific IBAN lengths (ISO 13616)
const IBAN_LENGTHS: Record<string, number> = {
  AD: 24, AE: 23, AL: 28, AT: 20, AZ: 28, BA: 20, BE: 16, BG: 22,
  BH: 22, BR: 29, BY: 28, CH: 21, CR: 22, CY: 28, CZ: 24, DE: 22,
  DK: 18, DO: 28, EE: 20, ES: 24, FI: 18, FO: 18, FR: 27, GB: 22,
  GE: 22, GI: 23, GL: 18, GR: 27, GT: 28, HR: 21, HU: 28, IE: 22,
  IL: 23, IQ: 23, IS: 26, IT: 27, JO: 30, KW: 30, KZ: 20, LB: 28,
  LC: 32, LI: 21, LT: 20, LU: 20, LV: 21, MC: 27, MD: 24, ME: 22,
  MK: 19, MR: 27, MT: 31, MU: 30, NL: 18, NO: 15, PK: 24, PL: 28,
  PS: 29, PT: 25, QA: 29, RO: 24, RS: 22, SA: 24, SE: 24, SI: 19,
  SK: 24, SM: 27, TN: 24, TR: 26, UA: 29, VA: 22, VG: 24, XK: 20,
};

// EU 27 + GB, CH, NO VAT ID structural patterns
const VAT_PATTERNS: Record<string, RegExp> = {
  AT: /^ATU\d{8}$/,
  BE: /^BE[01]\d{9}$/,
  BG: /^BG\d{9,10}$/,
  CY: /^CY\d{8}[A-Z]$/,
  CZ: /^CZ\d{8,10}$/,
  DE: /^DE\d{9}$/,
  DK: /^DK\d{8}$/,
  EE: /^EE\d{9}$/,
  EL: /^EL\d{9}$/,
  ES: /^ES[A-Z0-9]\d{7}[A-Z0-9]$/,
  FI: /^FI\d{8}$/,
  FR: /^FR[A-HJ-NP-Z0-9]{2}\d{9}$/,
  GB: /^GB(?:\d{9}|\d{12}|GD\d{3}|HA\d{3})$/,
  HR: /^HR\d{11}$/,
  HU: /^HU\d{8}$/,
  IE: /^IE(?:\d{7}[A-Z]{1,2}|\d[A-Z+*]\d{5}[A-Z])$/,
  IT: /^IT\d{11}$/,
  LT: /^LT(?:\d{9}|\d{12})$/,
  LU: /^LU\d{8}$/,
  LV: /^LV\d{11}$/,
  MT: /^MT\d{8}$/,
  NL: /^NL\d{9}B\d{2}$/,
  NO: /^NO\d{9}(?:MVA)?$/,
  PL: /^PL\d{10}$/,
  PT: /^PT\d{9}$/,
  RO: /^RO\d{2,10}$/,
  SE: /^SE\d{12}$/,
  SI: /^SI\d{8}$/,
  SK: /^SK\d{10}$/,
  CH: /^CHE\d{9}(?:MWST|TVA|IVA)?$/,
};

export interface IbanCheckResult {
  valid: boolean;
  normalized: string;
  country_code: string | null;
  expected_length: number | null;
  reason?: string;
}

/**
 * Validates an IBAN using ISO 13616 country length and Mod-97-10 checksum.
 */
export function validateIban(raw: string): IbanCheckResult {
  const normalized = raw.replace(/\s+/g, "").toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(normalized)) {
    return {
      valid: false,
      normalized,
      country_code: normalized.slice(0, 2) || null,
      expected_length: null,
      reason: "Invalid IBAN character structure",
    };
  }

  const country = normalized.slice(0, 2);
  const expectedLen = IBAN_LENGTHS[country] ?? null;
  if (expectedLen !== null && normalized.length !== expectedLen) {
    return {
      valid: false,
      normalized,
      country_code: country,
      expected_length: expectedLen,
      reason: `Expected length ${expectedLen} for ${country}, got ${normalized.length}`,
    };
  }

  // Move first 4 chars to end and expand letters A=10..Z=35
  const rearranged = normalized.slice(4) + normalized.slice(0, 4);
  let remainder = 0;
  for (let i = 0; i < rearranged.length; i++) {
    const code = rearranged.charCodeAt(i);
    if (code >= 48 && code <= 57) {
      remainder = (remainder * 10 + (code - 48)) % 97;
    } else if (code >= 65 && code <= 90) {
      const val = code - 55; // A=10..Z=35
      remainder = (remainder * 100 + val) % 97;
    }
  }

  if (remainder !== 1) {
    return {
      valid: false,
      normalized,
      country_code: country,
      expected_length: expectedLen,
      reason: "ISO 13616 Mod-97 checksum failed",
    };
  }

  return {
    valid: true,
    normalized,
    country_code: country,
    expected_length: expectedLen,
  };
}

export interface VatCheckResult {
  valid: boolean;
  normalized: string;
  country_code: string | null;
  reason?: string;
}

export function validateEuVatId(raw: string): VatCheckResult {
  const normalized = raw.replace(/[\s.-]+/g, "").toUpperCase();
  if (normalized.length < 4) {
    return { valid: false, normalized, country_code: null, reason: "VAT ID too short" };
  }

  const prefix = normalized.startsWith("CHE") ? "CH" : normalized.slice(0, 2);
  const pattern = VAT_PATTERNS[prefix];
  if (!pattern) {
    return {
      valid: false,
      normalized,
      country_code: prefix,
      reason: `Unsupported or unknown European VAT country prefix "${prefix}"`,
    };
  }

  if (!pattern.test(normalized)) {
    return {
      valid: false,
      normalized,
      country_code: prefix,
      reason: `Does not match ${prefix} VAT identifier format`,
    };
  }

  return { valid: true, normalized, country_code: prefix };
}

export function isValidIsoDate(val?: string): boolean {
  if (!val) return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(val)) return false;
  const [y, m, d] = val.split("-").map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d!));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m! - 1 && dt.getUTCDate() === d;
}

export function isValidCountryCode(val?: string): boolean {
  return Boolean(val && /^[A-Z]{2}$/.test(val.trim().toUpperCase()));
}

export function isValidCurrencyCode(val?: string): boolean {
  return Boolean(val && /^[A-Z]{3}$/.test(val.trim().toUpperCase()));
}
