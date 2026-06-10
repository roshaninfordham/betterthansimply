import { createFillPlan } from "../core/plan";
import { sampleProfile } from "../shared/sampleProfile";
import type { RuntimeRequest, RuntimeResponse } from "../shared/types";
import { captureReceipt, fillFields, verifyPage } from "./fill";
import { scanPage } from "./dom";

function handleRequest(request: RuntimeRequest): RuntimeResponse {
  if (request.type === "BTS_SCAN_PAGE") {
    return { ok: true, scan: scanPage() };
  }

  if (request.type === "BTS_FILL_FIELDS") {
    return { ok: true, results: fillFields(request.items) };
  }

  if (request.type === "BTS_VERIFY_PAGE") {
    return { ok: true, report: verifyPage(request.items) };
  }

  if (request.type === "BTS_CAPTURE_RECEIPT") {
    return { ok: true, receipt: captureReceipt() };
  }

  return { ok: false, error: "Unsupported BetterThanSimply request." };
}

if (typeof chrome !== "undefined" && chrome.runtime?.onMessage) {
  chrome.runtime.onMessage.addListener((request: RuntimeRequest, _sender, sendResponse) => {
    try {
      sendResponse(handleRequest(request));
    } catch (error) {
      sendResponse({ ok: false, error: error instanceof Error ? error.message : "Unknown content script error." });
    }
    return true;
  });
}

declare global {
  interface Window {
    __BTS_TEST__?: {
      scanPage: typeof scanPage;
      planWithSampleProfile: () => ReturnType<typeof createFillPlan>;
      fillSampleSafeFields: () => ReturnType<typeof fillFields>;
      verifySamplePlan: () => ReturnType<typeof verifyPage>;
    };
  }
}

window.__BTS_TEST__ = {
  scanPage,
  planWithSampleProfile: () => {
    const scan = scanPage();
    return createFillPlan(scan.fields, sampleProfile, scan.platform);
  },
  fillSampleSafeFields: () => {
    const scan = scanPage();
    const plan = createFillPlan(scan.fields, sampleProfile, scan.platform);
    return fillFields(plan.items.filter((item) => item.action === "fill"));
  },
  verifySamplePlan: () => {
    const scan = scanPage();
    const plan = createFillPlan(scan.fields, sampleProfile, scan.platform);
    return verifyPage(plan.items.filter((item) => item.action === "fill"));
  }
};
