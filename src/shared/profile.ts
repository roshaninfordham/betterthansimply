import { z } from "zod";
import type { CandidateProfile } from "./types";
export { sampleProfile } from "./sampleProfile";

export const candidateProfileSchema = z.object({
  id: z.string(),
  updatedAt: z.string(),
  identity: z.object({
    firstName: z.string().min(1),
    lastName: z.string().min(1),
    preferredName: z.string().optional()
  }),
  contact: z.object({
    email: z.string().email(),
    phone: z.string().min(7),
    address: z.object({
      line1: z.string().optional(),
      city: z.string().min(1),
      state: z.string().min(1),
      postalCode: z.string().optional(),
      country: z.string().min(1)
    })
  }),
  links: z.object({
    linkedin: z.string().url().optional(),
    github: z.string().url().optional(),
    portfolio: z.string().url().optional()
  }),
  workAuthorization: z.object({
    usAuthorized: z.boolean().optional(),
    requiresSponsorship: z.boolean().optional(),
    countriesAuthorized: z.array(z.string())
  }),
  preferences: z.object({
    salary: z.string().optional(),
    startDate: z.string().optional(),
    relocation: z.string().optional(),
    remote: z.string().optional()
  }),
  eeo: z.object({
    gender: z.string().optional(),
    pronouns: z.string().optional(),
    veteran: z.string().optional(),
    disability: z.string().optional()
  }),
  experience: z.object({
    currentEmployer: z.string().optional(),
    currentTitle: z.string().optional(),
    yearsTotal: z.number().optional(),
    skills: z.array(z.string()),
    summary: z.string().optional()
  }),
  documents: z.object({
    resumeFileName: z.string().optional(),
    coverLetterFileName: z.string().optional()
  }),
  savedAnswers: z.array(
    z.object({
      id: z.string(),
      label: z.string(),
      match: z.array(z.string()),
      answer: z.string(),
      sensitive: z.boolean(),
      evidence: z.array(z.string())
    })
  )
});

export function validateProfile(profile: CandidateProfile): CandidateProfile {
  return candidateProfileSchema.parse(profile);
}
