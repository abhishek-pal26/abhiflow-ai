"use strict";

const STORAGE_KEY = "abhiflow_ai_sessions_v1";
const PREFS_KEY = "abhiflow_ai_prefs_v1";

// --- BEGINNER QUICK-START DECK (F-03) ---
const STARTERS = {
  office: [
    {
      tag: "Excel Formula",
      title: "XLOOKUP + Error Handling",
      desc: "Sheet1 aur Sheet2 match karke rate fetch karne ka formula banao.",
      prompt:
        "Mujhe Excel mein XLOOKUP formula chahiye jo Sheet1 ke Column A (Item Code) ko Sheet2 ke Column A se match kare aur Column C (Rate) laye. Agar match na mile to 'Not Found' dikhaye."
    },
    {
      tag: "Tally Prime",
      title: "GST Purchase Entry Logic",
      desc: "CGST/SGST vs IGST voucher aur ledger rules step-by-step samjhao.",
      prompt:
        "Tally Prime mein inter-state aur intra-state GST purchase voucher entry karne ke liye sahi ledger creation aur step-by-step logic notes do."
    },
    {
      tag: "Excel MIS",
      title: "Monthly SUMIFS Summary Table",
      desc: "Date aur Party-wise sales total nikalne ka dynamic formula.",
      prompt:
        "Mere paas Excel mein Date (Col A), Party Name (Col B), aur Amount (Col C) hai. Mujhe SUMIFS formula aur clean monthly MIS summary table structure do."
    },
    {
      tag: "Office Email",
      title: "Payment Reminder Draft",
      desc: "Polite aur professional pending invoice follow-up email likho.",
      prompt:
        "Ek polite aur professional payment reminder email draft likho pending invoice follow-up ke liye jisme Invoice No., Date, Amount aur Due Date ke placeholders hon."
    }
  ],
  general: [
    {
      tag: "Summarize",
      title: "Bullet-Point Summary",
      desc: "Kisi bhi lambe text ya notes ko 5 crisp action points mein badlo.",
      prompt:
        "Main neeche ek note paste karunga—use 5 short bullet points aur ek clear Action Checklist table mein summarize karna. Pehle batao main text bhejun?"
    },
    {
      tag: "Bilingual Proofing",
      title: "Hinglish to Professional English",
      desc: "Apne message ya email ko polite corporate English mein sudharo.",
      prompt:
        "Is message ko polite aur professional English mein rewrite karo aur 2 options (Short & Detailed) do: 'Sir aaj ka data ready ho gaya hai, please check karke confirm kar dijiye.'"
    },
    {
      tag: "Checklist",
      title: "Daily Work Checklist",
      desc: "Office ya freelance kaam ke liye priority-wise checklist banao.",
      prompt:
        "Office operations aur MIS reporting ke liye ek daily morning-to-evening priority checklist Markdown table ke format mein banao."
    },
    {
      tag: "Comparison",
      title: "Structured Decision Table",
      desc: "Do options ke pros, cons aur best use-case compare karo.",
      prompt:
        "MS Excel vs Google Sheets ko small office daily reporting ke liye ek clean comparison table mein compare karo (Speed, Formulas, Sharing, Automation)."
    }
  ]
};

// --- STATE ---
let prefs = loadPrefs();
let sessions = loadSessions();
let activeSessionId = sessions[0]?.id || null;
let currentArtifacts = [];
let activeArtifactIdx = 0;
let isSending = false;

// --- DOM ELEMENTS ---
const sidebar = document.getElementById("sidebar");
const historyList = document.getElementById("historyList");
const newChatBtn = document.getElementById("newChatBtn");
const clearHistoryBtn = document.getElementById("clearHistoryBtn");
const menuToggleBtn = document.getElementById("menuToggleBtn");

const modeOfficeBtn = document.getElementById("modeOfficeBtn");
const modeGeneralBtn = document.getElementById("modeGeneralBtn");
const langBtns = Array.from(document.querySelectorAll(".lang-btn"));
const themeToggleBtn = document.getElementById("themeToggleBtn");
const toggleArtifactBtn = document.getElementById("toggleArtifactBtn");

const autoRedactToggle = document.getElementById("autoRedactToggle");
const redactNowBtn = document.getElementById("redactNowBtn");
const piiAlertBadge = document.getElementById("piiAlertBadge");

