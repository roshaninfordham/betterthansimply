import type {
  CandidateProfile,
  ConfidenceBand,
  FieldDescriptor,
  FieldIntent,
  MatchEvidence,
  PlanAction,
  PlanItem
} from "../shared/types";
import { includesAny, normalizeText, optionMatches } from "../shared/text";
import { resolveAnswer } from "./answers";
import { getPlatformAdapter } from "./adapters";
import { classifySensitivity, sensitiveQuestionPatterns } from "./sensitive";

interface Rule {
  intent: FieldIntent;
  score: number;
  patterns: RegExp[];
  excludes?: RegExp[];
  kinds?: string[];
}

const rules: Rule[] = [
  { intent: "contact.email", score: 98, patterns: [/\bemail\b/i], kinds: ["email", "text"] },
  { intent: "contact.phone", score: 96, patterns: [/\bphone\b|\bmobile\b|\btelephone\b|\bcontact number\b/i], kinds: ["tel", "text"] },
  { intent: "identity.firstName", score: 95, patterns: [/\bfirst name\b|\bgiven name\b/i] },
  { intent: "identity.lastName", score: 95, patterns: [/\blast name\b|\bfamily name\b|\bsurname\b/i] },
  { intent: "identity.preferredName", score: 88, patterns: [/\bpreferred first name\b|\bpreferred name\b/i] },
  {
    intent: "identity.fullName",
    score: 90,
    patterns: [/^name$|\bfull name\b|\blegal name\b|\bcandidate name\b/i],
    excludes: [/\bfirst\b|\blast\b|\bpreferred\b|\bcompany\b|\bemployer\b/i]
  },
  { intent: "contact.address.line1", score: 90, patterns: [/\bstreet address\b|\baddress line 1\b|\baddress\b/i] },
  { intent: "contact.address.city", score: 91, patterns: [/\bcity\b|\blocation city\b|\blocation \(city\)\b/i] },
  { intent: "contact.address.state", score: 88, patterns: [/\bstate\b|\bprovince\b|\bregion\b/i] },
  { intent: "contact.address.postalCode", score: 88, patterns: [/\bzip\b|\bpostal\b/i] },
  { intent: "contact.address.country", score: 87, patterns: [/\bcountry\b/i] },
  { intent: "links.linkedin", score: 94, patterns: [/\blinkedin\b/i] },
  { intent: "links.github", score: 94, patterns: [/\bgithub\b|\bgit hub\b/i] },
  { intent: "links.portfolio", score: 83, patterns: [/\bportfolio\b|\bwebsite\b|\bpersonal site\b|\burl\b/i], kinds: ["url", "text"] },
  { intent: "documents.resume", score: 99, patterns: [/\bresume\b|\bcv\b|\bcurriculum vitae\b/i], kinds: ["file"] },
  { intent: "documents.coverLetter", score: 97, patterns: [/\bcover letter\b/i], kinds: ["file", "textarea"] },
  {
    intent: "workAuthorization.usAuthorized",
    score: 94,
    patterns: [/\blegally authori[sz]ed\b.*\b(work|employment)\b|\bauthori[sz]ed to work\b|\bwork authori[sz]ation\b/i]
  },
  {
    intent: "workAuthorization.requiresSponsorship",
    score: 94,
    patterns: [/\brequire\b.*\bsponsorship\b|\bvisa sponsorship\b|\bfuture sponsorship\b|\bnow or in the future\b/i]
  },
  { intent: "preferences.salary", score: 86, patterns: [/\bsalary\b|\bcompensation\b|\bpay expectation\b/i] },
  { intent: "preferences.startDate", score: 82, patterns: [/\bstart date\b|\bavailable to start\b|\bwhen can you start\b/i] },
  { intent: "preferences.relocation", score: 82, patterns: [/\brelocat(e|ion)\b/i] },
  { intent: "preferences.remote", score: 78, patterns: [/\bremote\b|\bhybrid\b|\bon[- ]site\b/i] },
  { intent: "eeo.pronouns", score: 86, patterns: [/\bpronouns\b/i] },
  { intent: "eeo.gender", score: 84, patterns: [/\bgender\b/i] },
  { intent: "eeo.veteran", score: 84, patterns: [/\bveteran\b/i] },
  { intent: "eeo.disability", score: 84, patterns: [/\bdisability\b|\bdisabled\b/i] },
  { intent: "experience.currentEmployer", score: 82, patterns: [/\bcurrent employer\b|\bcompany name\b|\bemployer\b/i] },
  { intent: "experience.currentTitle", score: 82, patterns: [/\bcurrent title\b|\bjob title\b|\bposition title\b/i] }
];

