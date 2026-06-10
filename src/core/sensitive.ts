import type { FieldIntent } from "../shared/types";

export const sensitiveIntents = new Set<FieldIntent>([
  "workAuthorization.usAuthorized",
  "workAuthorization.requiresSponsorship",
  "preferences.salary",
  "preferences.relocation",
  "eeo.gender",
  "eeo.pronouns",
  "eeo.veteran",
  "eeo.disability"
]);

export const sensitiveQuestionPatterns: RegExp[] = [
  /\bwork authori[sz]ed\b/i,
  /\bauthori[sz]ation to work\b/i,
  /\bvisa sponsorship\b/i,
  /\bsponsorship\b/i,
  /\bcitizenship\b/i,
  /\bsecurity clearance\b/i,
  /\bdisability\b/i,
  /\bveteran\b/i,
  /\bgender\b/i,
  /\brace\b|\bethnicity\b/i,
  /\bcriminal\b|\bconviction\b|\bbackground check\b/i,
  /\bnon[- ]compete\b/i,
  /\bsalary\b|\bcompensation\b/i,
  /\brelocat(e|ion)\b/i
];

export function isSensitiveIntent(intent: FieldIntent): boolean {
  return sensitiveIntents.has(intent);
}
