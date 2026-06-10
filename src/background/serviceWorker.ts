chrome.runtime.onInstalled.addListener(() => {
  chrome.sidePanel
    ?.setPanelBehavior({ openPanelOnActionClick: true })
    .catch((error) => console.warn("BetterThanSimply side panel behavior failed", error));
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== "BTS_SAVE_RECEIPT") return false;

  const receipt = message.receipt;
  const key = "btsApplicationReceipts";

  chrome.storage.local.get([key]).then((current) => {
    const receipts = Array.isArray(current[key]) ? current[key] : [];
    return chrome.storage.local.set({ [key]: [receipt, ...receipts].slice(0, 100) });
  }).then(
    () => sendResponse({ ok: true }),
    (error) => sendResponse({ ok: false, error: error instanceof Error ? error.message : "Unable to save receipt." })
  );

  return true;
});