const welcomeDeck = document.getElementById("welcomeDeck");
const modeSubtitle = document.getElementById("modeSubtitle");
const starterGrid = document.getElementById("starterGrid");
const chatMessages = document.getElementById("chatMessages");

const chatForm = document.getElementById("chatForm");
const promptInput = document.getElementById("promptInput");
const charCount = document.getElementById("charCount");
const statusIndicator = document.getElementById("statusIndicator");
const sendBtn = document.getElementById("sendBtn");

const artifactPanel = document.getElementById("artifactPanel");
const artifactTitle = document.getElementById("artifactTitle");
const artifactTabs = document.getElementById("artifactTabs");
const artifactContent = document.getElementById("artifactContent");
const closeArtifactBtn = document.getElementById("closeArtifactBtn");
const copyArtifactBtn = document.getElementById("copyArtifactBtn");
const exportTxtBtn = document.getElementById("exportTxtBtn");
const exportCsvBtn = document.getElementById("exportCsvBtn");
const toastEl = document.getElementById("toast");

// --- STORAGE HELPERS ---
function loadPrefs() {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (raw) {
      return Object.assign(
        { mode: "office", language: "hinglish", theme: "light", autoRedact: true },
        JSON.parse(raw)
      );
    }
  } catch (_) {}
  return { mode: "office", language: "hinglish", theme: "light", autoRedact: true };
}

function savePrefs() {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch (_) {}
}

function loadSessions() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (_) {
    return [];
  }
}

function saveSessions() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions.slice(0, 30)));
  } catch (_) {}
}

function getActiveSession() {
  return sessions.find((s) => s.id === activeSessionId) || null;
}

function createSession(firstTitle) {
  const session = {
    id: "chat_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
    title: firstTitle ? firstTitle.slice(0, 42) : "New Chat",
    mode: prefs.mode,
    updatedAt: Date.now(),
    messages: []
  };
  sessions.unshift(session);
  activeSessionId = session.id;
  saveSessions();
  return session;
}

// --- TOAST ---
let toastTimer = null;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2600);
}

// --- PII DETECTION & REGEX REDACTION HELPER ---
const PII_RULES = [
  { name: "PAN", regex: /\b[A-Z]{5}[0-9]{4}[A-Z]\b/g, replacement: "[REDACTED_PAN]" },
  { name: "IFSC", regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g, replacement: "[REDACTED_IFSC]" },
  {
    name: "AADHAAR",
    regex: /\b\d{4}[\s-]\d{4}[\s-]\d{4}\b/g,
    replacement: "[REDACTED_AADHAAR]"
  },
  {
    name: "CARD",
    regex: /\b(?:\d{4}[\s-]?){3}\d{4}\b/g,
    replacement: "[REDACTED_CARD]"
  },
  {
    name: "SECRET",
    regex: /\b(password|passwd|pwd|otp|pin|api[_-]?key|secret)\s*[:=]\s*([^\s,;]+)/gi,
    replacement: "$1: [REDACTED_SECRET]"
  },
  {
    name: "BANK_ACC",
    regex: /\b\d{11,18}\b/g,
    replacement: "[REDACTED_ACCOUNT]"
  }
];

function detectPII(text) {
  const hits = [];
  for (const rule of PII_RULES) {
    rule.regex.lastIndex = 0;
    if (rule.regex.test(text)) hits.push(rule.name);
    rule.regex.lastIndex = 0;
  }
  return hits;
}

function redactPII(text) {
  let out = text;
  let count = 0;
  for (const rule of PII_RULES) {
    rule.regex.lastIndex = 0;
    const before = out;
    out = out.replace(rule.regex, rule.replacement);
    if (out !== before) count++;
    rule.regex.lastIndex = 0;
  }
  return { text: out, count };
}

// --- SAFE HTML ESCAPING & STRUCTURED MARKDOWN RENDERER (XSS-Safe) ---
function escapeHtml(str) {
  return String(str == null ? "" : str).replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[ch]);
}

function formatInline(escapedText) {
  return escapedText
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*]+)\*/g, "<em>$1</em>");
}

