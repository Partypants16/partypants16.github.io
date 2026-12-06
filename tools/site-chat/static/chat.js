"use strict";
// The chat window. Adapted from sonic-local's static/app.js: the same NDJSON
// stream and warm-up on open, cut down to one conversation for a small window.
// The conversation is kept in this browser (localStorage "site-chat"), never on
// the server. Text this file writes goes through t() for the Hinglish switch;
// the messages themselves are translate="no".

const form = document.querySelector("#chat-form");
const input = document.querySelector("#message");
const log = document.querySelector("#conversation");
const sendButton = document.querySelector("#send");
const newChatButton = document.querySelector("#new-chat");
const statusEl = document.querySelector("#status");
const suggestions = document.querySelector("#suggestions");

const STORAGE_KEY = "site-chat";
const MAX_SAVED = 40;
const t = text => (window.SiteI18n ? window.SiteI18n.translate(text) : text);

let messages = loadMessages();
let busy = false;

function loadMessages() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(saved) ? saved.filter(m => m && typeof m.content === "string") : [];
  } catch {
    return [];
  }
}

function saveMessages() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-MAX_SAVED)));
  } catch { /* no storage: the chat lasts until the window closes */ }
}

function renderMarkdown(text) {
  return DOMPurify.sanitize(marked.parse(text, { breaks: true }));
}

function appendMessage(role, content, { error = false, plain = false } = {}) {
  const article = document.createElement("article");
  article.className = `chat-message ${role === "user" ? "from-you" : "from-bot"}${error ? " is-error" : ""}`;

  const label = document.createElement("div");
  label.className = "chat-label";
  label.textContent = role === "user" ? t("You") : t("Parth's site");

  const body = document.createElement("div");
  body.className = "chat-body";
  if (!plain) body.setAttribute("translate", "no");
  if (role === "assistant" && !error && !plain) {
    body.classList.add("markdown");
    body.innerHTML = renderMarkdown(content);
  } else {
    body.textContent = content;
  }

  article.append(label, body);
  log.appendChild(article);
  log.scrollTop = log.scrollHeight;
  return { article, body };
}

function render() {
  // i18n.js leaves <textarea> alone, so its placeholder is translated here.
  input.placeholder = t("Ask about Parth or his projects…");
  log.replaceChildren();
  if (messages.length === 0) {
    appendMessage("assistant", "Hi! I can answer questions about Parth, his games and his projects. What would you like to know?", { plain: true });
  }
  for (const m of messages) appendMessage(m.role, m.content);
  suggestions.hidden = messages.length > 0;
}

function setBusy(on) {
  busy = on;
  sendButton.disabled = on;
  newChatButton.disabled = on;
  sendButton.textContent = on ? t("Thinking…") : t("Send");
}

function setStatus(text, state) {
  statusEl.textContent = t(text);
  statusEl.dataset.state = state || "";
}

async function warmUp() {
  try {
    const health = await fetch("/api/health");
    if (!health.ok) throw new Error();
  } catch {
    setStatus("Offline", "down");
    return;
  }
  // Opening the window is what loads the model; Ollama frees it again after
  // ten quiet minutes, so the first answer of the day takes a little longer.
  setStatus("Waking up…", "wait");
  try {
    const response = await fetch("/api/warmup", { method: "POST" });
    if (!response.ok) throw new Error();
    setStatus("Ready", "up");
  } catch {
    setStatus("Model unavailable", "down");
  }
}

async function send(text) {
  messages.push({ role: "user", content: text });
  suggestions.hidden = true;
  appendMessage("user", text);
  setBusy(true);

  const { article, body } = appendMessage("assistant", t("Thinking…"), { plain: true });
  article.setAttribute("aria-busy", "true");
  const started = Date.now();
  let streaming = false;
  const timer = setInterval(() => {
    if (!streaming) body.textContent = `${t("Thinking…")} ${Math.round((Date.now() - started) / 1000)}s`;
  }, 1000);

  let reply = "";
  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages }),
    });
    if (!response.ok || !response.body) {
      const data = await response.json().catch(() => ({}));
      throw new Error(typeof data.detail === "string" ? data.detail : "Something went wrong.");
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop();
      for (const line of lines) {
        if (!line.trim()) continue;
        const evt = JSON.parse(line);
        if (evt.type === "token") {
          if (!streaming) {
            streaming = true;
            body.setAttribute("translate", "no");
            body.classList.add("markdown");
          }
          reply += evt.content;
          body.innerHTML = renderMarkdown(reply);
          log.scrollTop = log.scrollHeight;
        } else if (evt.type === "error") {
          throw new Error(evt.detail || "Something went wrong.");
        }
      }
    }

    reply = reply.trim();
    if (!reply) throw new Error("The model gave an empty answer. Try asking another way.");
    messages.push({ role: "assistant", content: reply });
    saveMessages();
    // Screen readers hear the finished answer once, not every streamed word.
    article.removeAttribute("aria-busy");
  } catch (error) {
    article.remove();
    messages.pop();
    appendMessage("assistant", error.message, { error: true });
  } finally {
    clearInterval(timer);
    setBusy(false);
    input.focus();
  }
}

form.addEventListener("submit", event => {
  event.preventDefault();
  const text = input.value.trim();
  if (!text || busy) return;
  input.value = "";
  send(text);
});

// Enter sends, Shift+Enter is a new line. Not while an IME is still composing
// (Safari reports that as keyCode 229 after the composition has ended).
input.addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    if (event.isComposing || event.keyCode === 229) return;
    form.requestSubmit();
  }
});

suggestions.addEventListener("click", event => {
  const button = event.target.closest("button");
  if (!button || busy) return;
  send(button.dataset.q || button.textContent.trim());
});

newChatButton.addEventListener("click", () => {
  messages = [];
  saveMessages();
  render();
  input.focus();
});

document.addEventListener("languagechange", () => {
  render();
  if (!busy) sendButton.textContent = t("Send");
});

render();
warmUp();
input.focus();
