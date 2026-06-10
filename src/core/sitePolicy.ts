import type { SitePolicy } from "../shared/types";

const knownAtsPolicy: Omit<SitePolicy, "domainPattern"> = {
  autoFillAllowed: true,
  autoSubmitAllowed: false,
  scrapingAllowed: false,
  notes: "Assistive autofill and verification only. Auto-submit is disabled until a site-specific policy allows it."
};

export const sitePolicies: SitePolicy[] = [
  {
    domainPattern: "*.linkedin.com",
    autoFillAllowed: "manual-review",
    autoSubmitAllowed: false,
    scrapingAllowed: false,
    notes: "No scraping or auto-submit. Only user-directed review workflows are allowed."
  },
  {
    domainPattern: "*.indeed.com",
    autoFillAllowed: "manual-review",
    autoSubmitAllowed: false,
    scrapingAllowed: false,
    notes: "Automation is blocked outside official/vendor flows. Do not auto-submit."
  },
  { domainPattern: "*.greenhouse.io", ...knownAtsPolicy },
  { domainPattern: "*.lever.co", ...knownAtsPolicy },
  { domainPattern: "*.ashbyhq.com", ...knownAtsPolicy },
  { domainPattern: "*.myworkdayjobs.com", ...knownAtsPolicy },
  { domainPattern: "*.workdayjobs.com", ...knownAtsPolicy },
  { domainPattern: "*.icims.com", ...knownAtsPolicy },
  { domainPattern: "*.smartrecruiters.com", ...knownAtsPolicy },
  { domainPattern: "*.jobvite.com", ...knownAtsPolicy },
  { domainPattern: "*.successfactors.com", ...knownAtsPolicy },
  {
    domainPattern: "localhost",
    autoFillAllowed: true,
    autoSubmitAllowed: false,
    scrapingAllowed: false,
    notes: "Local fixture and development pages."
  },
  {
    domainPattern: "127.0.0.1",
    autoFillAllowed: true,
    autoSubmitAllowed: false,
    scrapingAllowed: false,
    notes: "Local fixture and development pages."
  }
];

export function policyForUrl(url: string): SitePolicy {
  const host = safeHost(url);
  const policy = sitePolicies.find((entry) => hostMatches(entry.domainPattern, host));

  return (
    policy ?? {
      domainPattern: host || "unknown",
      autoFillAllowed: "manual-review",
      autoSubmitAllowed: false,
      scrapingAllowed: false,
      notes: "Unknown site. Require explicit user review and do not auto-submit."
    }
  );
}

function safeHost(url: string): string {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return "";
  }
}

function hostMatches(pattern: string, host: string): boolean {
  const normalized = pattern.toLowerCase();
  if (normalized.startsWith("*.")) {
    const suffix = normalized.slice(2);
    return host === suffix || host.endsWith(`.${suffix}`);
  }
  return host === normalized;
}