function renderTableBlock(lines) {
  const parseRow = (line) =>
    line
      .trim()
      .replace(/^\|/, "")
      .replace(/\|$/, "")
      .split("|")
      .map((cell) => cell.trim());

  const headers = parseRow(lines[0]);
  const rows = lines.slice(2).map(parseRow);

  let html = '<div class="md-table-wrap"><table class="md-table"><thead><tr>';
  headers.forEach((h) => {
    html += `<th>${formatInline(escapeHtml(h))}</th>`;
  });
  html += "</tr></thead><tbody>";
  rows.forEach((row) => {
    html += "<tr>";
    headers.forEach((_, idx) => {
      html += `<td>${formatInline(escapeHtml(row[idx] || ""))}</td>`;
    });
    html += "</tr>";
  });
  html += "</tbody></table></div>";
  return html;
}

function renderMarkdown(mdText) {
  const blocks = [];
  const codeRegex = /```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g;
  let lastIdx = 0;
  let match;

  while ((match = codeRegex.exec(mdText)) !== null) {
    if (match.index > lastIdx) {
      blocks.push({ type: "text", content: mdText.slice(lastIdx, match.index) });
    }
    blocks.push({
      type: "code",
      lang: (match[1] || "text").toLowerCase(),
      content: match[2].replace(/\n$/, "")
    });
    lastIdx = codeRegex.lastIndex;
  }
  if (lastIdx < mdText.length) {
    blocks.push({ type: "text", content: mdText.slice(lastIdx) });
  }

  let html = "";
  for (const blk of blocks) {
    if (blk.type === "code") {
      html +=
        `<div class="md-code-block">` +
        `<div class="md-code-head"><span>${escapeHtml(blk.lang.toUpperCase())}</span></div>` +
        `<pre><code>${escapeHtml(blk.content)}</code></pre>` +
        `</div>`;
      continue;
    }

    const lines = blk.content.split(/\r?\n/);
    let i = 0;
    while (i < lines.length) {
      const line = lines[i];

      // Markdown table detection
      if (
        line.includes("|") &&
        i + 1 < lines.length &&
        /^\s*\|?[\s:-]+\|[\s|:-]*$/.test(lines[i + 1])
      ) {
        const tLines = [line, lines[i + 1]];
        i += 2;
        while (i < lines.length && lines[i].includes("|") && lines[i].trim() !== "") {
          tLines.push(lines[i]);
          i++;
        }
        html += renderTableBlock(tLines);
        continue;
      }

      // Headings
      const hMatch = line.match(/^(#{1,3})\s+(.*)$/);
      if (hMatch) {
        const tag = hMatch[1].length === 1 ? "h2" : hMatch[1].length === 2 ? "h3" : "h4";
        html += `<${tag}>${formatInline(escapeHtml(hMatch[2]))}</${tag}>`;
        i++;
        continue;
      }

      // Unordered list
      if (/^\s*[-*]\s+/.test(line)) {
        html += "<ul>";
        while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
          const itemText = lines[i].replace(/^\s*[-*]\s+/, "");
          html += `<li>${formatInline(escapeHtml(itemText))}</li>`;
          i++;
        }
        html += "</ul>";
        continue;
      }

      // Ordered list
      if (/^\s*\d+\.\s+/.test(line)) {
        html += "<ol>";
        while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
          const itemText = lines[i].replace(/^\s*\d+\.\s+/, "");
          html += `<li>${formatInline(escapeHtml(itemText))}</li>`;
          i++;
        }
        html += "</ol>";
        continue;
      }

      if (line.trim() === "") {
        i++;
        continue;
      }

      html += `<p>${formatInline(escapeHtml(line))}</p>`;
      i++;
    }
  }

  return html;
}

// --- ARTIFACT EXTRACTION & PREVIEW DRAWER (F-02) ---
function extractArtifacts(mdText) {
  const artifacts = [];

  // 1. Extract fenced code / formula / draft blocks
  const codeRegex = /```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g;
  let m;
  let codeCount = 0;
  while ((m = codeRegex.exec(mdText)) !== null) {
    codeCount++;
    const lang = (m[1] || "text").toLowerCase();
    const labelMap = {
      excel: "Excel Formula",
      csv: "CSV Data",
      txt: "Draft / Note",
      text: "Draft / Snippet",
      sql: "SQL Query"
    };
    const title = `${labelMap[lang] || lang.toUpperCase() + " Snippet"} #${codeCount}`;
    artifacts.push({
      title,
      type: "code",
      lang,
      raw: m[2].replace(/\n$/, "")
    });
  }

  // 2. Extract Markdown tables
  const lines = mdText.split(/\r?\n/);
  let i = 0;
  let tableCount = 0;
  while (i < lines.length) {
    if (
      lines[i].includes("|") &&
      i + 1 < lines.length &&
      /^\s*\|?[\s:-]+\|[\s|:-]*$/.test(lines[i + 1])
    ) {
      const tLines = [lines[i], lines[i + 1]];
      i += 2;
      while (i < lines.length && lines[i].includes("|") && lines[i].trim() !== "") {
        tLines.push(lines[i]);
        i++;
      }
      tableCount++;
      artifacts.push({
        title: `Structured Table #${tableCount}`,
        type: "table",
        lang: "table",
        lines: tLines,
        raw: tLines.join("\n")
      });
    } else {
      i++;
    }
  }

  // 3. Always include full response as a clean exportable draft if no specific block found
  if (artifacts.length === 0 && mdText.trim()) {
    artifacts.push({
      title: "Response Draft",
      type: "draft",
      lang: "txt",
      raw: mdText.trim()
    });
  }

  return artifacts;
}

