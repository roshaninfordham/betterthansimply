export type PlatformId =
  | "greenhouse"
  | "lever"
  | "ashby"
  | "workday"
  | "icims"
  | "smartrecruiters"
  | "jobvite"
  | "successfactors"
  | "generic";

export type InputKind =
  | "text"
  | "email"
  | "tel"
  | "url"
  | "textarea"
  | "select"
  | "radio"
  | "checkbox"
  | "file"
  | "date"
  | "number"
  | "combobox"
  | "unknown";

export type FieldIntent =
  | "identity.fullName"
  | "identity.firstName"
  | "identity.lastName"
  | "identity.preferredName"
  | "contact.email"
  | "contact.phone"
  | "contact.address.line1"
  | "contact.address.city"
  | "contact.address.state"
  | "contact.address.postalCode"
  | "contact.address.country"
  | "links.linkedin"
  | "links.github"
  | "links.portfolio"
  | "documents.resume"
  | "documents.coverLetter"
  | "workAuthorization.usAuthorized"
  | "workAuthorization.requiresSponsorship"
  | "preferences.salary"
  | "preferences.startDate"
  | "preferences.relocation"
  | "preferences.remote"
  | "eeo.gender"
  | "eeo.pronouns"
  | "eeo.veteran"
  | "eeo.disability"
  | "experience.currentEmployer"
  | "experience.currentTitle"
  | "custom.savedAnswer"
  | "custom.unknown";

export type ConfidenceBand = "high" | "medium" | "low" | "sensitive";

export type PlanAction = "fill" | "review" | "skip" | "unsupported";

export type SensitivityClass = "normal" | "sensitive" | "eeoPrivate" | "dangerous";

export interface SitePolicy {
  domainPattern: string;
  autoFillAllowed: boolean | "manual-review";
  autoSubmitAllowed: boolean;
  scrapingAllowed: boolean;
  notes: string;
}

export interface FieldDescriptor {
  id: string;
  selector: string;
  tagName: string;
  kind: InputKind;
  inputType?: string;
  label: string;
  name?: string;
  placeholder?: string;
  ariaLabel?: string;
  required: boolean;
  disabled: boolean;
  visible: boolean;
  options: string[];
  valuePreview?: string;
  context: string;
  platform: PlatformId;
}

export interface CandidateProfile {
  id: string;
  updatedAt: string;
  identity: {
    firstName: string;
    lastName: string;
    preferredName?: string;
  };
  contact: {
    email: string;
    phone: string;
    address: {
      line1?: string;
      city: string;
      state: string;
      postalCode?: string;
      country: string;
    };
  };
  links: {
    linkedin?: string;
    github?: string;
    portfolio?: string;
  };
  workAuthorization: {
    usAuthorized?: boolean;
    requiresSponsorship?: boolean;
    countriesAuthorized: string[];
  };
  preferences: {
    salary?: string;
    startDate?: string;
    relocation?: string;
    remote?: string;
  };
  eeo: {
    gender?: string;
    pronouns?: string;
    veteran?: string;
    disability?: string;
  };
  experience: {
    currentEmployer?: string;
    currentTitle?: string;
    yearsTotal?: number;
    skills: string[];
    summary?: string;
  };
  documents: {
    resumeFileName?: string;
    coverLetterFileName?: string;
  };
  savedAnswers: SavedAnswer[];
}

export interface SavedAnswer {
  id: string;
  label: string;
  match: string[];
  answer: string;
  sensitive: boolean;
  evidence: string[];
}

export interface MatchEvidence {
  source: "label" | "name" | "placeholder" | "type" | "context" | "savedAnswer" | "platform";
  text: string;
}

export interface PlanItem {
  fieldId: string;
  selector: string;
  intent: FieldIntent;
  label: string;
  kind: InputKind;
  required: boolean;
  value?: string;
  optionValue?: string;
  confidence: ConfidenceBand;
  score: number;
  action: PlanAction;
  sensitive: boolean;
  sensitivity: SensitivityClass;
  reason: string;
  evidence: MatchEvidence[];
}

export interface FillPlan {
  platform: PlatformId;
  createdAt: string;
  fields: FieldDescriptor[];
  items: PlanItem[];
  summary: {
    total: number;
    fillable: number;
    review: number;
    unsupported: number;
    skipped: number;
    sensitive: number;
  };
}

export interface PageScan {
  url: string;
  title: string;
  platform: PlatformId;
  policy: SitePolicy;
  fields: FieldDescriptor[];
  scannedAt: string;
}

export interface FillResult {
  fieldId: string;
  ok: boolean;
  action: PlanAction;
  message: string;
}

export interface VerificationIssue {
  fieldId?: string;
  severity: "blocking" | "review" | "info";
  message: string;
}

export interface VerificationReport {
  status: "pass" | "review" | "blocked";
  checkedAt: string;
  filledCount: number;
  issueCount: number;
  issues: VerificationIssue[];
}

export type RuntimeRequest =
  | { type: "BTS_SCAN_PAGE" }
  | { type: "BTS_FILL_FIELDS"; items: PlanItem[] }
  | { type: "BTS_VERIFY_PAGE"; items: PlanItem[] }
  | { type: "BTS_CAPTURE_RECEIPT" };

export type RuntimeResponse =
  | { ok: true; scan: PageScan }
  | { ok: true; results: FillResult[] }
  | { ok: true; report: VerificationReport }
  | { ok: true; receipt: ApplicationReceipt }
  | { ok: false; error: string };

export interface ApplicationReceipt {
  id: string;
  url: string;
  title: string;
  platform: PlatformId;
  capturedAt: string;
  confirmationText?: string;
  answers: Array<Pick<PlanItem, "fieldId" | "label" | "intent" | "value" | "confidence">>;
}
