/* ============================================================================
 * Pure utilities for VONTA interactive input components:
 * - PasswordStrength rules, entropy-aware scoring, and generator
 * - PhoneInput country catalog, E.164 parser, national formatter & typing guide
 * - ScrubInput arithmetic expression evaluator, snapping, clamping & strain math
 * - ExpandingSearch match highlighting
 * ============================================================================ */

/* ------------------------------- PasswordStrength ------------------------------- */

export interface PasswordRule {
  id: string;
  label: string;
  test: (value: string) => boolean;
  /** Optional remaining count for rolling counter display (e.g. min length). */
  remaining?: (value: string) => number;
}

export type PasswordStrengthScore = 0 | 1 | 2 | 3 | 4;

export interface PasswordStrengthEstimate {
  score: PasswordStrengthScore;
  label: string;
  tone: 'idle' | 'weak' | 'fair' | 'good' | 'strong';
}

export function createPasswordRules(minLength = 12): PasswordRule[] {
  return [
    {
      id: 'length',
      label: `At least ${minLength} characters`,
      test: (value) => value.length >= minLength,
      remaining: (value) => Math.max(0, minLength - value.length),
    },
    {
      id: 'case',
      label: 'Upper and lowercase letters',
      test: (value) => /[a-z]/.test(value) && /[A-Z]/.test(value),
    },
    {
      id: 'number',
      label: 'At least one number',
      test: (value) => /\d/.test(value),
    },
    {
      id: 'symbol',
      label: 'At least one symbol',
      test: (value) => /[^A-Za-z0-9]/.test(value),
    },
  ];
}

export function estimateStrength(
  value: string,
  minLength = 12,
  rules: PasswordRule[] = createPasswordRules(minLength)
): PasswordStrengthEstimate {
  if (!value) {
    return { score: 0, label: '', tone: 'idle' };
  }

  const passedCount = rules.reduce((acc, rule) => acc + (rule.test(value) ? 1 : 0), 0);
  const ratio = rules.length > 0 ? passedCount / rules.length : 0;

  let score: PasswordStrengthScore = 1;
  if (value.length < Math.min(6, minLength)) {
    score = 1;
  } else if (ratio >= 1 && value.length >= minLength) {
    score = 4;
  } else if (ratio >= 0.75 && value.length >= Math.max(8, minLength - 2)) {
    score = 3;
  } else if (ratio >= 0.5 || value.length >= Math.max(8, Math.floor(minLength * 0.7))) {
    score = 2;
  } else {
    score = 1;
  }

  switch (score) {
    case 1:
      return { score: 1, label: 'Weak', tone: 'weak' };
    case 2:
      return { score: 2, label: 'Fair', tone: 'fair' };
    case 3:
      return { score: 3, label: 'Good', tone: 'good' };
    case 4:
      return { score: 4, label: 'Strong', tone: 'strong' };
  }
}

const UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const LOWER = 'abcdefghijkmnopqrstuvwxyz';
const DIGITS = '23456789';
const SYMBOLS = '!@#$%&*?-_';

export function generateStrongPassword(length = 16): string {
  const target = Math.max(12, length);
  const all = UPPER + LOWER + DIGITS + SYMBOLS;

  const nextIndex = (max: number): number => {
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const buf = new Uint32Array(1);
      crypto.getRandomValues(buf);
      return buf[0]! % max;
    }
    return Math.floor(Math.random() * max);
  };

  const chars: string[] = [
    UPPER[nextIndex(UPPER.length)]!,
    LOWER[nextIndex(LOWER.length)]!,
    DIGITS[nextIndex(DIGITS.length)]!,
    SYMBOLS[nextIndex(SYMBOLS.length)]!,
  ];

  while (chars.length < target) {
    chars.push(all[nextIndex(all.length)]!);
  }

  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = nextIndex(i + 1);
    const tmp = chars[i]!;
    chars[i] = chars[j]!;
    chars[j] = tmp;
  }

  return chars.join('');
}