function tableLinesToCsv(lines) {
  const parseRow = (line) =>
    line
      .trim()
      .replace(/^\|/, "")
      .replace(/\|$/, "")
      .split("|")
      .map((cell) => {
        const clean = cell.trim().replace(/\*\*/g, "");
        return `"${clean.replace(/"/g, '""')}"`;
      })
      .join(",");

  const headerCsv = parseRow(lines[0]);
  const bodyCsv = lines.slice(2).map(parseRow);
  return [headerCsv, ...bodyCsv].join("\n");
}

function openArtifacts(artifacts, openDrawer = true) {
  currentArtifacts = artifacts;
  activeArtifactIdx = 0;
  renderArtifactPanel();
  if (openDrawer && artifacts.length > 0) {
    artifactPanel.classList.remove("hidden");
  }
}

function renderArtifactPanel() {
  artifactTabs.innerHTML = "";
  if (!currentArtifacts.length) {
    artifactTitle.textContent = "No artifact selected";
    artifactContent.innerHTML =
      '<div class="artifact-empty">Formulas, tables, code blocks, and drafts appear here for one-click Copy and TXT/CSV export.</div>';
    return;
  }

  const active = currentArtifacts[activeArtifactIdx] || currentArtifacts[0];
  artifactTitle.textContent = active.title;

  currentArtifacts.forEach((art, idx) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "art-tab" + (idx === activeArtifactIdx ? " active" : "");
    btn.textContent = art.title;
    btn.addEventListener("click", () => {
      activeArtifactIdx = idx;
      renderArtifactPanel();
    });
    artifactTabs.appendChild(btn);
  });

  if (active.type === "table" && active.lines) {
    artifactContent.innerHTML = renderTableBlock(active.lines);
  } else {
    artifactContent.innerHTML = `<pre class="artifact-pre">${escapeHtml(active.raw)}</pre>`;
  }
}

function downloadFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 500);
}

// --- UI RENDERERS ---
function renderTheme() {
  document.documentElement.setAttribute("data-theme", prefs.theme);
}

function renderControls() {
  modeOfficeBtn.classList.toggle("active", prefs.mode === "office");
  modeGeneralBtn.classList.toggle("active", prefs.mode === "general");
  langBtns.forEach((b) => b.classList.toggle("active", b.dataset.lang === prefs.language));
  autoRedactToggle.checked = Boolean(prefs.autoRedact);

  modeSubtitle.textContent =
    prefs.mode === "office"
      ? "High-precision Office Ops mode (Temp 0.2): Tally Prime notes, Excel/Sheets formulas, GST logic & business drafts."
      : "Friendly General Working mode (Temp 0.6): Summarization, bilingual proofing, checklists & structured research.";

  renderStarters();
}

