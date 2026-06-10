import type { PlatformId } from "../shared/types";

export interface PlatformAdapter {
  id: PlatformId;
  label: string;
  urlPatterns: RegExp[];
  fieldBoosts: Array<{ intentHint: string; pattern: RegExp; boost: number }>;
}

export const platformAdapters: PlatformAdapter[] = [
  {
    id: "greenhouse",
    label: "Greenhouse",
    urlPatterns: [/boards\.greenhouse\.io/i, /job-boards\.greenhouse\.io/i],
    fieldBoosts: [
      { intentHint: "documents.resume", pattern: /resume|cv/i, boost: 10 },
      { intentHint: "links.linkedin", pattern: /linkedin profile/i, boost: 8 }
    ]
  },
  {
    id: "lever",
    label: "Lever",
    urlPatterns: [/jobs\.lever\.co/i],
    fieldBoosts: [
      { intentHint: "identity.fullName", pattern: /\bfull name\b|\bname\b/i, boost: 8 },
      { intentHint: "documents.resume", pattern: /resume|cv/i, boost: 10 }
    ]
  },
  {
    id: "ashby",
    label: "Ashby",
    urlPatterns: [/jobs\.ashbyhq\.com/i],
    fieldBoosts: [
      { intentHint: "identity.fullName", pattern: /\bfull name\b|\bname\b/i, boost: 8 },
      { intentHint: "documents.resume", pattern: /resume|cv/i, boost: 10 }
    ]
  },
  {
    id: "workday",
    label: "Workday",
    urlPatterns: [/myworkdayjobs\.com/i, /workdayjobs\.com/i],
    fieldBoosts: [
      { intentHint: "contact.email", pattern: /email address/i, boost: 6 },
      { intentHint: "experience.currentTitle", pattern: /job title|current title/i, boost: 6 }
    ]
  },
  {
    id: "icims",
    label: "iCIMS",
    urlPatterns: [/icims\.com/i],
    fieldBoosts: []
  },
  {
    id: "smartrecruiters",
    label: "SmartRecruiters",
    urlPatterns: [/smartrecruiters\.com/i],
    fieldBoosts: []
  },
  {
    id: "jobvite",
    label: "Jobvite",
    urlPatterns: [/jobvite\.com/i],
    fieldBoosts: []
  },
  {
    id: "successfactors",
    label: "SuccessFactors",
    urlPatterns: [/successfactors\.com/i, /sapsf\./i],
    fieldBoosts: []
  }
];

export function detectPlatform(url: string): PlatformId {
  const adapter = platformAdapters.find((candidate) => candidate.urlPatterns.some((pattern) => pattern.test(url)));
  return adapter?.id ?? "generic";
}

export function getPlatformAdapter(platform: PlatformId): PlatformAdapter | undefined {
  return platformAdapters.find((adapter) => adapter.id === platform);
}
