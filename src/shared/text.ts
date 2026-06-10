const WORD_BOUNDARY = /[\s._:/()[\]{}|\\-]+/g;

export function normalizeText(value: string | undefined | null): string {
  return (value ?? "")
    .toLowerCase()
    .replace(/[*•]/g, " ")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/&nbsp;/g, " ")
    .replace(WORD_BOUNDARY, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function compactText(value: string | undefined | null, limit = 800): string {
  const normalized = (value ?? "").replace(/\s+/g, " ").trim();
  return normalized.length > limit ? `${normalized.slice(0, limit - 3)}...` : normalized;
}

export function splitIdentifier(value: string | undefined): string {
  if (!value) return "";
  return value
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[._:/()[\]{}|\\-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function includesAny(haystack: string, needles: RegExp[]): boolean {
  return needles.some((needle) => needle.test(haystack));
}

export function optionMatches(option: string, desired: string): boolean {
  const optionNorm = normalizeText(option);
  const desiredNorm = normalizeText(desired);
  if (!optionNorm || !desiredNorm) return false;
  return (
    optionNorm === desiredNorm ||
    optionNorm.includes(desiredNorm) ||
    desiredNorm.includes(optionNorm) ||
    yesNoEquivalent(optionNorm, desiredNorm)
  );
}

function yesNoEquivalent(optionNorm: string, desiredNorm: string): boolean {
  const yes = new Set(["yes", "y", "true", "i agree", "authorized"]);
  const no = new Set(["no", "n", "false", "not now", "not required"]);
  return (yes.has(optionNorm) && yes.has(desiredNorm)) || (no.has(optionNorm) && no.has(desiredNorm));
}

export function isLikelyEmptyValue(value: string | undefined): boolean {
  const normalized = normalizeText(value);
  return !normalized || normalized === "select" || normalized === "please select" || normalized === "choose";
}