/* ---------------------------------- PhoneInput ---------------------------------- */

export interface PhoneCountry {
  iso: string;
  name: string;
  dial: string;
  patterns: string[];
  trunk: string;
  example: string;
  areaCodes?: string[];
}

const country = (
  iso: string,
  name: string,
  dial: string,
  patterns: string | string[],
  example: string,
  trunk = '0',
  areaCodes?: string[]
): PhoneCountry => ({
  iso,
  name,
  dial,
  patterns: Array.isArray(patterns) ? patterns : [patterns],
  example,
  trunk,
  areaCodes,
});

const CA_AREA_CODES =
  '204 226 236 249 250 263 289 306 343 354 365 367 368 382 387 403 416 418 428 431 437 438 450 468 474 506 514 519 548 579 581 584 587 604 613 639 647 672 683 705 709 742 753 778 780 782 807 819 825 867 873 879 902 905'.split(
    ' '
  );

export const PHONE_COUNTRIES: PhoneCountry[] = [
  country('US', 'United States', '1', '(###) ###-####', '2015550123', '1'),
  country('CA', 'Canada', '1', '(###) ###-####', '5065550123', '1', CA_AREA_CODES),
  country('MX', 'Mexico', '52', '## #### ####', '2221234567', ''),
  country('BR', 'Brazil', '55', ['(##) ####-####', '(##) #####-####'], '11961234567'),
  country('AR', 'Argentina', '54', '## ####-####', '1123456789'),
  country('CO', 'Colombia', '57', '### ### ####', '3211234567', ''),
  country('CL', 'Chile', '56', '# #### ####', '221234567', ''),
  country('PE', 'Peru', '51', '### ### ###', '912345678'),
  country('GB', 'United Kingdom', '44', '#### ######', '7400123456'),
  country('IE', 'Ireland', '353', '## ### ####', '850123456'),
  country('FR', 'France', '33', '# ## ## ## ##', '612345678'),
  country('DE', 'Germany', '49', ['### #######', '### ########'], '15123456789'),
  country('ES', 'Spain', '34', '### ## ## ##', '612345678', ''),
  country('IT', 'Italy', '39', ['### ### ###', '### ### ####'], '3123456789', ''),
  country('PT', 'Portugal', '351', '### ### ###', '912345678', ''),
  country('NL', 'Netherlands', '31', '# ########', '612345678'),
  country('BE', 'Belgium', '32', '### ## ## ##', '470123456'),
  country('CH', 'Switzerland', '41', '## ### ## ##', '781234567'),
  country('AT', 'Austria', '43', ['### #######', '### ########'], '6641234567'),
  country('SE', 'Sweden', '46', '## ### ## ##', '701234567'),
  country('NO', 'Norway', '47', '### ## ###', '40612345', ''),
  country('DK', 'Denmark', '45', '## ## ## ##', '32123456', ''),
  country('FI', 'Finland', '358', ['## ### ####', '## ### #####'], '412345678'),
  country('PL', 'Poland', '48', '### ### ###', '512345678', ''),
  country('CZ', 'Czechia', '420', '### ### ###', '601123456', ''),
  country('GR', 'Greece', '30', '### ### ####', '6912345678', ''),
  country('UA', 'Ukraine', '380', '## ### ## ##', '501234567'),
  country('TR', 'Turkey', '90', '### ### ## ##', '5012345678'),
  country('IL', 'Israel', '972', '##-###-####', '502345678'),
  country('AE', 'United Arab Emirates', '971', '## ### ####', '501234567'),
  country('SA', 'Saudi Arabia', '966', '## ### ####', '512345678'),
  country('EG', 'Egypt', '20', '### ### ####', '1001234567'),
  country('NG', 'Nigeria', '234', '### ### ####', '8021234567'),
  country('KE', 'Kenya', '254', '### ######', '712123456'),
  country('ZA', 'South Africa', '27', '## ### ####', '711234567'),
  country('IN', 'India', '91', '#####-#####', '8123456789'),
  country('PK', 'Pakistan', '92', '### #######', '3012345678'),
  country('CN', 'China', '86', '### #### ####', '13123456789'),
  country('JP', 'Japan', '81', '##-####-####', '9012345678'),
  country('KR', 'South Korea', '82', ['##-###-####', '##-####-####'], '1020000000'),
  country('TW', 'Taiwan', '886', '### ### ###', '912345678'),
  country('HK', 'Hong Kong', '852', '#### ####', '51234567', ''),
  country('SG', 'Singapore', '65', '#### ####', '81234567', ''),
  country('MY', 'Malaysia', '60', ['##-### ####', '##-#### ####'], '123456789'),
  country('PH', 'Philippines', '63', '### ### ####', '9051234567'),
  country('ID', 'Indonesia', '62', ['###-###-####', '###-####-####', '###-####-#####'], '81234567890'),
  country('TH', 'Thailand', '66', '## ### ####', '812345678'),
  country('VN', 'Vietnam', '84', '## ### ## ##', '912345678'),
  country('AU', 'Australia', '61', '### ### ###', '412345678'),
  country('NZ', 'New Zealand', '64', ['# ### ####', '## ### ####', '## #### ####'], '211234567'),
];

