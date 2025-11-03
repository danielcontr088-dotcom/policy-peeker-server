// content.js
const TRIGGERS = [
  /terms\s+and\s+conditions/i,
  /terms\s+of\s+service/i,
  /terms\s+of\s+use/i,
  /privacy\s+policy/i,
  /cookie\s+policy/i,
  /polic(y|ies)/i,
  /end\s+user\s+license\s+agreement/i,
];

function findTriggerText() {
  const text = document.body.innerText || "";
  for (const re of TRIGGERS) {
    if (re.test(text)) return true;
  }
  return false;
}

function createFloatingPrompt() {
  if (document.getElementById("__policy_peeker_prompt")) return;

  const container = document.createElement("div");
  container.id = "__policy_peeker_prompt";
  container.style.position = "fixed";
  container.style.bottom = "18px";
  container.style.right = "18px";
  container.style.zIndex = "2147483647";
  container.style.background = "#0b2545";
  container.style.color = "#fff";
  container.style.padding = "8px 10px";
  container.style.borderRadius = "8px";
  container.style.boxShadow = "0 4px 12px rgba(0,0,0,0.2)";
  container.style.fontFamily = "Arial, sans-serif";
  container.style.fontSize = "13px";

  container.innerHTML = `
    <div style="display:flex;gap:8px;align-items:center;">
      <div style="font-weight:600">Policy Peeker</div>
      <button id="__policy_peeker_scan_btn" style="margin-left:8px;padding:6px 8px;border:none;border-radius:6px;background:#fff;color:#0b2545;cursor:pointer;">Scan Terms</button>
      <button id="__policy_peeker_close" title="close" style="margin-left:6px;padding:6px;border:none;border-radius:6px;background:transparent;color:#fff;cursor:pointer;">✕</button>
    </div>
    <div style="font-size:12px;margin-top:6px;color:#d9e6ff">Found possible terms on this page.</div>
  `;

  document.body.appendChild(container);

  document.getElementById("__policy_peeker_close").addEventListener("click", () => {
    container.remove();
  });

  document.getElementById("__policy_peeker_scan_btn").addEventListener("click", async () => {
    const pageText = document.body.innerText || "";
    chrome.runtime.sendMessage({ action: "summarize_from_content", text: pageText }, (response) => {
      if (response?.ok) {
        container.innerHTML = `<div style="color:#b8ffd6">Scan requested — check the extension popup for results.</div>`;
        setTimeout(() => container.remove(), 3000);
      } else {
        container.innerHTML = `<div style="color:#ffd6d6">Could not request scan. Open popup and try there.</div>`;
      }
    });
  });
}

if (findTriggerText()) createFloatingPrompt();
setTimeout(() => { if (findTriggerText()) createFloatingPrompt(); }, 1500);
