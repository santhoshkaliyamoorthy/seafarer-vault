/**
 * Field extraction from OCR text of CDC pages, discharge-book stamps,
 * testimonials and experience letters.
 *
 * Rules (brief §8):
 *  - OCR text is untrusted data. It is only matched against fixed patterns;
 *    nothing in it is executed, followed or sent anywhere.
 *  - Never guess. A value is returned only when it is explicitly stated and
 *    passes validation; otherwise it is null with a reason. Ambiguous values
 *    (e.g. two different sign-on dates) are null.
 *  - Every value carries a confidence and the text it came from, so the user
 *    can check it before anything is saved.
 */

export type Confidence = 'HIGH' | 'MEDIUM' | 'LOW';

export interface Extracted<T> {
  value: T | null;
  confidence: Confidence | null;
  source: string | null;
  note?: string;
}

export interface CdcExtraction {
  vesselName: Extracted<string>;
  imoNumber: Extracted<string>;
  rank: Extracted<string>;
  signOn: Extracted<string>;
  signOff: Extracted<string>;
  grossTonnage: Extracted<number>;
  enginePowerKw: Extracted<number>;
  /** Short reasons for anything that could not be read, for the review screen. */
  warnings: string[];
}

const none = <T>(note?: string): Extracted<T> => ({ value: null, confidence: null, source: null, note });

/** IMO check digit: digits 1–6 weighted 7..2, sum mod 10 equals digit 7. */
export function isValidImo(imo: string): boolean {
  if (!/^\d{7}$/.test(imo)) return false;
  const d = imo.split('').map(Number);
  const sum = d.slice(0, 6).reduce((s, x, i) => s + x * (7 - i), 0);
  return sum % 10 === d[6];
}

const MONTHS: Record<string, number> = {
  JAN: 1, FEB: 2, MAR: 3, APR: 4, MAY: 5, JUN: 6, JUL: 7, AUG: 8, SEP: 9, SEPT: 9, OCT: 10, NOV: 11, DEC: 12,
};

function validDate(y: number, m: number, d: number): string | null {
  if (y < 1950 || y > 2100) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/**
 * Parses one date token. Indian documents use day-first order, so DD/MM/YYYY
 * is read day-first. Two-digit years are refused (could be 19xx or 20xx).
 */
export function parseDate(token: string): string | null {
  const t = token.trim().toUpperCase();
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(t);
  if (m) return validDate(+m[1], +m[2], +m[3]);
  m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(t);
  if (m) return validDate(+m[3], +m[2], +m[1]);
  m = /^(\d{1,2})[-\s./]?([A-Z]{3,4})[A-Z]*[-\s./,]*(\d{4})$/.exec(t);
  if (m && MONTHS[m[2]]) return validDate(+m[3], MONTHS[m[2]], +m[1]);
  return null;
}

const DATE_TOKEN = /\b(\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}|\d{1,2}[-\s./]?[A-Za-z]{3,9}[-\s./,]*\d{2,4})\b/g;

function datesIn(line: string): { raw: string; iso: string | null }[] {
  return [...line.matchAll(DATE_TOKEN)].map((m) => ({ raw: m[1], iso: parseDate(m[1]) }));
}

const LABELS = {
  vessel: /\b(name\s+of\s+(the\s+)?(ship|vessel)|vessel(\s+name)?|ship(\s+name)?|m\.?\s?[vt]\.?)\b\s*[:\-]?\s*/i,
  imo: /\bIMO\b\s*(no\.?|number)?\s*[:\-]?\s*/i,
  rank: /\b(rank|capacity|rank\s*\/\s*capacity|engaged\s+as)\b\s*[:\-]?\s*/i,
  signOn: /\b(sign(ed)?[\s-]*on|date\s+(and\s+place\s+)?of\s+engagement|engagement|joined|joining)\b/i,
  signOff: /\b(sign(ed)?[\s-]*off|date\s+(and\s+place\s+)?of\s+discharge|discharge|signed\s+off|left)\b/i,
  gt: /\b(g\.?r\.?t\.?|g\.?t\.?|gross\s+(registered\s+)?tonnage)\b\s*[:\-]?\s*/i,
  kw: /\b(k\.?w\.?|kilowatts?|main\s+engine\s+power|engine\s+power|propulsion\s+power)\b/i,
};

const RANK_LABEL = /(?:^|\b)(rank\s*\/\s*capacity|rank|capacity|engaged\s+as)\s*(?::|-|$)\s*|^(rank\s*\/\s*capacity|rank|capacity|engaged\s+as)\b\s*/i;

