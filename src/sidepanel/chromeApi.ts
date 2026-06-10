import type {
  ApplicationReceipt,
  FillResult,
  PageScan,
  PlanItem,
  RuntimeRequest,
  RuntimeResponse,
  VerificationReport
} from "../shared/types";

export interface ActiveTabInfo {
  id: number;
  url: string;
  title: string;
}

export async function getActiveTab(): Promise<ActiveTabInfo> {
  assertChrome();
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id || !tab.url) throw new Error("No active browser tab is available.");
  return { id: tab.id, url: tab.url, title: tab.title ?? "" };
}

export async function scanActiveTab(): Promise<PageScan> {
  const response = await sendWithAutoInjection({ type: "BTS_SCAN_PAGE" });
  if (!response.ok || !("scan" in response)) throw new Error(response.ok ? "Unexpected scan response." : response.error);
  return response.scan;
}

export async function fillActiveTab(items: PlanItem[]): Promise<FillResult[]> {
  const response = await sendWithAutoInjection({ type: "BTS_FILL_FIELDS", items });
  if (!response.ok || !("results" in response)) throw new Error(response.ok ? "Unexpected fill response." : response.error);
  return response.results;
}

export async function verifyActiveTab(items: PlanItem[]): Promise<VerificationReport> {
  const response = await sendWithAutoInjection({ type: "BTS_VERIFY_PAGE", items });
  if (!response.ok || !("report" in response)) throw new Error(response.ok ? "Unexpected verification response." : response.error);
  return response.report;
}

export async function saveReceipt(receipt: ApplicationReceipt): Promise<void> {
  assertChrome();
  await chrome.runtime.sendMessage({ type: "BTS_SAVE_RECEIPT", receipt });
}

async function sendWithAutoInjection(request: RuntimeRequest): Promise<RuntimeResponse> {
  const tab = await getActiveTab();
  try {
    return await sendMessage(tab.id, request);
  } catch (firstError) {
    await requestPermissionAndInject(tab);
    try {
      return await sendMessage(tab.id, request);
    } catch (secondError) {
      throw secondError instanceof Error ? secondError : firstError;
    }
  }
}

async function sendMessage(tabId: number, request: RuntimeRequest): Promise<RuntimeResponse> {
  return chrome.tabs.sendMessage(tabId, request);
}

async function requestPermissionAndInject(tab: ActiveTabInfo): Promise<void> {
  const origin = originPattern(tab.url);
  const hasPermission = await chrome.permissions.contains({ origins: [origin] });
  if (!hasPermission) {
    const granted = await chrome.permissions.request({ origins: [origin] });
    if (!granted) throw new Error(`Permission denied for ${origin}.`);
  }

  await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    files: ["content/contentScript.js"]
  });
}

function originPattern(url: string): string {
  const parsed = new URL(url);
  if (!["http:", "https:"].includes(parsed.protocol)) throw new Error("This page cannot be automated by a Chrome extension.");
  return `${parsed.origin}/*`;
}

function assertChrome(): void {
  if (typeof chrome === "undefined" || !chrome.tabs) {
    throw new Error("Chrome extension APIs are not available in this context.");
  }
}
