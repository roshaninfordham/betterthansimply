import type { CandidateProfile, FieldDescriptor, FieldIntent, SavedAnswer } from "../shared/types";
import { normalizeText, optionMatches } from "../shared/text";

export interface ResolvedAnswer {
  value?: string;
  source: string;
  evidence: string[];
  savedAnswer?: SavedAnswer;
}

export function resolveAnswer(intent: FieldIntent, field: FieldDescriptor, profile: CandidateProfile): ResolvedAnswer {
  const fullName = `${profile.identity.firstName} ${profile.identity.lastName}`.trim();

  switch (intent) {
    case "identity.fullName":
      return direct(fullName, "profile.identity", ["First and last name from profile."]);
    case "identity.firstName":
      return direct(profile.identity.firstName, "profile.identity.firstName", ["First name from profile."]);
    case "identity.lastName":
      return direct(profile.identity.lastName, "profile.identity.lastName", ["Last name from profile."]);
    case "identity.preferredName":
      return direct(profile.identity.preferredName ?? profile.identity.firstName, "profile.identity.preferredName", [
        "Preferred name from profile, falling back to first name."
      ]);
    case "contact.email":
      return direct(profile.contact.email, "profile.contact.email", ["Email from profile."]);
    case "contact.phone":
      return direct(profile.contact.phone, "profile.contact.phone", ["Phone from profile."]);
    case "contact.address.line1":
      return direct(profile.contact.address.line1, "profile.contact.address.line1", ["Address line from profile."]);
    case "contact.address.city":
      return direct(profile.contact.address.city, "profile.contact.address.city", ["City from profile."]);
    case "contact.address.state":
      return direct(profile.contact.address.state, "profile.contact.address.state", ["State from profile."]);
    case "contact.address.postalCode":
      return direct(profile.contact.address.postalCode, "profile.contact.address.postalCode", ["Postal code from profile."]);
    case "contact.address.country":
      return direct(profile.contact.address.country, "profile.contact.address.country", ["Country from profile."]);
    case "links.linkedin":
      return direct(profile.links.linkedin, "profile.links.linkedin", ["LinkedIn URL from profile."]);
    case "links.github":
      return direct(profile.links.github, "profile.links.github", ["GitHub URL from profile."]);
    case "links.portfolio":
      return direct(profile.links.portfolio, "profile.links.portfolio", ["Portfolio URL from profile."]);
    case "workAuthorization.usAuthorized":
      return booleanAnswer(profile.workAuthorization.usAuthorized, field, "profile.workAuthorization.usAuthorized");
    case "workAuthorization.requiresSponsorship":
      return booleanAnswer(profile.workAuthorization.requiresSponsorship, field, "profile.workAuthorization.requiresSponsorship");
    case "preferences.salary":
      return direct(profile.preferences.salary, "profile.preferences.salary", ["Salary preference from profile."]);
    case "preferences.startDate":
      return direct(profile.preferences.startDate, "profile.preferences.startDate", ["Start-date preference from profile."]);
    case "preferences.relocation":
      return direct(profile.preferences.relocation, "profile.preferences.relocation", ["Relocation preference from profile."]);
    case "preferences.remote":
      return direct(profile.preferences.remote, "profile.preferences.remote", ["Remote-work preference from profile."]);
    case "eeo.gender":
      return direct(profile.eeo.gender, "profile.eeo.gender", ["EEO gender response explicitly saved in profile."]);
    case "eeo.pronouns":
      return direct(profile.eeo.pronouns, "profile.eeo.pronouns", ["Pronouns explicitly saved in profile."]);
    case "eeo.veteran":
      return direct(profile.eeo.veteran, "profile.eeo.veteran", ["Veteran-status response explicitly saved in profile."]);
    case "eeo.disability":
      return direct(profile.eeo.disability, "profile.eeo.disability", ["Disability response explicitly saved in profile."]);
    case "experience.currentEmployer":
      return direct(profile.experience.currentEmployer, "profile.experience.currentEmployer", ["Current employer from profile."]);
    case "experience.currentTitle":
      return direct(profile.experience.currentTitle, "profile.experience.currentTitle", ["Current title from profile."]);
    case "custom.savedAnswer":
      return savedAnswer(field, profile);
    case "documents.resume":
      return direct(profile.documents.resumeFileName, "profile.documents.resumeFileName", [
        "Resume upload cannot be performed silently by the extension."
      ]);
    case "documents.coverLetter":
      return direct(profile.documents.coverLetterFileName, "profile.documents.coverLetterFileName", [
        "Cover letter upload cannot be performed silently by the extension."
      ]);
    default:
      return direct(undefined, "none", []);
  }
}

function direct(value: string | undefined, source: string, evidence: string[]): ResolvedAnswer {
  return { value, source, evidence };
}

function booleanAnswer(value: boolean | undefined, field: FieldDescriptor, source: string): ResolvedAnswer {
  if (typeof value !== "boolean") return direct(undefined, source, []);
  const desired = value ? "Yes" : "No";
  const option = field.options.find((candidate) => optionMatches(candidate, desired));
  return direct(option ?? desired, source, [`Boolean answer explicitly saved as ${desired}.`]);
}

function savedAnswer(field: FieldDescriptor, profile: CandidateProfile): ResolvedAnswer {
  const haystack = normalizeText(`${field.label} ${field.context}`);
  const match = profile.savedAnswers.find((answer) =>
    answer.match.some((phrase) => haystack.includes(normalizeText(phrase)))
  );

  if (!match) return direct(undefined, "savedAnswers", []);
  return {
    value: match.answer,
    source: `savedAnswers.${match.id}`,
    evidence: match.evidence,
    savedAnswer: match
  };
}