function renderStarters() {
  const list = STARTERS[prefs.mode] || STARTERS.office;
  starterGrid.innerHTML = "";
  list.forEach((item) => {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "starter-card";
    card.innerHTML =
      `<span class="starter-tag">${escapeHtml(item.tag)}</span>` +
      `<div class="starter-title">${escapeHtml(item.title)}</div>` +
      `<div class="starter-desc">${escapeHtml(item.desc)}</div>`;
    card.addEventListener("click", () => {
      promptInput.value = item.prompt;
      updateInputState();
      promptInput.focus();
    });
    starterGrid.appendChild(card);
  });
}

function renderHistory() {
  historyList.innerHTML = "";
  if (!sessions.length) {
    historyList.innerHTML =
      '<div class="privacy-note history-empty">No local chats yet.</div>';
    return;
  }

  sessions.forEach((sess) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "history-item" + (sess.id === activeSessionId ? " active" : "");
    const modeLabel = sess.mode === "office" ? "Office Ops" : "General";
    btn.innerHTML =
      `<span class="history-title">${escapeHtml(sess.title)}</span>` +
      `<span class="history-meta">${modeLabel} &middot; ${sess.messages.length} msgs</span>`;
    btn.addEventListener("click", () => {
      activeSessionId = sess.id;
      sidebar.classList.remove("open");
      renderHistory();
      renderMessages();
    });
    historyList.appendChild(btn);
  });
}

function renderMessages() {
  const sess = getActiveSession();
  chatMessages.innerHTML = "";

  if (!sess || sess.messages.length === 0) {
    welcomeDeck.classList.remove("hidden");
    return;
  }

  welcomeDeck.classList.add("hidden");

  sess.messages.forEach((m) => {
    const wrap = document.createElement("div");
    wrap.className = "msg " + m.role;

    const bubble = document.createElement("div");
    bubble.className = "msg-bubble" + (m.role === "model" ? " md-body" : "");
    if (m.role === "model") {
      bubble.innerHTML = renderMarkdown(m.text);
    } else {
      bubble.textContent = m.text;
    }
    wrap.appendChild(bubble);

    if (m.role === "model") {
      const acts = document.createElement("div");
      acts.className = "msg-actions";

      const copyBtn = document.createElement("button");
      copyBtn.type = "button";
      copyBtn.className = "btn-chip";
      copyBtn.textContent = "Copy Answer";
      copyBtn.addEventListener("click", () => {
        navigator.clipboard.writeText(m.text).then(() => showToast("Copied to clipboard"));
      });
      acts.appendChild(copyBtn);

      const arts = extractArtifacts(m.text);
      const artBtn = document.createElement("button");
      artBtn.type = "button";
      artBtn.className = "btn-chip";
      artBtn.textContent = `Preview Artifacts (${arts.length})`;
      artBtn.addEventListener("click", () => openArtifacts(arts, true));
      acts.appendChild(artBtn);

      wrap.appendChild(acts);
    }

    chatMessages.appendChild(wrap);
  });

  chatMessages.scrollTop = chatMessages.scrollHeight;
}

function updateInputState() {
  const val = promptInput.value;
  charCount.textContent = `${val.length} / 4000`;

  // Auto-grow textarea
  promptInput.style.height = "auto";
  promptInput.style.height = Math.min(promptInput.scrollHeight, 180) + "px";

  const piiHits = detectPII(val);
  if (piiHits.length > 0) {
    piiAlertBadge.textContent = `Sensitive data detected (${piiHits.join(", ")})`;
    piiAlertBadge.classList.remove("hidden");
  } else {
    piiAlertBadge.classList.add("hidden");
  }
}

