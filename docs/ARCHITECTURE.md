# BetterThanSimply Architecture

BetterThanSimply is an accuracy-first job application copilot. The product goal is not blind mass application. The guarantee is:

> Never silently submit an incorrect application.

The extension fills only values it can ground in verified profile data, saved answers, or deterministic rules. Unknown, ambiguous, dangerous, and sensitive fields are moved to review.

## System Shape

```text
Candidate truth graph
  -> deterministic field mapper
  -> ATS adapter registry
  -> browser autofill engine
  -> readback validator
  -> side panel review
  -> receipt vault
```

## Current MVP

- Manifest V3 Chrome extension.
- React side panel review workflow.
- Runtime script injection after optional host permission.
- Deterministic scanner for inputs, labels, ARIA, required state, options, and open shadow roots.
- Greenhouse, Lever, Ashby, Workday, iCIMS, SmartRecruiters, Jobvite, and SuccessFactors detection.
- Sensitive field firewall.
- Dangerous field classification for attestations, legal/background questions, assessments, and CAPTCHA-like flows.
- Local AES-GCM encrypted profile vault.
- Real public ATS smoke probes for Greenhouse, Lever, and Ashby.

## Non-Negotiables

1. Never guess sensitive answers.
2. Never auto-submit without a full validation pass and explicit eligibility.
3. Never scrape LinkedIn.
4. Never bypass CAPTCHA, rate limits, or anti-bot controls.
5. Never let an LLM click, submit, or access the full private profile.
6. Never generate unsupported resume claims.
7. Always show the user what will be submitted.
8. Always save what was submitted when the user captures a receipt.
9. Always measure adapter accuracy by ATS.
10. Prefer deterministic code over AI.

## Permission Model

The extension does not request install-time host access. It uses `activeTab`, `scripting`, and `optional_host_permissions` for known ATS domains and local fixtures. The side panel requests access only when the user scans an active application page.

## Site Policy

`src/core/sitePolicy.ts` is the deterministic gate for platform behavior. Known ATS sites allow assistive autofill and verification, but auto-submit remains disabled. LinkedIn and Indeed are locked to manual-review behavior with no scraping or auto-submit.

## Sensitivity Model

Fields are classified as:

- `normal`: safe deterministic fill when confidence is high.
- `sensitive`: work authorization, sponsorship, salary, relocation, availability.
- `eeoPrivate`: gender, pronouns, veteran, disability, race/ethnicity.
- `dangerous`: attestations, signatures, criminal/background questions, legal agreements, assessments, CAPTCHA-like flows.

Only `normal` high-confidence fields are selected automatically. The rest require user action.

## Next Build Phases

1. Replace the sample profile with full truth graph onboarding.
2. Add fixture lab for ATS and custom React forms.
3. Add resume parse/import and user fact verification.
4. Add ATS-safe DOCX generation and parse-back validation.
5. Add custom question answer drafting with strict JSON, truth checking, and user review.
6. Add receipt capture with screenshots/DOM snapshots when the user opts in.
7. Add guarded auto-submit only after policy, validation, and receipt gates are complete.
