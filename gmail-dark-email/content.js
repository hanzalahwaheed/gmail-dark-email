const OFF_KEY = "dark-email-off";
const root = document.documentElement;
const scanned = new WeakSet();

// Returns 0 (black) to 1 (white), or null for a mostly transparent color.
function lightness(color) {
  const [r, g, b, a = 1] = (color.match(/[\d.]+/g) || []).map(Number);
  if (r === undefined || a < 0.5) return null;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

const backgroundOf = (el) => lightness(getComputedStyle(el).backgroundColor);

// The pane is the outermost light ancestor that does not include Gmail's own toolbars.
function findPane(message) {
  let pane = null;
  for (let el = message; el && el !== document.body; el = el.parentElement) {
    if (el.querySelector('[role="navigation"], [role="banner"], [gh="mtb"], [gh="tm"]')) break;
    if (backgroundOf(el) > 0.8) pane = el;
  }
  return pane;
}

// Sections that are already dark, or that have a background image, keep their colors.
function keepOriginalSections(body) {
  for (const el of body.querySelectorAll("*")) {
    if (el.parentElement.closest("[data-dem-keep]")) continue;
    const { offsetWidth: w, offsetHeight: h } = el;
    if (w < 200 || h < 60) continue;
    const style = getComputedStyle(el);
    const light = lightness(style.backgroundColor);
    const hasImage = style.backgroundImage.includes("url(");
    if (hasImage || (light !== null && light < 0.3)) el.dataset.demKeep = "";
  }
}

function update() {
  for (const message of document.querySelectorAll('[role="main"] [data-message-id]')) {
    if (!message.closest("[data-dem-pane]") && message.offsetParent) {
      const pane = findPane(message);
      if (pane) {
        pane.dataset.demPane = "";
      } else if (lightness(getComputedStyle(message).color) < 0.4) {
        // The text is dark but no light background was found, so supply one.
        (message.closest("table[role='presentation']") || message).dataset.demPane = "force";
      }
    }
    for (const body of message.querySelectorAll(".a3s")) {
      if (scanned.has(body) || !body.offsetHeight) continue;
      scanned.add(body);
      keepOriginalSections(body);
    }
  }
}

let queued = false;
function queueUpdate() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => {
    queued = false;
    update();
  });
}

root.toggleAttribute("data-dem-off", localStorage.getItem(OFF_KEY) === "1");
new MutationObserver(queueUpdate).observe(root, { childList: true, subtree: true });
queueUpdate();

chrome.runtime.onMessage.addListener((message) => {
  if (message !== "toggle") return;
  const off = root.toggleAttribute("data-dem-off");
  localStorage.setItem(OFF_KEY, off ? "1" : "0");
});
