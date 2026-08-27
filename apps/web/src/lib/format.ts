const UNICODE_FRACTIONS: Record<string, number> = {
  "⅛": 0.125,
  "¼": 0.25,
  "⅓": 1 / 3,
  "⅜": 0.375,
  "½": 0.5,
  "⅝": 0.625,
  "⅔": 2 / 3,
  "¾": 0.75,
};

export function parseOptionalNumber(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return null;

  const unicode = UNICODE_FRACTIONS[trimmed];
  if (unicode != null) return unicode;

  const mixed = trimmed.match(/^(\d+)\s+(\d+)\s*\/\s*(\d+)$/);
  if (mixed) {
    return Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3]);
  }

  const fraction = trimmed.match(/^(\d+)\s*\/\s*(\d+)$/);
  if (fraction) {
    return Number(fraction[1]) / Number(fraction[2]);
  }

  const number = Number(trimmed);
  return Number.isFinite(number) ? number : null;
}

export function parseOptionalInt(value: string) {
  const number = parseOptionalNumber(value);
  if (number == null) return null;
  return Math.round(number);
}

export function formatMinutes(minutes: number | null | undefined) {
  if (minutes == null) return null;
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours}h ${rest}m` : `${hours}h`;
}

export function prettyNumber(value: number) {
  const fractions: [number, string][] = [
    [0.125, "⅛"],
    [0.25, "¼"],
    [0.333, "⅓"],
    [0.375, "⅜"],
    [0.5, "½"],
    [0.625, "⅝"],
    [0.666, "⅔"],
    [0.75, "¾"],
  ];

  const whole = Math.floor(value);
  const remainder = value - whole;
  const match = fractions.find(([num]) => Math.abs(remainder - num) < 0.02);

  if (match) {
    return whole ? `${whole} ${match[1]}` : match[1];
  }

  if (Number.isInteger(value)) return String(value);
  return String(Math.round(value * 100) / 100);
}

export function formatIngredientAmount(
  amount: number | null,
  unit: string | null,
  scale: number,
) {
  if (amount == null) return unit ?? "";
  const scaled = amount * scale;
  return [prettyNumber(scaled), unit].filter(Boolean).join(" ");
}

const VOLUME_OR_OUNCE = /^(cups?|c|fl\.?\s*oz|fluid ounces?|ounces?|oz)$/i;

export function formatGrams(
  grams: number | null | undefined,
  unit: string | null,
  scale: number,
) {
  if (grams == null || !VOLUME_OR_OUNCE.test(unit?.trim() ?? "")) return "";
  return `${Math.round(grams * scale)} g`;
}

export function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

export function addDaysIso(offset: number) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return date.toISOString().slice(0, 10);
}
