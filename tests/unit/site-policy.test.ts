import { describe, expect, it } from "vitest";
import { policyForUrl } from "../../src/core/sitePolicy";

describe("site policy registry", () => {
  it("allows assistive ATS autofill but keeps auto-submit disabled", () => {
    const policy = policyForUrl("https://boards.greenhouse.io/example/jobs/123");

    expect(policy.autoFillAllowed).toBe(true);
    expect(policy.autoSubmitAllowed).toBe(false);
    expect(policy.scrapingAllowed).toBe(false);
  });

  it("locks LinkedIn to manual review without scraping or auto-submit", () => {
    const policy = policyForUrl("https://www.linkedin.com/jobs/view/123");

    expect(policy.autoFillAllowed).toBe("manual-review");
    expect(policy.autoSubmitAllowed).toBe(false);
    expect(policy.scrapingAllowed).toBe(false);
  });

  it("defaults unknown sites to manual-review behavior", () => {
    const policy = policyForUrl("https://careers.example.com/jobs/123");

    expect(policy.autoFillAllowed).toBe("manual-review");
    expect(policy.autoSubmitAllowed).toBe(false);
  });
});
