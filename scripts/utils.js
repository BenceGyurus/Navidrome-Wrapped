/* ----------  security & formatting helpers  ---------- */
function escapeHtml(value) {
  if (value === null || value === undefined) return "";
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
    .replace(/`/g, "&#96;");
}

function sanitizeImageUrl(url) {
  if (typeof url !== "string") return "";
  const trimmed = url.trim();
  if (!trimmed) return "";

  if (/^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed, window.location.origin);
    if (
      parsed.protocol === "https:" ||
      parsed.protocol === "http:" ||
      parsed.protocol === "blob:"
    ) {
      return parsed.href;
    }
  } catch {
    return "";
  }

  return "";
}

function formatListeningTime(seconds) {
  const s = Math.max(0, Math.floor(Number(seconds) || 0));
  const days = Math.floor(s / 86400);
  const hours = Math.floor((s % 86400) / 3600);
  const minutes = Math.floor((s % 3600) / 60);

  if (days > 0) return `${days}d ${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  if (minutes > 0) return `${minutes}m`;
  return `${s}s`;
}

function formatTotalMinutes(seconds) {
  const s = Math.max(0, Number(seconds) || 0);
  return Math.round(s / 60).toLocaleString();
}

function getInitials(name) {
  const clean = String(name || "").trim();
  if (!clean) return "?";
  const parts = clean.split(/[\s/&,+]+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0].charAt(0) + parts[1].charAt(0)).toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}

const AVATAR_PALETTE = [
  { bg: "#D2F865", fg: "#0E0E10" },
  { bg: "#FF4D2E", fg: "#0E0E10" },
  { bg: "#2B59FF", fg: "#F7F6F2" },
  { bg: "#FFB800", fg: "#0E0E10" },
  { bg: "#F7F6F2", fg: "#0E0E10" },
];

function getAvatarColor(name) {
  const str = String(name || "Music");
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) | 0;
  }
  return AVATAR_PALETTE[Math.abs(hash) % AVATAR_PALETTE.length];
}

/* ----------  local-storage helpers  ---------- */
const WRAP_KEY = "navidrome_wrapped";

function stripInlineArtwork(data) {
  if (!data || typeof data !== "object") return data;
  const clone = JSON.parse(JSON.stringify(data));
  const stripList = (list) => {
    if (!Array.isArray(list)) return;
    list.forEach((item) => {
      if (item && typeof item === "object" && !Array.isArray(item)) {
        if (typeof item.imageUrl === "string" && item.imageUrl.startsWith("data:")) {
          item.imageUrl = null;
        }
      }
    });
  };
  stripList(clone.topArtistsByPlays);
  stripList(clone.topAlbumsByPlaycount);
  stripList(clone.topSongsByPlaycount);
  return clone;
}

function saveWrap(data) {
  const payload = { ts: Date.now(), data };
  try {
    localStorage.setItem(WRAP_KEY, JSON.stringify(payload));
  } catch {
    try {
      const compact = { ts: payload.ts, data: stripInlineArtwork(data) };
      localStorage.setItem(WRAP_KEY, JSON.stringify(compact));
    } catch {
      // Ignore storage failures when quota is completely full
    }
  }
}

function loadWrap() {
  try {
    const raw = localStorage.getItem(WRAP_KEY);
    if (!raw) return null;
    const obj = JSON.parse(raw);
    if (!obj || typeof obj !== "object" || !obj.data) return null;
    // expire after 90 days
    if (Date.now() - obj.ts > 90 * 24 * 60 * 60 * 1000) return null;
    return obj.data;
  } catch {
    return null;
  }
}

function daysSinceYYYYMMDD(dateStr) {
  if (!dateStr) return null;
  const [y, m, d] = String(dateStr).split("-").map(Number);
  if (![y, m, d].every(Number.isFinite)) return null;

  const thenUTC = Date.UTC(y, m - 1, d);
  const now = new Date();
  const todayUTC = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate()
  );

  return Math.floor((todayUTC - thenUTC) / 24 / 60 / 60 / 1000);
}

/* ----------  restore previous wrapped (if any)  ---------- */
var cached = loadWrap();
if (cached) {
  document.addEventListener("DOMContentLoaded", () => {
    const resultsEl = document.getElementById("resultsSection");
    const quickStatsEl = document.getElementById("quickStats");
    if (resultsEl) resultsEl.style.display = "block";
    if (quickStatsEl) {
      quickStatsEl.textContent = "";
      const p = document.createElement("p");
      p.textContent = "Saved session found. Open your previous Wrapped below or generate a fresh one.";
      quickStatsEl.appendChild(p);
    }
  });
}
