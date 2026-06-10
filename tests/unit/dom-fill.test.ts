import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFillPlan } from "../../src/core/plan";
import { fillFields, verifyPage } from "../../src/content/fill";
import { scanPage } from "../../src/content/dom";
import { sampleProfile } from "../../src/shared/sampleProfile";

beforeEach(() => {
  document.body.innerHTML = "";
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
    x: 0,
    y: 0,
    width: 180,
    height: 32,
    top: 0,
    right: 180,
    bottom: 32,
    left: 0,
    toJSON: () => ({})
  } as DOMRect);
});

describe("DOM scan, fill, and verify", () => {
  it("scans labels, fills safe fields, and verifies values", () => {
    document.body.innerHTML = `
      <form>
        <label for="first">First Name*</label>
        <input id="first" name="first_name" required />
        <label for="email">Email*</label>
        <input id="email" type="email" required />
        <label for="linkedin">LinkedIn Profile</label>
        <input id="linkedin" />
      </form>
    `;

    const scan = scanPage(document);
    const plan = createFillPlan(scan.fields, sampleProfile, scan.platform);
    const safeItems = plan.items.filter((item) => item.action === "fill");
    const results = fillFields(safeItems);
    const report = verifyPage(safeItems);

    expect(scan.fields).toHaveLength(3);
    expect(results.every((result) => result.ok)).toBe(true);
    expect((document.getElementById("first") as HTMLInputElement).value).toBe("Alex");
    expect((document.getElementById("email") as HTMLInputElement).value).toBe("alex.morgan@example.com");
    expect(report.status).toBe("pass");
  });

  it("reports empty required fields as blocking verification issues", () => {
    document.body.innerHTML = `
      <form>
        <label for="first">First Name*</label>
        <input id="first" name="first_name" required />
        <label for="unknown">Required Custom Question*</label>
        <textarea id="unknown" required></textarea>
      </form>
    `;

    const scan = scanPage(document);
    const plan = createFillPlan(scan.fields, sampleProfile, scan.platform);
    fillFields(plan.items.filter((item) => item.action === "fill"));
    const report = verifyPage(plan.items);

    expect(report.status).toBe("blocked");
    expect(report.issues.some((issue) => issue.message.includes("Required field is empty"))).toBe(true);
  });
});
