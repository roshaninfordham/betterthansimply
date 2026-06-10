import type { CandidateProfile } from "./types";

export const sampleProfile: CandidateProfile = {
  id: "sample-local-profile",
  updatedAt: "2026-06-10T00:00:00.000Z",
  identity: {
    firstName: "Alex",
    lastName: "Morgan",
    preferredName: "Alex"
  },
  contact: {
    email: "alex.morgan@example.com",
    phone: "+1 415 555 0137",
    address: {
      line1: "123 Market Street",
      city: "San Francisco",
      state: "CA",
      postalCode: "94105",
      country: "United States"
    }
  },
  links: {
    linkedin: "https://www.linkedin.com/in/alexmorgan-example",
    github: "https://github.com/alexmorgan-example",
    portfolio: "https://alexmorgan.example.com"
  },
  workAuthorization: {
    usAuthorized: true,
    requiresSponsorship: false,
    countriesAuthorized: ["United States"]
  },
  preferences: {
    salary: "$170,000",
    startDate: "Two weeks after offer acceptance",
    relocation: "Open to remote-first roles and selective relocation.",
    remote: "Remote or hybrid"
  },
  eeo: {
    pronouns: "They/them",
    gender: "Prefer not to say",
    veteran: "I do not wish to answer",
    disability: "I do not wish to answer"
  },
  experience: {
    currentEmployer: "Example Systems",
    currentTitle: "Senior Software Engineer",
    yearsTotal: 8,
    skills: ["TypeScript", "React", "Node.js", "PostgreSQL", "AWS", "Playwright"],
    summary:
      "Senior software engineer focused on TypeScript, product infrastructure, internal tools, and reliable browser automation."
  },
  documents: {
    resumeFileName: "Alex_Morgan_Resume.pdf",
    coverLetterFileName: "Alex_Morgan_Cover_Letter.pdf"
  },
  savedAnswers: [
    {
      id: "ai-tools-experience",
      label: "Experience using AI tools",
      match: ["ai tools", "artificial intelligence", "llm", "generative ai"],
      answer:
        "I use AI tools primarily for code review acceleration, test-case expansion, documentation drafts, and search over internal knowledge. I keep production decisions grounded in source code, telemetry, and human review.",
      sensitive: false,
      evidence: ["Experience summary: reliable browser automation and internal tools."]
    },
    {
      id: "hear-about-job",
      label: "How did you hear about this job?",
      match: ["how did you hear", "source", "referral source"],
      answer: "Company careers page",
      sensitive: false,
      evidence: ["User-saved default answer."]
    }
  ]
};