export const PHONE_COUNTRIES_BY_ISO = new Map(PHONE_COUNTRIES.map((entry) => [entry.iso, entry]));

export const phonePatternCapacity = (pattern: string) => pattern.split('#').length - 1;
export const phoneLengthsOf = (entry: PhoneCountry) => entry.patterns.map(phonePatternCapacity);
export const onlyDigits = (text: string) => text.replace(/\D/g, '');

export function splitPhoneTrunk(entry: PhoneCountry, digits: string): [string, string] {
  return entry.trunk && digits.startsWith(entry.trunk)
    ? [entry.trunk, digits.slice(entry.trunk.length)]
    : ['', digits];
}

export const capPhoneDigits = (entry: PhoneCountry, digits: string) =>
  digits.slice(0, splitPhoneTrunk(entry, digits)[0].length + Math.max(...phoneLengthsOf(entry)));

export const flagOf = (iso: string) =>
  String.fromCodePoint(...[...iso.toUpperCase()].map((char) => 0x1f1e6 + char.charCodeAt(0) - 65));

function applyPattern(digits: string, pattern: string): string {
  let out = '';
  let index = 0;
  for (const char of pattern) {
    if (index >= digits.length) break;
    out += char === '#' ? digits[index++] : char;
  }
  return out + digits.slice(index);
}

function patternFor(entry: PhoneCountry, length: number): string {
  return (
    entry.patterns.find((pattern) => phonePatternCapacity(pattern) >= length) ??
    entry.patterns[entry.patterns.length - 1]!
  );
}

