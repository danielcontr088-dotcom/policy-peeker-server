// background.js
const BACKEND_URL_DEFAULT = "http://localhost:3000/summarize";

async function callBackendSummarize(text, language = "en", backendUrl = BACKEND_URL_DEFAULT) {
  const payload = { text, language };
  const res = await fetch(backendUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`Backend error: ${res.statusText}`);
  return res.json();
}

function saveHistoryItem(item) {
  const key = "scanHistory";
  chrome.storage.local.get([key], (data) => {
    const arr = Array.isArray(data[key]) ? data[key] : [];
    arr.unshift(item);
    if (arr.length > 100) arr.length = 100;
    chrome.storage.local.set({ [key]: arr });
  });
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === "summarize_from_content" || message.action === "summarize_from_popup") {
    const { text, language } = message;
    (async () => {
      try {
        const result = await callBackendSummarize(text, language || "en");
        const record = {
          id: Date.now(),
          timestamp: new Date().toISOString(),
          url: sender?.tab?.url || (message.url || ""),
          language: language || "en",
          result,
        };
        saveHistoryItem(record);
        chrome.runtime.sendMessage({ action: "summarize_result", record });
      } catch (err) {
        console.error("Background summarize error:", err);
        chrome.runtime.sendMessage({ action: "summarize_error", message: err.message || String(err) });
      }
    })();
    sendResponse({ ok: true });
    return true;
  }
});
