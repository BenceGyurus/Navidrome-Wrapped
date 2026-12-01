/* 9:16 SHARE-CARD */
async function generateShareCard() {
  const W = 1080;
  const H = 1920;
  const M = 72;

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  ctx.textBaseline = "top";

  // Try loading Bricolage / DM Sans if available, gracefully fall back to system sans
  const displayFont = '"Bricolage Grotesque", system-ui, -apple-system, sans-serif';
  const bodyFont = '"DM Sans", system-ui, -apple-system, sans-serif';
  try {
    await document.fonts.ready;
  } catch {
    // Ignore font readiness errors
  }

  // Ink background + chartreuse poster header block
  ctx.fillStyle = "#0E0E10";
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = "#D2F865";
  ctx.fillRect(0, 0, W, 380);

  const s =
    window.navidromeApp?.stats ||
    window.stats ||
    (typeof cached !== "undefined" ? cached : {}) ||
    {};

  const num = (n, def = 0) => (typeof n === "number" && !isNaN(n) ? n : def);
  const plays = num(s.albumBasedStats?.totalPlays);
  const listeningSeconds = num(s.listeningTime);
  const listeningFormatted = formatListeningTime(listeningSeconds);
  const listeningMinutes = `${formatTotalMinutes(listeningSeconds)} min`;

  const topGenEntry = s.albumBasedStats?.topGenresByPlays?.[0] || [];
  const topGen = topGenEntry[0] || "Various";
  const genPlays = num(topGenEntry[1]);

  const rawTopArt = s.topArtistsByPlays?.[0];
  let topArt = "None";
  let artPlays = 0;
  let topArtImageUrl = "";
  if (Array.isArray(rawTopArt)) {
    topArt = rawTopArt[0] || "None";
    artPlays = num(rawTopArt[1]);
  } else if (rawTopArt && typeof rawTopArt === "object") {
    topArt = rawTopArt.name || "None";
    artPlays = num(rawTopArt.plays);
    topArtImageUrl = sanitizeImageUrl(rawTopArt.imageUrl || "");
  }

  const topAlbEntry = s.topAlbumsByPlaycount?.[0] || {};
  const topAlb = topAlbEntry.name || "None";
  const albPlays = num(topAlbEntry.playCount);

  const topSongEntry = s.topSongsByPlaycount?.[0] || {};
  const topSongTitle = topSongEntry.title || "None";
  const topSongPlays = num(topSongEntry.plays);

  const roundRect = (x, y, w, h, r) => {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  };

  const fitText = (str, maxW, maxFont, minFont, weight = "bold", family = displayFont) => {
    let fontSize = maxFont;
    ctx.font = `${weight} ${fontSize}px ${family}`;
    while (ctx.measureText(str).width > maxW && fontSize > minFont) {
      fontSize -= 2;
      ctx.font = `${weight} ${fontSize}px ${family}`;
    }
    return fontSize;
  };

  const breakLines = (str, maxW, fontSize, family = displayFont) => {
    ctx.font = `bold ${fontSize}px ${family}`;
    if (ctx.measureText(str).width <= maxW) return [str, ""];
    const approxChars = Math.max(4, Math.floor((str.length * maxW) / ctx.measureText(str).width));
    const lastSpace = str.lastIndexOf(" ", approxChars);
    let l1 = lastSpace > 0 ? str.slice(0, lastSpace) : str.slice(0, approxChars);
    let l2 = lastSpace > 0 ? str.slice(lastSpace + 1) : str.slice(approxChars);
    if (ctx.measureText(l2).width > maxW) {
      while (ctx.measureText(`${l2}...`).width > maxW && l2.length > 1) {
        l2 = l2.slice(0, -1);
      }
      l2 = `${l2}...`;
    }
    return [l1, l2];
  };

  // Poster header
  ctx.fillStyle = "#0E0E10";
  ctx.font = `700 30px ${bodyFont}`;
  ctx.fillText("NAVIDROME WRAPPED", M, 70);

  const userTitle = `${s.username || "My"} Wrapped`;
  const titleSize = fitText(userTitle, W - M * 2, 92, 46, "800", displayFont);
  ctx.font = `800 ${titleSize}px ${displayFont}`;
  ctx.fillText(userTitle, M, 130);

  ctx.font = `500 32px ${bodyFont}`;
  ctx.fillText(`All-Time Listening Summary (${s.generatedAt || new Date().toLocaleDateString()})`, M, 260);

  // Top row: Plays + Listening Time
  const COL_W = (W - M * 2 - 32) / 2;
  const topRowY = 428;
  const metricH = 250;

  // Card 1: Plays
  roundRect(M, topRowY, COL_W, metricH, 24);
  ctx.fillStyle = "#17171C";
  ctx.fill();
  ctx.strokeStyle = "#2E2E38";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = "#B8B8C2";
  ctx.font = `700 28px ${bodyFont}`;
  ctx.fillText("TOTAL PLAYS", M + 36, topRowY + 36);

  const playsText = plays.toLocaleString();
  const playsSize = fitText(playsText, COL_W - 72, 76, 40, "800", displayFont);
  ctx.fillStyle = "#F7F6F2";
  ctx.font = `800 ${playsSize}px ${displayFont}`;
  ctx.fillText(playsText, M + 36, topRowY + 95);

  ctx.fillStyle = "#A8A8B3";
  ctx.font = `500 28px ${bodyFont}`;
  ctx.fillText("tracks spun", M + 36, topRowY + 188);

  // Card 2: Listening Time
  const col2X = M + COL_W + 32;
  roundRect(col2X, topRowY, COL_W, metricH, 24);
  ctx.fillStyle = "#FF4D2E";
  ctx.fill();

  ctx.fillStyle = "#0E0E10";
  ctx.font = `700 28px ${bodyFont}`;
  ctx.fillText("LISTENING TIME", col2X + 36, topRowY + 36);

  const minSize = fitText(listeningMinutes, COL_W - 72, 62, 34, "800", displayFont);
  ctx.font = `800 ${minSize}px ${displayFont}`;
  ctx.fillText(listeningMinutes, col2X + 36, topRowY + 98);

  ctx.font = `700 30px ${bodyFont}`;
  ctx.fillText(listeningFormatted, col2X + 36, topRowY + 186);

  // Featured #1 Artist Card with portrait or monogram
  let y = topRowY + metricH + 36;
  const artCardH = 300;
  roundRect(M, y, W - M * 2, artCardH, 24);
  ctx.fillStyle = "#17171C";
  ctx.fill();
  ctx.strokeStyle = "#D2F865";
  ctx.lineWidth = 3;
  ctx.stroke();

  const avatarCx = M + 135;
  const avatarCy = y + artCardH / 2;
  const avatarR = 92;

  let drewPhoto = false;
  if (topArtImageUrl) {
    try {
      const img = await new Promise((resolve, reject) => {
        const el = new Image();
        if (!topArtImageUrl.startsWith("data:")) {
          el.crossOrigin = "anonymous";
        }
        el.onload = () => resolve(el);
        el.onerror = reject;
        el.src = topArtImageUrl;
      });
      ctx.save();
      ctx.beginPath();
      ctx.arc(avatarCx, avatarCy, avatarR, 0, Math.PI * 2);
      ctx.clip();
      const ratio = Math.max((avatarR * 2) / img.width, (avatarR * 2) / img.height);
      const dw = img.width * ratio;
      const dh = img.height * ratio;
      ctx.drawImage(img, avatarCx - dw / 2, avatarCy - dh / 2, dw, dh);
      ctx.restore();
      drewPhoto = true;
    } catch {
      drewPhoto = false;
    }
  }

  if (!drewPhoto) {
    const avColors = getAvatarColor(topArt);
    ctx.beginPath();
    ctx.arc(avatarCx, avatarCy, avatarR, 0, Math.PI * 2);
    ctx.fillStyle = avColors.bg;
    ctx.fill();
    ctx.fillStyle = avColors.fg;
    ctx.font = `800 68px ${displayFont}`;
    const init = getInitials(topArt);
    const iw = ctx.measureText(init).width;
    ctx.fillText(init, avatarCx - iw / 2, avatarCy - 36);
  }

  const artTextX = M + 265;
  const artMaxW = W - M - 40 - artTextX;
  ctx.fillStyle = "#D2F865";
  ctx.font = `700 28px ${bodyFont}`;
  ctx.fillText("#1 ARTIST", artTextX, y + 48);

  const artNameSize = fitText(topArt, artMaxW, 60, 34, "800", displayFont);
  const [artL1, artL2] = breakLines(topArt, artMaxW, artNameSize, displayFont);
  ctx.fillStyle = "#F7F6F2";
  ctx.font = `800 ${artNameSize}px ${displayFont}`;
  ctx.fillText(artL1, artTextX, y + 98);
  if (artL2) {
    ctx.fillText(artL2, artTextX, y + 98 + artNameSize * 1.15);
  }

  ctx.fillStyle = "#B8B8C2";
  ctx.font = `500 32px ${bodyFont}`;
  ctx.fillText(`${artPlays.toLocaleString()} plays`, artTextX, y + 224);

  // Remaining Top Rows
  y += artCardH + 32;
  const rowH = 230;
  const rows = [
    { label: "TOP ALBUM", name: topAlb, plays: albPlays, accent: "#2B59FF" },
    { label: "TOP TRACK", name: topSongTitle, plays: topSongPlays, accent: "#FFB800" },
    { label: "TOP GENRE", name: topGen, plays: genPlays, accent: "#D2F865" },
  ];

  rows.forEach((row) => {
    roundRect(M, y, W - M * 2, rowH, 24);
    ctx.fillStyle = "#17171C";
    ctx.fill();
    ctx.strokeStyle = "#2E2E38";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = row.accent;
    ctx.fillRect(M, y + 28, 10, rowH - 56);

    ctx.fillStyle = "#B8B8C2";
    ctx.font = `700 26px ${bodyFont}`;
    ctx.fillText(row.label, M + 42, y + 34);

    const rowMaxW = W - M * 2 - 84;
    const fSize = fitText(row.name, rowMaxW, 54, 30, "800", displayFont);
    const [l1, l2] = breakLines(row.name, rowMaxW, fSize, displayFont);
    ctx.fillStyle = "#F7F6F2";
    ctx.font = `800 ${fSize}px ${displayFont}`;
    ctx.fillText(l1, M + 42, y + 80);
    if (l2) {
      ctx.fillText(l2, M + 42, y + 80 + fSize * 1.12);
    }

    ctx.fillStyle = "#A8A8B3";
    ctx.font = `500 28px ${bodyFont}`;
    ctx.fillText(`${row.plays.toLocaleString()} plays`, M + 42, y + rowH - 56);

    y += rowH + 28;
  });

  // Footer
  ctx.fillStyle = "#A8A8B3";
  ctx.font = `500 26px ${bodyFont}`;
  ctx.fillText("Generated locally with Navidrome Wrapped", M, H - 90);

  return new Promise((res) => canvas.toBlob(res, "image/png", 0.95));
}

/* ----------  attach via delegation (no polling)  ---------- */
document.addEventListener("click", async (e) => {
  const btn = e.target.closest("#shareWrappedBtn");
  if (!btn || btn.disabled) return;

  const originalLabel = btn.textContent;
  btn.disabled = true;
  btn.textContent = "Creating Share Card...";

  try {
    const blob = await generateShareCard();
    if (!blob) throw new Error("Failed to render image");

    const file = new File([blob], "MyNavidromeWrapped.png", {
      type: "image/png",
    });

    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ title: "My Navidrome Wrapped", files: [file] });
    } else {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = file.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }
  } catch {
    // User cancelled share or canvas failed
  } finally {
    btn.disabled = false;
    btn.textContent = originalLabel;
  }
});