export function formatNational(entry: PhoneCountry, digits: string): string {
  const [trunk, rest] = splitPhoneTrunk(entry, digits);
  const pattern = patternFor(entry, rest.length);
  const body = applyPattern(rest, pattern);
  if (!trunk) return body;
  if (!rest) return trunk;
  return trunk + (/^#/.test(pattern) ? '' : ' ') + body;
}

export type PhoneStatus = 'empty' | 'incomplete' | 'valid' | 'too-long';

export function statusOfPhone(entry: PhoneCountry, digits: string): PhoneStatus {
  const length = splitPhoneTrunk(entry, digits)[1].length;
  const lengths = phoneLengthsOf(entry);
  if (!length) return 'empty';
  if (lengths.includes(length)) return 'valid';
  return length > Math.max(...lengths) ? 'too-long' : 'incomplete';
}

export const toPhoneE164 = (entry: PhoneCountry, digits: string) => {
  const rest = splitPhoneTrunk(entry, digits)[1];
  return rest ? `+${entry.dial}${rest}` : '';
};

export function parsePhoneNumber(
  input: string,
  pool: PhoneCountry[] = PHONE_COUNTRIES
): { country: PhoneCountry; national: string } | null {
  const trimmed = input.trim();
  let digits = onlyDigits(trimmed);
  if (!trimmed.startsWith('+')) {
    if (!trimmed.startsWith('00')) return null;
    digits = digits.slice(2);
  }
  for (const size of [3, 2, 1]) {
    const dial = digits.slice(0, size);
    const matches = pool.filter((entry) => entry.dial === dial);
    if (!matches.length) continue;
    let rest = digits.slice(size);
    const entry =
      matches.find((item) => item.areaCodes?.some((code) => rest.startsWith(code))) ??
      matches.find((item) => !item.areaCodes) ??
      matches[0]!;
    if (
      entry.trunk &&
      rest.startsWith(entry.trunk) &&
      rest.length - entry.trunk.length >= Math.min(...phoneLengthsOf(entry))
    ) {
      rest = rest.slice(entry.trunk.length);
    }
    return { country: entry, national: capPhoneDigits(entry, rest) };
  }
  return null;
}

export function formatPhoneNumber(e164: string): string {
  const parsed = parsePhoneNumber(e164);
  return parsed ? `+${parsed.country.dial} ${formatNational(parsed.country, parsed.national)}` : e164;
}

export function matchesPhoneQuery(entry: PhoneCountry, needle: string): boolean {
  if (!needle) return true;
  const digits = onlyDigits(needle);
  if (digits && /^[+\d\s()-]+$/.test(needle)) {
    return entry.dial.startsWith(digits) || digits.startsWith(entry.dial);
  }
  if (needle.replace('+', '') === '') return true;
  return entry.name.toLowerCase().includes(needle) || entry.iso.toLowerCase() === needle;
}

export function caretAfterDigits(text: string, count: number): number {
  if (count <= 0) {
    const first = text.search(/\d/);
    return first < 0 ? text.length : Math.min(first, text.length);
  }
  let seen = 0;
  for (let index = 0; index < text.length; index += 1) {
    if (/\d/.test(text[index]!) && ++seen === count) return index + 1;
  }
  return text.length;
}

export function buildPhoneTypingGuide(
  entry: PhoneCountry,
  digits: string,
  formatted: string
): string {
  const [trunk, rest] = splitPhoneTrunk(entry, digits);
  if (rest.length >= entry.example.length) return '';
  const full = formatNational(entry, trunk + rest + entry.example.slice(rest.length));
  return full.startsWith(formatted) ? full.slice(formatted.length) : '';
}

/* ---------------------------------- ScrubInput ---------------------------------- */

/**
 * Safe recursive-descent arithmetic expression evaluator for ScrubInput typed entry.
 * Supports +, -, *, /, parentheses, unary +/-, decimal numbers, and optional unit suffixes.
 * Never uses eval() or Function().
 */
export function evaluateScrubExpression(raw: string): number | null {
  const cleaned = raw
    .trim()
    .replace(/,/g, '.')
    .replace(/(?:px|rem|em|mm|cm|deg|m|°|%)$/i, '')
    .trim();
  if (!cleaned) return null;

  let pos = 0;
  const peek = () => cleaned[pos];
  const skipWs = () => {
    while (pos < cleaned.length && /\s/.test(cleaned[pos]!)) pos += 1;
  };

  function parseExpression(): number | null {
    let left = parseTerm();
    if (left === null) return null;
    while (true) {
      skipWs();
      const op = peek();
      if (op !== '+' && op !== '-') break;
      pos += 1;
      const right = parseTerm();
      if (right === null) return null;
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  function parseTerm(): number | null {
    let left = parseFactor();
    if (left === null) return null;
    while (true) {
      skipWs();
      const op = peek();
      if (op !== '*' && op !== '/') break;
      pos += 1;
      const right = parseFactor();
      if (right === null) return null;
      if (op === '/') {
        if (Math.abs(right) < 1e-12) return null;
        left = left / right;
      } else {
        left = left * right;
      }
    }
    return left;
  }

  function parseFactor(): number | null {
    skipWs();
    const ch = peek();
    if (ch === '+') {
      pos += 1;
      return parseFactor();
    }
    if (ch === '-') {
      pos += 1;
      const val = parseFactor();
      return val === null ? null : -val;
    }
    if (ch === '(') {
      pos += 1;
      const val = parseExpression();
      skipWs();
      if (val === null || peek() !== ')') return null;
      pos += 1;
      return val;
    }

    const start = pos;
    let hasDigit = false;
    let hasDot = false;
    while (pos < cleaned.length) {
      const c = cleaned[pos]!;
      if (c >= '0' && c <= '9') {
        hasDigit = true;
        pos += 1;
      } else if (c === '.' && !hasDot) {
        hasDot = true;
        pos += 1;
      } else {
        break;
      }
    }
    if (!hasDigit) return null;
    const parsed = Number(cleaned.slice(start, pos));
    return Number.isFinite(parsed) ? parsed : null;
  }

  const result = parseExpression();
  skipWs();
  if (result === null || pos !== cleaned.length || !Number.isFinite(result)) {
    return null;
  }
  return result;
}

export function clampScrubValue(value: number, min?: number, max?: number): number {
  let out = value;
  if (typeof min === 'number') out = Math.max(min, out);
  if (typeof max === 'number') out = Math.min(max, out);
  return out;
}

export function snapScrubValue(value: number, step: number, precision?: number): number {
  const safeStep = step > 0 ? step : 1;
  const snapped = Math.round(value / safeStep) * safeStep;
  const digits =
    typeof precision === 'number'
      ? Math.max(0, precision)
      : (() => {
          const text = String(safeStep);
          const dot = text.indexOf('.');
          return dot === -1 ? 0 : text.length - dot - 1;
        })();
  const rounded = Number(snapped.toFixed(digits));
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function formatScrubValue(value: number, precision?: number): string {
  if (!Number.isFinite(value)) return '0';
  if (typeof precision === 'number') {
    const fixed = Number(value.toFixed(precision));
    return Object.is(fixed, -0) ? '0' : String(fixed);
  }
  const rounded = Number(value.toFixed(4));
  return Object.is(rounded, -0) ? '0' : String(rounded);
}

/** Diminishing rubber-band offset in px when dragging past min or max bounds. */
export function computeRubberBandStrain(overshootPx: number, maxStrainPx = 7): number {
  if (overshootPx === 0) return 0;
  const sign = Math.sign(overshootPx);
  const mag = Math.abs(overshootPx);
  return sign * maxStrainPx * (1 - Math.exp(-mag / 90));
}

/* ------------------------------- ExpandingSearch ------------------------------- */

export interface HighlightSegment {
  text: string;
  match: boolean;
}

export function splitHighlightMatches(text: string, query: string): HighlightSegment[] {
  const trimmed = query.trim();
  if (!trimmed) return [{ text, match: false }];

  const lower = text.toLowerCase();
  const needle = trimmed.toLowerCase();
  const segments: HighlightSegment[] = [];
  let cursor = 0;

  while (cursor < text.length) {
    const found = lower.indexOf(needle, cursor);
    if (found === -1) {
      segments.push({ text: text.slice(cursor), match: false });
      break;
    }
    if (found > cursor) {
      segments.push({ text: text.slice(cursor, found), match: false });
    }
    segments.push({ text: text.slice(found, found + needle.length), match: true });
    cursor = found + needle.length;
  }

  return segments.length ? segments : [{ text, match: false }];
}
