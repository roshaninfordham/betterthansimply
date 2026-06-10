import type { FieldIntent, SensitivityClass } from "../shared/types";

export const sensitiveIntents = new Set<FieldIntent>([
  "workAuthorization.usAuthorized",
  "workAuthorization.requiresSponsorship",
  "preferences.salary",
  "preferences.relocation",
  "preferences.remote",
  "preferences.startDate"
]);

export const eeoPrivateIntents = new Set<FieldIntent>([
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

export const eeoPrivateQuestionPatterns: RegExp[] = [
  /\bdisability\b|\bdisabled\b/i,
  /\bveteran\b/i,
  /\bgender\b/i,
  /\brace\b|\bethnicity\b/i,
  /\bpronouns\b/i
];

export const dangerousQuestionPatterns: RegExp[] = [
  /\bi certify\b|\bi attest\b|\bcertify that\b|\battest that\b/i,
  /\bsignature\b|\be[- ]signature\b/i,
  /\bcriminal\b|\bconviction\b|\bbackground check\b/i,
  /\bnon[- ]compete\b|\barbitration\b|\blegal agreement\b/i,
  /\bcaptcha\b|\brecaptcha\b/i,
  /\bassessment\b|\bwork sample\b|\btake[- ]home\b/i
];

export function isSensitiveIntent(intent: FieldIntent): boolean {
  return sensitiveIntents.has(intent) || eeoPrivateIntents.has(intent);
}

export function classifySensitivity(intent: FieldIntent, directText: string, fallbackText: string): SensitivityClass {
  const text = directText || fallbackText;
  if (dangerousQuestionPatterns.some((pattern) => pattern.test(text))) return "dangerous";
  if (eeoPrivateIntents.has(intent) || eeoPrivateQuestionPatterns.some((pattern) => pattern.test(text))) return "eeoPrivate";
  if (sensitiveIntents.has(intent) || sensitiveQuestionPatterns.some((pattern) => pattern.test(text))) return "sensitive";
  return "normal";
}