export function buildPlanItem(field: FieldDescriptor, profile: CandidateProfile): PlanItem {
  const classification = classifyField(field, profile);
  const answer = resolveAnswer(classification.intent, field, profile);
  const sensitivity = answer.savedAnswer?.sensitive === true && classification.sensitivity === "normal" ? "sensitive" : classification.sensitivity;
  const sensitive = sensitivity !== "normal";
  const unsupported = field.kind === "file" || classification.intent === "documents.resume" || classification.intent === "documents.coverLetter";
  const hasValue = typeof answer.value === "string" && answer.value.trim().length > 0;
  const optionValue = hasValue && answer.value ? resolveOptionValue(field, answer.value) : undefined;

  const confidence = confidenceBand(classification.score, sensitive, hasValue);
  const action = chooseAction({
    hasValue,
    unsupported,
    sensitive,
    confidence,
    optionValueRequired: field.kind === "select" || field.kind === "radio",
    optionValue
  });

  return {
    fieldId: field.id,
    selector: field.selector,
    intent: classification.intent,
    label: field.label,
    kind: field.kind,
    required: field.required,
    value: answer.value,
    optionValue,
    confidence,
    score: classification.score,
    action,
    sensitive,
    sensitivity,
    reason: reasonFor(action, confidence, classification.intent, hasValue, unsupported, sensitive, field),
    evidence: [...classification.evidence, ...answer.evidence.map((text) => ({ source: "savedAnswer" as const, text }))]
  };
}

function classifyField(
  field: FieldDescriptor,
  profile: CandidateProfile
): { intent: FieldIntent; score: number; sensitivity: ReturnType<typeof classifySensitivity>; evidence: MatchEvidence[] } {
  const labelText = normalizeText(field.label);
  const nameText = normalizeText(`${field.name ?? ""} ${field.placeholder ?? ""} ${field.ariaLabel ?? ""}`);
  const contextText = normalizeText(field.context);
  const directText = `${labelText} ${nameText}`.trim();
  const combined = `${directText} ${contextText}`.trim();
  const sensitivityText = directText || contextText;
  const evidence: MatchEvidence[] = [];

  if (field.inputType === "email" || field.kind === "email") {
    return {
      intent: "contact.email",
      score: 99,
      sensitivity: "normal",
      evidence: [{ source: "type", text: "input[type=email]" }]
    };
  }

  if (field.inputType === "tel" || field.kind === "tel") {
    return {
      intent: "contact.phone",
      score: 98,
      sensitivity: "normal",
      evidence: [{ source: "type", text: "input[type=tel]" }]
    };
  }

  const savedAnswerText = directText || contextText;
  const savedAnswer = profile.savedAnswers.find((answer) => answer.match.some((phrase) => savedAnswerText.includes(normalizeText(phrase))));
  if (savedAnswer) {
    return {
      intent: "custom.savedAnswer",
      score: savedAnswer.sensitive ? 80 : 87,
      sensitivity: savedAnswer.sensitive ? "sensitive" : "normal",
      evidence: [{ source: "savedAnswer", text: savedAnswer.label }]
    };
  }

  const candidates = rules
    .filter((rule) => !rule.kinds || rule.kinds.includes(field.kind) || rule.kinds.includes(field.inputType ?? ""))
    .map((rule) => {
      const matchText = directText || contextText;
      const excluded = rule.excludes?.some((pattern) => pattern.test(matchText)) ?? false;
      if (excluded) return undefined;
      const directPattern = rule.patterns.find((pattern) => pattern.test(directText));
      const contextPattern = !directPattern && directText.length < 3 ? rule.patterns.find((pattern) => pattern.test(contextText)) : undefined;
      const matchedPattern = directPattern ?? contextPattern;
      if (!matchedPattern) return undefined;

      const labelBoost = rule.patterns.some((pattern) => pattern.test(labelText)) ? 8 : 0;
      const platformBoost =
        getPlatformAdapter(field.platform)?.fieldBoosts.find(
          (boost) => boost.intentHint === rule.intent && boost.pattern.test(matchText)
        )?.boost ?? 0;

      return {
        intent: rule.intent,
        score: Math.min(100, rule.score + labelBoost + platformBoost),
        evidence: [
          evidenceSource(labelText, nameText, contextText, matchedPattern),
          ...(platformBoost ? [{ source: "platform" as const, text: `${field.platform} adapter boost` }] : [])
        ].filter(Boolean) as MatchEvidence[]
      };
    })
    .filter(Boolean) as Array<{ intent: FieldIntent; score: number; evidence: MatchEvidence[] }>;

  candidates.sort((left, right) => right.score - left.score);
  const winner = candidates[0];
  if (!winner) {
    const sensitivity = classifySensitivity("custom.unknown", sensitivityText, contextText);
    return {
      intent: includesAny(sensitivityText, sensitiveQuestionPatterns) ? "custom.unknown" : "custom.unknown",
      score: includesAny(sensitivityText, sensitiveQuestionPatterns) ? 45 : 20,
      sensitivity,
      evidence: [{ source: "context", text: field.label || field.context || "No reliable label found" }]
    };
  }

  const sensitivity = classifySensitivity(winner.intent, sensitivityText, contextText);
  return {
    intent: winner.intent,
    score: winner.score,
    sensitivity,
    evidence: winner.evidence
  };
}

