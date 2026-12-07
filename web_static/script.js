const form = document.querySelector("#chat-form");
const input = document.querySelector("#message-input");
const sendButton = document.querySelector("#send-button");
const messagesElement = document.querySelector("#messages");
const conversation = document.querySelector("#conversation");
const welcome = document.querySelector("#welcome");
const newChatButton = document.querySelector("#new-chat");
const appShell = document.querySelector(".app-shell");
const sidebarToggle = document.querySelector("#sidebar-toggle");
const sidebarBackdrop = document.querySelector("#sidebar-backdrop");
const mobileSidebar = window.matchMedia(
  "(max-width: 800px), (max-height: 500px) and (max-width: 1000px)",
);

let history = [];
let isSending = false;

function updateSidebar(isOpen) {
  appShell.classList.toggle("sidebar-open", mobileSidebar.matches && isOpen);
  appShell.classList.toggle("sidebar-collapsed", !mobileSidebar.matches && !isOpen);
  document.body.classList.toggle("sidebar-open", mobileSidebar.matches && isOpen);
  sidebarToggle.setAttribute("aria-expanded", String(isOpen));
  sidebarToggle.setAttribute("aria-label", isOpen ? "Collapse sidebar" : "Open sidebar");
}

function isSidebarOpen() {
  return mobileSidebar.matches
    ? appShell.classList.contains("sidebar-open")
    : !appShell.classList.contains("sidebar-collapsed");
}

function scrollToLatest() {
  window.requestAnimationFrame(() => {
    conversation.scrollTo({ top: conversation.scrollHeight, behavior: "smooth" });
  });
}

function renderAssistantText(element, text) {
  element.replaceChildren();
  const boldPattern = /\*\*([\s\S]+?)\*\*/g;
  let cursor = 0;
  let match;

  while ((match = boldPattern.exec(text)) !== null) {
    element.append(document.createTextNode(text.slice(cursor, match.index)));
    const bold = document.createElement("strong");
    bold.textContent = match[1];
    element.append(bold);
    cursor = match.index + match[0].length;
  }

  element.append(document.createTextNode(text.slice(cursor)));
}

function appendMessage(role, text) {
  const message = document.createElement("div");
  message.className = `message ${role}`;

  if (role === "assistant") {
    const avatar = document.createElement("span");
    avatar.className = "avatar";
    avatar.setAttribute("aria-hidden", "true");
    avatar.innerHTML =
      '<svg viewBox="0 0 32 32" fill="none"><path d="M16 4 19 13l9 3-9 3-3 9-3-9-9-3 9-3 3-9Z" fill="currentColor"/></svg>';
    message.append(avatar);
  }

  const bubble = document.createElement("div");
  bubble.className = "message-bubble";
  bubble.textContent = text;
  message.append(bubble);
  messagesElement.append(message);
  scrollToLatest();
  return message;
}

function setBusy(busy) {
  isSending = busy;
  sendButton.disabled = busy;
  input.disabled = busy;
  sendButton.setAttribute("aria-label", busy ? "Sending message" : "Send message");
}

async function sendMessage(text) {
  const message = text.trim();
  if (!message || isSending) return;

  welcome.hidden = true;
  appendMessage("user", message);
  input.value = "";
  input.style.height = "auto";
  setBusy(true);

  const pending = appendMessage("assistant", "");
  pending.classList.add("pending");
  const pendingBubble = pending.querySelector(".message-bubble");
  pendingBubble.innerHTML =
    '<span class="typing-dots" aria-label="Cromax is thinking"><span></span><span></span><span></span></span>';

  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message, history }),
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.detail || "Something went wrong. Please try again.");
    }

    pending.classList.remove("pending");
    renderAssistantText(pendingBubble, data.answer);
    history.push(
      { role: "user", content: message },
      { role: "assistant", content: data.answer.slice(0, 16000) },
    );
    if (history.length > 40) {
      history.splice(0, history.length - 40);
    }
  } catch (error) {
    pending.remove();
    appendMessage(
      "assistant",
      error instanceof Error ? error.message : "Something went wrong. Please try again.",
    );
  } finally {
    setBusy(false);
    input.focus();
  }
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  sendMessage(input.value);
});

input.addEventListener("input", () => {
  input.style.height = "auto";
  input.style.height = `${Math.min(input.scrollHeight, 140)}px`;
});

input.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    form.requestSubmit();
  }
});

newChatButton.addEventListener("click", () => {
  if (isSending) return;
  history = [];
  messagesElement.replaceChildren();
  welcome.hidden = false;
  input.value = "";
  input.style.height = "auto";
  input.focus();
  if (mobileSidebar.matches) {
    updateSidebar(false);
  }
});

sidebarToggle.addEventListener("click", () => {
  updateSidebar(!isSidebarOpen());
});

sidebarBackdrop.addEventListener("click", () => {
  updateSidebar(false);
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && mobileSidebar.matches && isSidebarOpen()) {
    updateSidebar(false);
    sidebarToggle.focus();
  }
});

mobileSidebar.addEventListener("change", () => {
  updateSidebar(!mobileSidebar.matches);
});

updateSidebar(!mobileSidebar.matches);