// --- SEND MESSAGE VIA SECURE BACKEND PROXY (/api/chat) ---
async function handleSend(e) {
  e.preventDefault();
  if (isSending) return;

  let text = promptInput.value.trim();
  if (!text) return;

  if (prefs.autoRedact) {
    const red = redactPII(text);
    if (red.count > 0) {
      text = red.text;
      showToast("Sensitive PII auto-redacted before sending.");
    }
  }

  let sess = getActiveSession();
  if (!sess) {
    sess = createSession(text);
  } else if (sess.messages.length === 0) {
    sess.title = text.slice(0, 42);
  }

  const historySnapshot = sess.messages.slice(-10).map((m) => ({
    role: m.role,
    text: m.text
  }));

  sess.messages.push({ role: "user", text });
  sess.updatedAt = Date.now();
  sess.mode = prefs.mode;
  saveSessions();

  promptInput.value = "";
  updateInputState();
  renderHistory();
  renderMessages();

  isSending = true;
  sendBtn.disabled = true;
  statusIndicator.textContent = "Thinking...";

  try {
    const resp = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: text,
        mode: prefs.mode,
        language: prefs.language,
        history: historySnapshot
      })
    });

    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      throw new Error(data.error || "Unable to get a response right now.");
    }

    sess.messages.push({ role: "model", text: data.reply });
    sess.updatedAt = Date.now();
    saveSessions();
    renderHistory();
    renderMessages();

    // Auto-populate Artifact Panel when structured code/formula/table is returned
    const arts = extractArtifacts(data.reply);
    const hasStructured = arts.some((a) => a.type === "code" || a.type === "table");
    openArtifacts(arts, hasStructured);
    statusIndicator.textContent = "Ready";
  } catch (err) {
    showToast(err.message || "Request failed.");
    statusIndicator.textContent = "Error — please retry";
  } finally {
    isSending = false;
    sendBtn.disabled = false;
  }
}

// --- EVENT BINDINGS ---
modeOfficeBtn.addEventListener("click", () => {
  prefs.mode = "office";
  savePrefs();
  renderControls();
});

modeGeneralBtn.addEventListener("click", () => {
  prefs.mode = "general";
  savePrefs();
  renderControls();
});

langBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    prefs.language = btn.dataset.lang;
    savePrefs();
    renderControls();
    showToast(`Language: ${btn.textContent.trim()}`);
  });
});

themeToggleBtn.addEventListener("click", () => {
  prefs.theme = prefs.theme === "dark" ? "light" : "dark";
  savePrefs();
  renderTheme();
});

autoRedactToggle.addEventListener("change", () => {
  prefs.autoRedact = autoRedactToggle.checked;
  savePrefs();
});

redactNowBtn.addEventListener("click", () => {
  const res = redactPII(promptInput.value);
  promptInput.value = res.text;
  updateInputState();
  showToast(res.count > 0 ? "Sensitive data redacted!" : "No sensitive patterns found.");
});

newChatBtn.addEventListener("click", () => {
  activeSessionId = null;
  sidebar.classList.remove("open");
  renderHistory();
  renderMessages();
  promptInput.focus();
});

clearHistoryBtn.addEventListener("click", () => {
  if (!sessions.length) return;
  if (!window.confirm("Clear all local chat history stored in this browser?")) return;
  sessions = [];
  activeSessionId = null;
  saveSessions();
  openArtifacts([], false);
  renderHistory();
  renderMessages();
  showToast("Local chat history cleared.");
});

menuToggleBtn.addEventListener("click", () => {
  sidebar.classList.toggle("open");
});

toggleArtifactBtn.addEventListener("click", () => {
  artifactPanel.classList.toggle("hidden");
});

closeArtifactBtn.addEventListener("click", () => {
  artifactPanel.classList.add("hidden");
});

copyArtifactBtn.addEventListener("click", () => {
  const active = currentArtifacts[activeArtifactIdx];
  if (!active) return;
  navigator.clipboard.writeText(active.raw).then(() => showToast("Artifact copied!"));
});

exportTxtBtn.addEventListener("click", () => {
  const active = currentArtifacts[activeArtifactIdx];
  if (!active) return;
  downloadFile("abhiflow-artifact.txt", active.raw, "text/plain;charset=utf-8");
  showToast("Exported .TXT");
});

exportCsvBtn.addEventListener("click", () => {
  const active = currentArtifacts[activeArtifactIdx];
  if (!active) return;
  let csvText;
  if (active.type === "table" && active.lines) {
    csvText = tableLinesToCsv(active.lines);
  } else {
    csvText = active.raw
      .split(/\r?\n/)
      .map((line) => `"${line.replace(/"/g, '""')}"`)
      .join("\n");
  }
  downloadFile("abhiflow-artifact.csv", csvText, "text/csv;charset=utf-8");
  showToast("Exported .CSV");
});

promptInput.addEventListener("input", updateInputState);
promptInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    chatForm.requestSubmit();
  }
});

chatForm.addEventListener("submit", handleSend);

// --- BOOT ---
renderTheme();
renderControls();
renderHistory();
renderMessages();
updateInputState();
