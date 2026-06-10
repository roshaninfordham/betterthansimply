import { describe, expect, it } from "vitest";
import { createFillPlan } from "../../src/core/plan";
import { sampleProfile } from "../../src/shared/sampleProfile";
import type { FieldDescriptor } from "../../src/shared/types";

function field(overrides: Partial<FieldDescriptor>): FieldDescriptor {
  return {
    id: "field-1",
    selector: "[data-bts-field-id='field-1']",
    tagName: "input",
    kind: "text",
    label: "",
    required: false,
    disabled: false,
    visible: true,
    options: [],
    context: "",
    platform: "generic",
    ...overrides
  };
}

describe("deterministic fill planning", () => {
  it("maps common identity and contact fields with high confidence", () => {
    const plan = createFillPlan(
      [
        field({ id: "first", label: "First Name", selector: "[data-bts-field-id='first']" }),
        field({ id: "last", label: "Last Name", selector: "[data-bts-field-id='last']" }),
        field({ id: "email", kind: "email", inputType: "email", label: "Email", selector: "[data-bts-field-id='email']" })
      ],
      sampleProfile,
      "greenhouse"
    );

    expect(plan.summary.fillable).toBe(3);
    expect(plan.items.map((item) => item.intent).sort()).toEqual(["contact.email", "identity.firstName", "identity.lastName"].sort());
    expect(plan.items.every((item) => item.confidence === "high")).toBe(true);
  });

  it("marks sponsorship and authorization as sensitive review fields", () => {
    const plan = createFillPlan(
      [
        field({
          id: "sponsor",
          label: "Will you now or in the future require visa sponsorship in order to work in the US?",
          kind: "select",
          options: ["Select...", "Yes", "No"],
          selector: "[data-bts-field-id='sponsor']"
        })
      ],
      sampleProfile,
      "greenhouse"
    );

    expect(plan.items[0].intent).toBe("workAuthorization.requiresSponsorship");
    expect(plan.items[0].confidence).toBe("sensitive");
    expect(plan.items[0].action).toBe("review");
    expect(plan.items[0].optionValue).toBe("No");
  });

  it("uses saved answers only when the page question matches stored evidence", () => {
    const plan = createFillPlan(
      [
        field({
          id: "ai",
          label: "In 3-5 sentences, describe your experience using AI tools to build applications.",
          kind: "textarea",
          tagName: "textarea",
          selector: "[data-bts-field-id='ai']"
        })
      ],
      sampleProfile,
      "greenhouse"
    );

    expect(plan.items[0].intent).toBe("custom.savedAnswer");
    expect(plan.items[0].action).toBe("fill");
    expect(plan.items[0].value).toContain("AI tools");
  });

  it("blocks file uploads from silent autofill", () => {
    const plan = createFillPlan(
      [field({ id: "resume", kind: "file", inputType: "file", label: "Resume/CV", selector: "[data-bts-field-id='resume']" })],
      sampleProfile,
      "lever"
    );

    expect(plan.items[0].intent).toBe("documents.resume");
    expect(plan.items[0].action).toBe("unsupported");
  });

  it("classifies attestations as dangerous review-only fields", () => {
    const plan = createFillPlan(
      [
        field({
          id: "certify",
          kind: "checkbox",
          inputType: "checkbox",
          label: "I certify that all information in this application is true and complete.",
          selector: "[data-bts-field-id='certify']"
        })
      ],
      sampleProfile,
      "generic"
    );

    expect(plan.items[0].sensitivity).toBe("dangerous");
    expect(plan.items[0].action).not.toBe("fill");
  });
});
