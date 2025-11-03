// popup.js
const scanButton = document.getElementById("scanButton");
const statusEl = document.getElementById("status");
const resultArea = document.getElementById("resultArea");
const summaryParagraph = document.getElementById("summaryParagraph");
const bulletsList = document.getElementById("bullets");
const ratingEl = document.getElementById("rating");
const downloadBtn = document.getElementById("downloadBtn");
const historyList = document.getElementById("historyList");
const clearHistoryBtn = document.getElementById("clearHistoryBtn");
const offlineBox = document.getElementById("offline");
const langSelect = document.getElementById("langSelect");

const BACKGROUND_MSG_SUMMARIZE = "summarize_from_popup";
const BACKEND_URL_STORAGE_KEY = "backendUrl";

let latestRecord = null;

function setStatus(text, isError = false, showSpinner = false) {
  statusEl.innerHTML = "";
  if (showSpinner) {
    const s = document.createElement("span");
    s.className = "spinner";
    statusEl.appendChild(s);
  }
  const t = document.createElement("span");
  t.textContent = text;
  if (isError) t.style.color = "#c00";
  statusEl.appendChild(t);
}

function loadHistory() {
  chrome.storage.local.get(["scanHistory"], (data) => {
    const arr = Array.isArray(data.scanHistory) ? data.scanHistory : [];
    historyList.innerHTML = "";
    arr.forEach(item => {
      const li = document.createElement("li");
      const left = document.createElement("div");
      left.textContent = `${new Date(item.timestamp).toLocaleString()} - ${item.url ? new URL(item.url).hostname : "page"}`;
      const del = document.createElement("button");
      del.textContent = "✖";
      del.title = "Delete";
      del.addEventListener("click", () => {
        deleteHistoryItem(item.id);
      });
      li.appendChild(left);
      li.appendChild(del);
      historyList.appendChild(li);
    });
  });
}

function deleteHistoryItem(id) {
  chrome.storage.local.get(["scanHistory"], (data) => {
    const arr = Array.isArray(data.scanHistory) ? data.scanHistory : [];
    const filtered = arr.filter(x => x.id !== id);
    chrome.storage.local.set({ scanHistory: filtered }, loadHistory);
  });
}

clearHistoryBtn.addEventListener("click", () => {
  chrome.storage.local.set({ scanHistory: [] }, loadHistory);
});

chrome.runtime.onMessage.addListener((message) => {
  if (message.action === "summarize_result" && message.record) {
    showResult(message.record.result);
    latestRecord = message.record;
    loadHistory();
  } else if (message.action === "summarize_error") {
    showOfflineOrError(message.message || "Error");
  }
});

function showOfflineOrError(msg) {
  resultArea.classList.add("hidden");
  offlineBox.classList.remove("hidden");
  offlineBox.textContent = "⚠️ Cannot connect to internet";
  setStatus("");
}

function showResult(result) {
  offlineBox.classList.add("hidden");
  resultArea.classList.remove("hidden");
  setStatus("✅ Scan complete");
  summaryParagraph.textContent = result.summary || "";
  bulletsList.innerHTML = "";
  (result.bullets || []).forEach(b => {
    const li = document.createElement("li");
    let icon = "";
    if (b.type === "pro") icon = "✓ ";
    else if (b.type === "con") icon = "✖ ";
    else if (b.type === "warning") icon = "⚠ ";
    li.textContent = icon + b.text;
    bulletsList.appendChild(li);
  });
  ratingEl.textContent = "Rating: " + (result.rating || "Unknown");
}

downloadBtn.addEventListener("click", () => {
  if (!latestRecord) return;
  const data = JSON.stringify(latestRecord, null, 2);
  const blob = new Blob([data], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `policy_peeker_scan_${latestRecord.id || Date.now()}.json`;
  a.click();
  URL.revokeObjectURL(url);
});

scanButton.addEventListener("click", async () => {
  setStatus("🔍 Scanning page...", false, true);
  resultArea.classList.add("hidden");
  offlineBox.classList.add("hidden");
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const injection = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => document.body.innerText
    });
    const pageText = injection?.[0]?.result || "";
    if (!pageText || pageText.trim().length < 50) {
      setStatus("No enough text on this page to summarize.", true);
      return;
    }

    chrome.runtime.sendMessage({ action: "summarize_from_popup", text: pageText, language: langSelect.value }, (ack) => {
      if (!ack || !ack.ok) {
        showOfflineOrError("Could not send request");
      } else {
        setStatus("Requested summary. Waiting for results...", false, true);
      }
    });

  } catch (err) {
    console.error("Scan error:", err);
    showOfflineOrError(err.message || "Error");
  }
});

document.addEventListener("DOMContentLoaded", () => {
  loadHistory();
  chrome.storage.local.get(["languagePref"], (data) => {
    if (data.languagePref) langSelect.value = data.languagePref;
  });
});

langSelect.addEventListener("change", () => {
  chrome.storage.local.set({ languagePref: langSelect.value });
});
