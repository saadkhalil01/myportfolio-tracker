export const ZAKAT_RATE = 0.025;

export const HIJRI_MONTHS = [
  'Muharram', 'Safar', "Rabi' al-Awwal", "Rabi' al-Thani", 'Jumada al-Ula', 'Jumada al-Akhirah',
  'Rajab', "Sha'ban", 'Ramadan', 'Shawwal', "Dhu al-Qi'dah", 'Dhu al-Hijjah',
];

export const DEFAULT_ZAKAT_SETTINGS = { month: 9, day: 1, deductLiabilities: true };

const hijriFormat = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
  day: 'numeric',
  month: 'numeric',
  year: 'numeric',
});

export function hijriParts(date) {
  const parts = Object.fromEntries(hijriFormat.formatToParts(date).map((p) => [p.type, p.value]));
  return { day: Number(parts.day), month: Number(parts.month), year: parseInt(parts.year, 10) };
}

const atNoon = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12);
const addDays = (date, n) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + n, 12);

/** Gregorian dates of the zakat day on or before / after `today` (a Hijri year is ~354 days). */
export function zakatDates({ month, day }, today = new Date()) {
  const start = atNoon(today);
  const isZakatDay = (d) => {
    const h = hijriParts(d);
    return h.month === month && h.day === day;
  };
  let next = null;
  for (let i = 0; i <= 400 && !next; i += 1) if (isZakatDay(addDays(start, i))) next = addDays(start, i);
  let last = null;
  for (let i = 1; i <= 400 && !last; i += 1) if (isZakatDay(addDays(start, -i))) last = addDays(start, -i);
  return { last, next };
}

export function zakatDue(assets, liabilities, deductLiabilities) {
  const wealth = Math.max(0, Number(assets || 0) - (deductLiabilities ? Number(liabilities || 0) : 0));
  return { wealth, due: wealth * ZAKAT_RATE };
}