/** Rank words we recognise. Anything else is left for the user to type. */
const RANK_WORDS: [RegExp, string][] = [
  [/\b(master|captain)\b/i, 'MASTER'],
  [/\b(chief\s+(officer|mate)|c\/o)\b/i, 'CHIEF_OFFICER'],
  [/\b(2nd|second)\s+(officer|mate)\b|\b2\/o\b/i, 'SECOND_OFFICER'],
  [/\b(3rd|third)\s+(officer|mate)\b|\b3\/o\b/i, 'THIRD_OFFICER'],
  [/\bjunior\s+officer\b|\bj\/o\b/i, 'JUNIOR_OFFICER'],
  [/\bdeck\s+cadet\b/i, 'DECK_CADET'],
  [/\bchief\s+engineer\b|\bc\/e\b/i, 'CHIEF_ENGINEER'],
  [/\b(2nd|second)\s+engineer\b|\b2\/e\b/i, 'SECOND_ENGINEER'],
  [/\b(3rd|third)\s+engineer\b|\b3\/e\b/i, 'THIRD_ENGINEER'],
  [/\b(4th|fourth)\s+engineer\b|\b4\/e\b/i, 'FOURTH_ENGINEER'],
  [/\bjunior\s+engineer\b/i, 'JUNIOR_ENGINEER'],
  [/\bengine\s+cadet\b|\btrainee\s+marine\s+engineer\b/i, 'ENGINE_CADET'],
  [/\b(electro[-\s]?technical\s+officer|e\.?t\.?o\.?)\b/i, 'ETO'],
  [/\bable\s+(seaman|seafarer)\b|\ba\.?b\.?\b/i, 'AB'],
  [/\bordinary\s+seaman\b|\bo\.?s\.?\b/i, 'OS'],
  [/\bbosun\b|\bboatswain\b/i, 'BOSUN'],
  [/\b(oiler|motorman)\b/i, 'OILER'],
  [/\bwiper\b/i, 'WIPER'],
  [/\bfitter\b/i, 'FITTER'],
];