function evidenceSource(labelText: string, nameText: string, contextText: string, pattern: RegExp): MatchEvidence {
  if (pattern.test(labelText)) return { source: "label", text: labelText };
  if (pattern.test(nameText)) return { source: "name", text: nameText };
  return { source: "context", text: contextText.slice(0, 180) };
}

function confidenceBand(score: number, sensitive: boolean, hasValue: boolean): ConfidenceBand {
  if (sensitive) return "sensitive";
  if (!hasValue || score < 55) return "low";
  if (score >= 90) return "high";
  return "medium";
}

function chooseAction(input: {
  hasValue: boolean;
  unsupported: boolean;
  sensitive: boolean;
  confidence: ConfidenceBand;
  optionValueRequired: boolean;
  optionValue?: string;
}): PlanAction {
  if (input.unsupported) return "unsupported";
  if (!input.hasValue) return "skip";
  if (input.sensitive || input.confidence === "low") return "review";
  if (input.optionValueRequired && !input.optionValue) return "review";
  return "fill";
}

function reasonFor(
  action: PlanAction,
  confidence: ConfidenceBand,
  intent: FieldIntent,
  hasValue: boolean,
  unsupported: boolean,
  sensitive: boolean,
  field: FieldDescriptor
): string {
  if (unsupported) return "File upload requires explicit user selection; browsers block silent file attachment.";
  if (!hasValue) return "No grounded answer exists in the profile or saved answers.";
  if (sensitive) return "Sensitive or dangerous field. It can be filled only after explicit user approval.";
  if ((field.kind === "select" || field.kind === "radio") && action === "review") {
    return "Could not deterministically match the saved answer to a valid option.";
  }
  if (confidence === "high") return `High-confidence match for ${intent}.`;
  if (confidence === "medium") return `Medium-confidence match for ${intent}; review recommended.`;
  return "Low-confidence field. Skipping by default.";
}

function resolveOptionValue(field: FieldDescriptor, value: string): string | undefined {
  if (field.kind !== "select" && field.kind !== "radio") return undefined;
  return field.options.find((option) => optionMatches(option, value));
}