function parseNumber(s: string): number | null {
  const m = /^(\d{1,3}(?:[,\s]\d{3})+|\d+)(?:\.\d+)?$/.exec(s.trim());
  if (!m) return null;
  const n = Number(m[1].replace(/[,\s]/g, ''));
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** All unique values from labelled lines; ambiguous if more than one. */
function unique<T>(values: { value: T; source: string; confidence: Confidence }[], what: string, warnings: string[]): Extracted<T> {
  const distinct = [...new Map(values.map((v) => [String(v.value), v])).values()];
  if (distinct.length === 0) return none();
  if (distinct.length > 1) {
    warnings.push(`More than one ${what} found (${distinct.map((d) => String(d.value)).join(', ')}). Enter it yourself.`);
    return none(`Ambiguous ${what}`);
  }
  return distinct[0];
}

export function extractCdcFields(ocrText: string): CdcExtraction {
  const warnings: string[] = [];
  // Normalise, and cap the input: a page of text is a few KB; anything huge is not a CDC page.
  const text = ocrText.slice(0, 20_000).replace(/\r/g, '');
  const lines = text.split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean);

  // IMO: labelled first (HIGH if the check digit passes); unlabelled 7-digit numbers are ignored.
  const imoHits: { value: string; source: string; confidence: Confidence }[] = [];
  for (const l of lines) {
    const m = /\bIMO\b\s*(?:no\.?|number)?\s*[:\-]?\s*(\d[\d\s]{5,9}\d)/i.exec(l);
    if (!m) continue;
    const digits = m[1].replace(/\s/g, '');
    if (isValidImo(digits)) imoHits.push({ value: digits, source: l, confidence: 'HIGH' });
    else warnings.push(`IMO number "${digits}" fails the IMO check digit. Check it against the document.`);
  }

  const vesselHits: { value: string; source: string; confidence: Confidence }[] = [];
  for (const l of lines) {
    const m = LABELS.vessel.exec(l);
    if (!m) continue;
    const after = l.slice((m.index ?? 0) + m[0].length);
    // Stop at the next label or at an IMO / date on the same line.
    const name = after.split(/\b(IMO|GRT|GT|Flag|Port|Official|Rank|Date)\b|\s{2,}|\|/i)[0].replace(/[^A-Za-z0-9 .'-]/g, '').replace(/^[\s.'-]+/, '').trim();
    const prefixed = /^m\.?\s?[vt]\.?$/i.test(m[0].trim().replace(/[:\-]$/, '').trim());
    const value = prefixed ? `${m[0].trim().toUpperCase().replace(/\s|\./g, '').replace(/^M([VT])$/, 'M$1')} ${name}`.trim() : name;
    if (name.length >= 2 && name.length <= 60) vesselHits.push({ value: value.toUpperCase(), source: l, confidence: prefixed ? 'MEDIUM' : 'HIGH' });
  }

  const rankHits: { value: string; source: string; confidence: Confidence }[] = [];
  for (const l of lines) {
    // A rank line is labelled only when the label starts the line or is followed by ":" / "-".
    // "SET RANK TO MASTER" in free text is not a label.
    const lm = RANK_LABEL.exec(l);
    const labelled = !!lm;
    const scope = lm ? l.slice((lm.index ?? 0) + lm[0].length) : l;
    // One rank per line: the earliest match wins, so "Second Officer" is not also read as another rank.
    let best: { code: string; at: number; len: number } | null = null;
    for (const [re, code] of RANK_WORDS) {
      const m = re.exec(scope);
      if (m && (!best || m.index < best.at || (m.index === best.at && m[0].length > best.len))) best = { code, at: m.index, len: m[0].length };
    }
    if (best) rankHits.push({ value: best.code, source: l, confidence: labelled ? 'HIGH' : 'LOW' });
  }
  // Prefer labelled rank lines when present.
  const labelledRanks = rankHits.filter((r) => r.confidence === 'HIGH');

  const onHits: { value: string; source: string; confidence: Confidence }[] = [];
  const offHits: { value: string; source: string; confidence: Confidence }[] = [];
  for (const l of lines) {
    const isOn = LABELS.signOn.test(l);
    const isOff = LABELS.signOff.test(l);
    if (!isOn && !isOff) continue;
    const ds = datesIn(l);
    for (const d of ds) if (!d.iso) warnings.push(`Date "${d.raw}" could not be read with certainty.`);
    const ok = ds.filter((d) => d.iso);
    if (isOn && isOff && ok.length === 2) {
      // "Sign on 03/01/2025 Sign off 02/07/2025" on one line: order follows the labels.
      const onFirst = l.search(LABELS.signOn) < l.search(LABELS.signOff);
      onHits.push({ value: ok[onFirst ? 0 : 1].iso!, source: l, confidence: 'MEDIUM' });
      offHits.push({ value: ok[onFirst ? 1 : 0].iso!, source: l, confidence: 'MEDIUM' });
    } else if (ok.length === 1 && isOn !== isOff) {
      (isOn ? onHits : offHits).push({ value: ok[0].iso!, source: l, confidence: 'HIGH' });
    } else if (ok.length > 0) {
      warnings.push(`Can't tell which date is which in: "${l.slice(0, 80)}"`);
    }
  }

  const gtHits: { value: number; source: string; confidence: Confidence }[] = [];
  for (const l of lines) {
    const m = LABELS.gt.exec(l);
    if (!m) continue;
    const after = l.slice((m.index ?? 0) + m[0].length);
    const n = parseNumber(after.split(/[^\d,.\s]/)[0] ?? '');
    if (n !== null) gtHits.push({ value: n, source: l, confidence: 'HIGH' });
  }

  const kwHits: { value: number; source: string; confidence: Confidence }[] = [];
  for (const l of lines) {
    if (/\b(b\.?h\.?p\.?|h\.?p\.?)\b/i.test(l) && !LABELS.kw.test(l)) {
      warnings.push('Engine power is given in horsepower. It is not converted; enter the kW figure from your records.');
      continue;
    }
    const m = /(\d{1,3}(?:[,\s]\d{3})+|\d{2,6})\s*k\.?w\.?\b/i.exec(l);
    if (m) {
      const n = parseNumber(m[1]);
      if (n !== null) kwHits.push({ value: n, source: l, confidence: 'HIGH' });
    }
  }

  const result: CdcExtraction = {
    vesselName: unique(vesselHits, 'vessel name', warnings),
    imoNumber: unique(imoHits, 'IMO number', warnings),
    rank: unique(labelledRanks.length ? labelledRanks : rankHits, 'rank', warnings),
    signOn: unique(onHits, 'sign-on date', warnings),
    signOff: unique(offHits, 'sign-off date', warnings),
    grossTonnage: unique(gtHits, 'gross tonnage', warnings),
    enginePowerKw: unique(kwHits, 'engine power', warnings),
    warnings,
  };

  if (result.signOn.value && result.signOff.value && result.signOff.value < result.signOn.value) {
    warnings.push('The sign-off date read is before the sign-on date. Both were cleared; enter them yourself.');
    result.signOn = none('Inconsistent dates');
    result.signOff = none('Inconsistent dates');
  }
  return result;
}
