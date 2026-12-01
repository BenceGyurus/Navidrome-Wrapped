// Wrapped Display Class
class WrappedDisplay {
  constructor(stats, onExit = null) {
    this.stats = stats || {};
    this.onExit = typeof onExit === "function" ? onExit : null;
    this.currentSection = 0;
    this.sections = [];
    this.sectionMeta = [];
    this.touchStartX = null;
    this.touchStartY = null;
    this._animFrames = new Set();
    this.genreMood = this.detectGenreMood();
    this.colors = {
      genre: ["#D2F865", "#60A5FA", "#FF7A63", "#FBBF24", "#C084FC", "#94A3B8"],
      decade: ["#60A5FA", "#D2F865", "#FBBF24", "#FF7A63", "#C084FC", "#94A3B8"],
    };

    this._onKeyDown = this._handleKeyDown.bind(this);
    this._onPrevClick = () => this.prevSection();
    this._onNextClick = () => this.nextSection();
    this._onCloseClick = () => this.exitToLogin();
    this._onTouchStart = this._handleTouchStart.bind(this);
    this._onTouchEnd = this._handleTouchEnd.bind(this);
    this._onContentClick = this._handleContentClick.bind(this);
    this._onProgressClick = this._handleProgressClick.bind(this);
    this._onImageError = this._handleImageError.bind(this);

    this.init();
  }

  init() {
    const wrappedView = document.getElementById("wrappedView");
    if (wrappedView) {
      wrappedView.dataset.genreMood = this.genreMood;
    }
    this.createSections();
    this.render();
    this.renderProgressBar();
    this.setupNavigation();
    this.showSection(0);
  }

  cancelAnimations() {
    if (typeof cancelAnimationFrame === "function") {
      this._animFrames.forEach((id) => cancelAnimationFrame(id));
    }
    this._animFrames.clear();
  }

  destroy() {
    this.cancelAnimations();
    document.removeEventListener("keydown", this._onKeyDown);

    const prevBtn = document.getElementById("prevBtn");
    const nextBtn = document.getElementById("nextBtn");
    const closeBtn = document.getElementById("closeWrappedBtn");
    const wrappedContent = document.getElementById("wrappedContent");
    const storyProgress = document.getElementById("storyProgress");
    const wrappedView = document.getElementById("wrappedView");

    if (prevBtn) prevBtn.removeEventListener("click", this._onPrevClick);
    if (nextBtn) nextBtn.removeEventListener("click", this._onNextClick);
    if (closeBtn) closeBtn.removeEventListener("click", this._onCloseClick);
    if (storyProgress) {
      storyProgress.removeEventListener("click", this._onProgressClick);
    }
    if (wrappedContent) {
      wrappedContent.removeEventListener("click", this._onContentClick);
      wrappedContent.removeEventListener("error", this._onImageError, true);
    }
    if (wrappedView) {
      wrappedView.removeEventListener("touchstart", this._onTouchStart);
      wrappedView.removeEventListener("touchend", this._onTouchEnd);
    }
  }

  detectGenreMood() {
    const topGenreEntry = this.safeAccess(
      this.stats,
      "albumBasedStats.topGenresByPlays[0]",
      null
    );
    const genre = String(
      Array.isArray(topGenreEntry) ? topGenreEntry[0] : topGenreEntry || ""
    ).toLowerCase();
    if (!genre) return "default";
    if (
      /\b(rock|metal|punk|grunge|alt|alternative|hardcore|indie rock|post-rock)\b/i.test(
        genre
      )
    ) {
      return "rock";
    }
    if (
      /\b(electronic|techno|house|hip-hop|hip hop|rap|edm|synth|dnb|drum and bass|trap|trance|dubstep|electro|dance)\b/i.test(
        genre
      )
    ) {
      return "electronic";
    }
    if (
      /\b(jazz|classical|soul|folk|blues|acoustic|ambient|opera|orchestral|chamber|bossa)\b/i.test(
        genre
      )
    ) {
      return "classic";
    }
    return "default";
  }

  exitToLogin() {
    if (this.onExit) {
      this.onExit();
    } else if (window.navidromeApp?.showLogin) {
      window.navidromeApp.showLogin();
    }
  }

  safeAccess(obj, path, defaultValue = null) {
    try {
      const normalized = path.replace(/\[(\d+)\]/g, ".$1");
      const val = normalized
        .split(".")
        .reduce((o, p) => (o !== null && o !== undefined ? o[p] : undefined), obj);
      return val === undefined || val === null ? defaultValue : val;
    } catch {
      return defaultValue;
    }
  }

  normalizeArtistItem(item) {
    if (Array.isArray(item)) {
      return {
        name: item[0] || "Unknown Artist",
        plays: Number(item[1]) || 0,
        imageUrl: "",
        imageType: "none",
      };
    }
    if (item && typeof item === "object") {
      return {
        name: item.name || "Unknown Artist",
        plays: Number(item.plays) || 0,
        imageUrl: sanitizeImageUrl(item.imageUrl || ""),
        imageType: item.imageType || "none",
      };
    }
    return { name: "Unknown Artist", plays: 0, imageUrl: "", imageType: "none" };
  }

  normalizeArtistsLabel(artists) {
    if (Array.isArray(artists)) {
      const names = artists
        .map((a) => (typeof a === "string" ? a : a?.name))
        .filter(Boolean);
      return names.join(", ") || "Unknown Artist";
    }
    if (typeof artists === "string" && artists.trim()) {
      return artists.trim();
    }
    return "Unknown Artist";
  }

  renderArtwork(imageUrl, label, shape = "circle", sizeClass = "art-md") {
    const safeUrl = sanitizeImageUrl(imageUrl);
    const initials = escapeHtml(getInitials(label));
    const { bg, fg } = getAvatarColor(label);
    const safeAlt = escapeHtml(label || "Artwork");

    if (safeUrl) {
      return `
        <div class="artwork-frame ${shape} ${sizeClass}" data-initials="${initials}" data-bg="${bg}" data-fg="${fg}">
          <img src="${escapeHtml(safeUrl)}" alt="${safeAlt}" width="160" height="160" loading="lazy" referrerpolicy="no-referrer" class="artwork-img" />
        </div>
      `;
    }

    return `
      <div class="artwork-frame ${shape} ${sizeClass} is-monogram" style="background:${bg};color:${fg}">
        <span class="artwork-fallback" aria-hidden="true">${initials}</span>
      </div>
    `;
  }

  createSections() {
    const definitions = [
      { label: "Intro", theme: "ink", html: this.createWelcomeSection() },
      { label: "Time", theme: "chartreuse", html: this.createListeningTimeSection() },
      { label: "Artists", theme: "coral-ink", html: this.createTopArtistsSection() },
      { label: "Albums", theme: "cobalt", html: this.createTopAlbumsSection() },
      { label: "Songs", theme: "lime-ink", html: this.createTopSongsSection() },
      { label: "Diversity", theme: "vermilion", html: this.createDiversitySection() },
      { label: "Ratings", theme: "amber-ink", html: this.createRatingSection() },
      { label: "Summary", theme: "summary", html: this.createSummarySection() },
    ].filter((item) => item.html !== null);

    this.sections = definitions.map((d) => d.html);
    this.sectionMeta = definitions.map((d) => ({ label: d.label, theme: d.theme }));
  }

  createWelcomeSection() {
    const username = this.safeAccess(this.stats, "username", "Music Lover");
    const generatedAt = this.safeAccess(
      this.stats,
      "generatedAt",
      new Date().toLocaleDateString()
    );
    const totalSongs = Number(this.safeAccess(this.stats, "totalSongs", 0)) || 0;
    const totalAlbums = Number(this.safeAccess(this.stats, "totalAlbums", 0)) || 0;
    const totalArtists = Number(this.safeAccess(this.stats, "totalArtists", 0)) || 0;
    const totalDuration = Number(this.safeAccess(this.stats, "totalDuration", 0)) || 0;

    return `
      <section class="wrapped-section" data-theme="ink" aria-label="Welcome">
        <div class="slide-inner intro-layout">
          <div class="intro-hero">
            <p class="chapter-kicker">All-Time Music Recap</p>
            <h2 class="hero-display">${escapeHtml(username)}</h2>
            <p class="section-subtitle">
              Your personal Navidrome library, distilled from every play, album, and rating.
            </p>
            <p class="meta-footnote">Generated on ${escapeHtml(generatedAt)}</p>
          </div>

          ${
            totalSongs === 0
              ? '<div class="empty-state-box"><p>No library data available on this server.</p></div>'
              : `<div class="stats-grid welcome-grid" id="welcomeStats">
                  <div class="stat-card" style="--row-index:0">
                    <div class="stat-number" data-count-to="${totalSongs}" data-count-decimals="0">${totalSongs.toLocaleString()}</div>
                    <div class="stat-label">Tracks in Library</div>
                  </div>
                  <div class="stat-card" style="--row-index:1">
                    <div class="stat-number" data-count-to="${totalAlbums}" data-count-decimals="0">${totalAlbums.toLocaleString()}</div>
                    <div class="stat-label">Albums</div>
                  </div>
                  <div class="stat-card" style="--row-index:2">
                    <div class="stat-number" data-count-to="${totalArtists}" data-count-decimals="0">${totalArtists.toLocaleString()}</div>
                    <div class="stat-label">Artists</div>
                  </div>
                  <div class="stat-card" style="--row-index:3">
                    <div class="stat-number">${escapeHtml(formatListeningTime(totalDuration))}</div>
                    <div class="stat-label">Catalog Runtime</div>
                  </div>
                </div>`
          }
        </div>
      </section>
    `;
  }

  createListeningTimeSection() {
    const listeningTime = Number(this.safeAccess(this.stats, "listeningTime", 0)) || 0;
    const formattedDuration = formatListeningTime(listeningTime);
    const totalMinutes = formatTotalMinutes(listeningTime);

    const genreData = this.getChartData(
      "albumBasedStats.topGenresByPlays",
      "genreBreakdown"
    );
    const genreChart = this.createChart("genre", genreData, this.colors.genre);

    const decadeData = this.getChartData(
      "albumBasedStats.topDecadesByPlays",
      "decadeBreakdown"
    );
    const decadeChart = this.createChart("decade", decadeData, this.colors.decade);

    return `
      <section class="wrapped-section" data-theme="chartreuse" aria-label="Listening Time and Taste Split">
        <div class="slide-inner">
          <p class="chapter-kicker">Time &amp; Taste</p>
          <h2 class="section-title">Your Listening Clock</h2>

          ${
            listeningTime === 0
              ? '<div class="empty-state-box"><p>No listening time recorded yet. Play some tracks in Navidrome to populate this slide.</p></div>'
              : `<div class="time-hero-block">
                  <div class="giant-stat" data-count-to="${Math.round(listeningTime / 60)}" data-count-decimals="0">${escapeHtml(totalMinutes)}</div>
                  <div class="giant-unit">minutes streamed</div>
                  <div class="time-exact-pill">Exact total: ${escapeHtml(formattedDuration)}</div>
                  <p class="time-narrative">${this.getTimeMessage(listeningTime)}</p>
                </div>`
          }

          <div class="charts-stack">
            <div class="chart-container" data-chart-group="genre">
              <div class="chart-header-row">
                <h3 class="chart-title">Top Genres by Plays</h3>
                <span class="chart-readout" id="readout-genre">${escapeHtml(genreChart.defaultReadout)}</span>
              </div>
              <div class="chart-wrapper">
                <div class="chart-bar">${genreChart.bar}</div>
              </div>
              <div class="chart-key">${genreChart.key}</div>
            </div>

            <div class="chart-container" data-chart-group="decade">
              <div class="chart-header-row">
                <h3 class="chart-title">Top Decades by Plays</h3>
                <span class="chart-readout" id="readout-decade">${escapeHtml(decadeChart.defaultReadout)}</span>
              </div>
              <div class="chart-wrapper">
                <div class="chart-bar">${decadeChart.bar}</div>
              </div>
              <div class="chart-key">${decadeChart.key}</div>
            </div>
          </div>
        </div>
      </section>
    `;
  }

  getChartData(dataPath, countPath) {
    const rawData = this.safeAccess(this.stats, dataPath, []);
    if (!Array.isArray(rawData) || rawData.length === 0) return [];
    const total = rawData.reduce((sum, [, plays]) => sum + (Number(plays) || 0), 0) || 1;

    return rawData.map(([label, plays]) => {
      const safeLabel = label || "Unknown";
      const playCount = Number(plays) || 0;
      const songCount = Number(this.safeAccess(this.stats, `${countPath}.${safeLabel}`, 0)) || 0;
      return {
        label: safeLabel,
        count: songCount,
        plays: playCount,
        percent: ((playCount / total) * 100).toFixed(1),
      };
    });
  }

  createChart(type, data, colors) {
    if (!data.length) {
      return {
        bar: '<div class="chart-empty">No data recorded</div>',
        key: "",
        defaultReadout: "No breakdown available",
      };
    }

    let bar = "";
    let key = "";

    data.forEach((item, index) => {
      const color = colors[index % colors.length];
      const readout = `${item.label}: ${item.plays.toLocaleString()} plays (${item.percent}%), ${item.count.toLocaleString()} songs`;
      const isSelected = index === 0 ? "is-selected" : "";
      bar += `
        <button
          type="button"
          class="chart-segment ${isSelected}"
          data-chart-target="${type}"
          data-readout="${escapeHtml(readout)}"
          aria-label="${escapeHtml(readout)}"
          style="background:${color}; width:${item.percent}%"
        ></button>`;
      key += `
        <button
          type="button"
          class="chart-key-item ${isSelected}"
          data-chart-target="${type}"
          data-readout="${escapeHtml(readout)}"
        >
          <span class="chart-key-color" style="background:${color}" aria-hidden="true"></span>
          <span>${escapeHtml(item.label)} (${item.percent}%)</span>
        </button>`;
    });

    const first = data[0];
    const defaultReadout = `${first.label}: ${first.plays.toLocaleString()} plays (${first.percent}%), ${first.count.toLocaleString()} songs`;

    return { bar, key, defaultReadout };
  }

  createTopArtistsSection() {
    const rawArtists = this.safeAccess(this.stats, "topArtistsByPlays", []);
    const artists = Array.isArray(rawArtists)
      ? rawArtists.map((a) => this.normalizeArtistItem(a))
      : [];
    const deepTop = this.safeAccess(this.stats, "deepArtists[0]", null);

    return `
      <section class="wrapped-section" data-theme="coral-ink" aria-label="Top Artists">
        <div class="slide-inner">
          <p class="chapter-kicker">Heavy Rotation</p>
          <h2 class="section-title">Top Artists</h2>
          <p class="section-subtitle">The voices and bands that defined your queue</p>
          ${
            !artists.length
              ? '<div class="empty-state-box"><p>No artist play counts recorded yet.</p></div>'
              : this.renderArtistsSpotlight(artists, deepTop)
          }
        </div>
      </section>
    `;
  }

  renderArtistsSpotlight(artists, deepTop) {
    const lead = artists[0];
    const rest = artists.slice(1, 10);
    const maxPlays = Math.max(...artists.map((a) => a.plays), 1);

    let deepMeta = "";
    if (deepTop && deepTop.name === lead.name) {
      const bits = [];
      if (deepTop.listeningTime) {
        bits.push(`${formatListeningTime(deepTop.listeningTime)} listened`);
      }
      if (deepTop.albumCount) {
        bits.push(`${deepTop.albumCount} albums`);
      }
      if (bits.length) {
        deepMeta = `<div class="spotlight-meta">${escapeHtml(bits.join(" | "))}</div>`;
      }
    }

    return `
      <div class="spotlight-layout">
        <article class="spotlight-hero artist-spotlight">
          <div class="spotlight-badge">#1 Artist</div>
          ${this.renderArtwork(lead.imageUrl, lead.name, "circle", "art-xl")}
          <div class="spotlight-body">
            <h3 class="spotlight-name">${escapeHtml(lead.name)}</h3>
            <div class="spotlight-plays">${lead.plays.toLocaleString()} plays</div>
            ${deepMeta}
          </div>
        </article>

        <ol class="ranked-list">
          ${rest
            .map((artist, idx) => {
              const rank = idx + 2;
              const width = Math.max(4, Math.round((artist.plays / maxPlays) * 100));
              return `
                <li class="ranked-row" style="--row-index:${idx}">
                  <span class="ranked-num">${String(rank).padStart(2, "0")}</span>
                  ${this.renderArtwork(artist.imageUrl, artist.name, "circle", "art-sm")}
                  <div class="ranked-info">
                    <div class="ranked-name">${escapeHtml(artist.name)}</div>
                    <div class="ranked-bar-track" aria-hidden="true">
                      <div class="ranked-bar-fill" style="width:${width}%"></div>
                    </div>
                  </div>
                  <div class="ranked-plays">${artist.plays.toLocaleString()}</div>
                </li>
              `;
            })
            .join("")}
        </ol>
      </div>
    `;
  }

  createTopAlbumsSection() {
    const rawAlbums = this.safeAccess(this.stats, "topAlbumsByPlaycount", []);
    const albums = Array.isArray(rawAlbums) ? rawAlbums : [];

    return `
      <section class="wrapped-section" data-theme="cobalt" aria-label="Top Albums">
        <div class="slide-inner">
          <p class="chapter-kicker">Full Records</p>
          <h2 class="section-title">Top Albums</h2>
          <p class="section-subtitle">The records you kept coming back to from start to finish</p>
          ${
            !albums.length
              ? '<div class="empty-state-box"><p>No album play counts recorded yet.</p></div>'
              : this.renderAlbumsSpotlight(albums)
          }
        </div>
      </section>
    `;
  }

  renderAlbumsSpotlight(albums) {
    const lead = albums[0];
    const leadArtist = this.normalizeArtistsLabel(lead.artists);
    const leadPlays = Number(lead.playCount) || 0;
    const rest = albums.slice(1, 8);
    const maxPlays = Math.max(...albums.map((a) => Number(a.playCount) || 0), 1);

    return `
      <div class="spotlight-layout">
        <article class="spotlight-hero album-spotlight">
          <div class="spotlight-badge">#1 Album</div>
          ${this.renderArtwork(lead.imageUrl || "", lead.name || "Album", "square", "art-xl")}
          <div class="spotlight-body">
            <h3 class="spotlight-name">${escapeHtml(lead.name || "Unknown Album")}</h3>
            <p class="spotlight-artist">${escapeHtml(leadArtist)}</p>
            <div class="spotlight-plays">${leadPlays.toLocaleString()} plays</div>
          </div>
        </article>

        <ol class="ranked-list">
          ${rest
            .map((album, idx) => {
              const rank = idx + 2;
              const plays = Number(album.playCount) || 0;
              const width = Math.max(4, Math.round((plays / maxPlays) * 100));
              const artistLabel = this.normalizeArtistsLabel(album.artists);
              return `
                <li class="ranked-row" style="--row-index:${idx}">
                  <span class="ranked-num">${String(rank).padStart(2, "0")}</span>
                  ${this.renderArtwork(album.imageUrl || "", album.name || "Album", "square", "art-sm")}
                  <div class="ranked-info">
                    <div class="ranked-name">${escapeHtml(album.name || "Unknown Album")}</div>
                    <div class="ranked-sub">${escapeHtml(artistLabel)}</div>
                    <div class="ranked-bar-track" aria-hidden="true">
                      <div class="ranked-bar-fill" style="width:${width}%"></div>
                    </div>
                  </div>
                  <div class="ranked-plays">${plays.toLocaleString()}</div>
                </li>
              `;
            })
            .join("")}
        </ol>
      </div>
    `;
  }

  createTopSongsSection() {
    let topSongs = this.safeAccess(this.stats, "topSongsByPlaycount", []);
    if (!Array.isArray(topSongs)) topSongs = [];

    if (topSongs.length > 0 && Array.isArray(topSongs[0])) {
      topSongs = topSongs.map((song) => ({
        title: song[0] || "Unknown Song",
        artists: [{ name: song[1] || "Unknown Artist" }],
        plays: Number(song[2]) || 0,
        imageUrl: "",
      }));
    }

    return `
      <section class="wrapped-section" data-theme="lime-ink" aria-label="Top Songs">
        <div class="slide-inner">
          <p class="chapter-kicker">On Repeat</p>
          <h2 class="section-title">Top Tracks</h2>
          <p class="section-subtitle">The songs at the top of your play counts</p>
          ${
            !topSongs.length
              ? '<div class="empty-state-box"><p>No track play counts recorded yet.</p></div>'
              : this.renderSongsTracklist(topSongs.slice(0, 8))
          }
        </div>
      </section>
    `;
  }

  renderSongsTracklist(songs) {
    const maxPlays = Math.max(...songs.map((s) => Number(s.plays) || 0), 1);

    return `
      <ol class="tracklist-editorial">
        ${songs
          .map((song, idx) => {
            const rank = idx + 1;
            const plays = Number(song.plays) || 0;
            const width = Math.max(4, Math.round((plays / maxPlays) * 100));
            const artistLabel = this.normalizeArtistsLabel(song.artists || song.artist);
            return `
              <li class="track-row ${rank === 1 ? "is-lead-track" : ""}" style="--row-index:${idx}">
                <span class="track-num">${String(rank).padStart(2, "0")}</span>
                ${this.renderArtwork(song.imageUrl || "", song.title || "Track", "square", "art-sm")}
                <div class="ranked-info">
                  <div class="ranked-name">${escapeHtml(song.title || "Unknown Track")}</div>
                  <div class="ranked-sub">${escapeHtml(artistLabel)}</div>
                  <div class="ranked-bar-track" aria-hidden="true">
                    <div class="ranked-bar-fill" style="width:${width}%"></div>
                  </div>
                </div>
                <div class="ranked-plays">${plays.toLocaleString()}</div>
              </li>
            `;
          })
          .join("")}
      </ol>
    `;
  }

  createDiversitySection() {
    const diversityScore = parseFloat(this.safeAccess(this.stats, "diversityScore", 0));
    const trueDiversity = this.safeAccess(
      this.stats,
      "albumBasedStats.trueArtistDiversity",
      {}
    );
    const listenedArtists = Number(trueDiversity.listened) || 0;
    const libraryArtists = Number(trueDiversity.total) || 0;
    const discoveryRate = Number(trueDiversity.percentage) || 0;
    const score = isNaN(diversityScore) ? 0 : diversityScore;

    return `
      <section class="wrapped-section" data-theme="vermilion" aria-label="Artist Diversity">
        <div class="slide-inner">
          <p class="chapter-kicker">Exploration Index</p>
          <h2 class="section-title">Artist Diversity</h2>
          <div class="giant-stat" data-count-to="${score.toFixed(1)}" data-count-decimals="1" data-count-suffix="%">${score.toFixed(1)}%</div>
          <p class="diversity-copy">${this.getDiversityMessage(score)}</p>

          <div class="stats-grid three-up" id="diversity-stats">
            <div class="stat-card" style="--row-index:0">
              <div class="stat-number" data-count-to="${listenedArtists}" data-count-decimals="0">${listenedArtists.toLocaleString()}</div>
              <div class="stat-label">Artists Played</div>
            </div>
            <div class="stat-card" style="--row-index:1">
              <div class="stat-number" data-count-to="${libraryArtists}" data-count-decimals="0">${libraryArtists.toLocaleString()}</div>
              <div class="stat-label">Artists in Library</div>
            </div>
            <div class="stat-card" style="--row-index:2">
              <div class="stat-number" data-count-to="${discoveryRate.toFixed(1)}" data-count-decimals="1" data-count-suffix="%">${discoveryRate.toFixed(1)}%</div>
              <div class="stat-label">Catalog Explored</div>
            </div>
          </div>

          <p class="meta-footnote">
            Calculated from how evenly your total plays are distributed across artists.
          </p>
        </div>
      </section>
    `;
  }

  createRatingSection() {
    const ratingDist = this.safeAccess(this.stats, "ratingDistribution", {});
    const totalSongs = Number(this.safeAccess(this.stats, "totalSongs", 0)) || 0;
    const totalRated =
      (Number(ratingDist["5_star"]) || 0) +
      (Number(ratingDist["4_star"]) || 0) +
      (Number(ratingDist["3_star"]) || 0) +
      (Number(ratingDist["2_star"]) || 0) +
      (Number(ratingDist["1_star"]) || 0);
    const unratedSongs = Math.max(0, totalSongs - totalRated);
    const correctedRatingDist = { ...ratingDist, unrated: unratedSongs };
    const avgRating = this.calculateAverageRating(correctedRatingDist);

    return `
      <section class="wrapped-section" data-theme="amber-ink" aria-label="Rating Habits">
        <div class="slide-inner">
          <p class="chapter-kicker">Critical Ear</p>
          <h2 class="section-title">Rating Habits</h2>
          <p class="section-subtitle">How generously you hand out stars across your collection</p>

          <div class="rating-horizontal-container">
            <div class="rating-cards-horizontal">
              <div class="stat-card" style="--row-index:0">
                <div class="stat-number">${totalRated.toLocaleString()}</div>
                <div class="stat-label">Rated Tracks</div>
              </div>
              <div class="stat-card" style="--row-index:1">
                <div class="stat-number">${unratedSongs.toLocaleString()}</div>
                <div class="stat-label">Unrated Tracks</div>
              </div>
              <div class="stat-card" style="--row-index:2">
                <div class="stat-number">${avgRating.toFixed(1)} / 5</div>
                <div class="stat-label">Average Rating</div>
              </div>
            </div>

            <div class="rating-chart-horizontal">
              ${this.renderHorizontalRatingDistribution(correctedRatingDist)}
            </div>
          </div>
        </div>
      </section>
    `;
  }

  renderHorizontalRatingDistribution(ratingDist) {
    const total = Object.values(ratingDist).reduce((s, c) => s + (Number(c) || 0), 0);
    const ratings = ["5_star", "4_star", "3_star", "2_star", "1_star", "unrated"];
    const labels = ["5 Stars", "4 Stars", "3 Stars", "2 Stars", "1 Star", "Unrated"];

    return `
      <div class="horizontal-rating-chart">
        ${ratings
          .map((r, i) => {
            const count = Number(ratingDist[r]) || 0;
            const pct = total ? (count / total) * 100 : 0;
            const barWidth = count > 0 ? Math.max(4, pct) : 0;
            return `
              <div class="horizontal-rating-bar-container" style="--row-index:${i}">
                <div class="horizontal-rating-label">${labels[i]}</div>
                <div class="horizontal-rating-bar-wrapper">
                  <div class="horizontal-rating-bar ${r === "unrated" ? "is-unrated" : ""}" style="width:${barWidth}%"></div>
                </div>
                <div class="horizontal-rating-percentage">${count.toLocaleString()} (${pct.toFixed(1)}%)</div>
              </div>`;
          })
          .join("")}
      </div>
    `;
  }

  createSummarySection() {
    const username = this.safeAccess(this.stats, "username", "Music Lover");
    const totalPlays = Number(this.safeAccess(this.stats, "albumBasedStats.totalPlays", 0)) || 0;
    const listeningTime = Number(this.safeAccess(this.stats, "listeningTime", 0)) || 0;
    const formattedDuration = formatListeningTime(listeningTime);
    const totalMinutes = formatTotalMinutes(listeningTime);
    const diversity = parseFloat(this.safeAccess(this.stats, "diversityScore", 0)) || 0;

    const rawTopArtist = this.safeAccess(this.stats, "topArtistsByPlays[0]", null);
    const topArtist = rawTopArtist ? this.normalizeArtistItem(rawTopArtist) : null;
    const topGenreEntry = this.safeAccess(this.stats, "albumBasedStats.topGenresByPlays[0]", null);
    const topGenreName = Array.isArray(topGenreEntry) ? topGenreEntry[0] : "";

    const neglectedTrack = this.safeAccess(this.stats, "neglectedTrack", null);
    const neglectedDays = neglectedTrack?.playedDate
      ? daysSinceYYYYMMDD(neglectedTrack.playedDate)
      : null;

    const timeMessage = this.getTimeMessage(listeningTime);
    const diversityMessage = this.getDiversityMessage(diversity);
    const ratingMessage = this.getRatingMessage(
      Number(this.safeAccess(this.stats, "albumBasedStats.totalRatings", 0)) || 0,
      totalPlays,
      Number(this.safeAccess(this.stats, "numFavorites", 0)) || 0
    );
    const audiophileMessage = this.getAudiophileMessage(
      Number(this.safeAccess(this.stats, "qualityScore", 0)) || 0,
      Number(this.safeAccess(this.stats, "qualityScoreByPlays", 0)) || 0,
      Number(this.safeAccess(this.stats, "percentLossless", 0)) || 0,
      Number(this.safeAccess(this.stats, "percentHiRes", 0)) || 0,
      Number(this.safeAccess(this.stats, "avgBitrate", 0)) || 0
    );

    const fourthCard = topGenreName
      ? `
        <div class="highlight-card" style="--row-index:3">
          <div class="highlight-label">Top Genre</div>
          <div class="highlight-value">${escapeHtml(topGenreName)}</div>
          <div class="highlight-sub">${Number(topGenreEntry[1] || 0).toLocaleString()} plays</div>
        </div>
      `
      : `
        <div class="highlight-card" style="--row-index:3">
          <div class="highlight-label">Audio Quality</div>
          <div class="highlight-value">${Number(this.safeAccess(this.stats, "qualityScore", 0))}/100</div>
          <div class="highlight-sub">${Number(this.safeAccess(this.stats, "percentLossless", 0))}% lossless</div>
        </div>
      `;

    const neglectedCard =
      neglectedTrack && neglectedTrack.title
        ? `
          <div class="neglected-callout">
            <span class="neglected-label">Most Neglected Track</span>
            <strong class="neglected-title">${escapeHtml(neglectedTrack.title)}</strong>
            <span class="neglected-meta">by ${escapeHtml(neglectedTrack.artist || "Unknown")}${
            neglectedDays !== null ? `, last played ${neglectedDays} days ago` : ""
          }</span>
          </div>
        `
        : "";

    return `
      <section class="wrapped-section" data-theme="summary" aria-label="Summary">
        <div class="slide-inner summary-poster">
          <div class="summary-header-card">
            ${
              topArtist
                ? this.renderArtwork(topArtist.imageUrl, topArtist.name, "circle", "art-lg")
                : ""
            }
            <div class="summary-header-text">
              <p class="chapter-kicker">Final Poster</p>
              <h2 class="section-title">${escapeHtml(username)}'s Wrapped</h2>
              ${
                topArtist
                  ? `<p class="summary-lead">#1 Artist: <strong>${escapeHtml(
                      topArtist.name
                    )}</strong> (${topArtist.plays.toLocaleString()} plays)</p>`
                  : ""
              }
            </div>
          </div>

          <div class="summary-highlights" id="summary-stats">
            <div class="highlight-card" style="--row-index:0">
              <div class="highlight-label">Total Plays</div>
              <div class="highlight-value" data-count-to="${totalPlays}" data-count-decimals="0">${totalPlays.toLocaleString()}</div>
              <div class="highlight-sub">tracks spun</div>
            </div>
            <div class="highlight-card highlight-accent" style="--row-index:1">
              <div class="highlight-label">Listening Time</div>
              <div class="highlight-value" data-count-to="${Math.round(listeningTime / 60)}" data-count-decimals="0" data-count-suffix=" min">${escapeHtml(totalMinutes)} min</div>
              <div class="highlight-sub">${escapeHtml(formattedDuration)}</div>
            </div>
            <div class="highlight-card" style="--row-index:2">
              <div class="highlight-label">Top Artist</div>
              <div class="highlight-value">${escapeHtml(topArtist ? topArtist.name : "None")}</div>
              <div class="highlight-sub">${topArtist ? `${topArtist.plays.toLocaleString()} plays` : ""}</div>
            </div>
            ${fourthCard}
          </div>

          ${neglectedCard}

          <div class="summary-notes">
            <p>${timeMessage}</p>
            <p>${diversityMessage}</p>
            <p>${ratingMessage}</p>
            <p>${audiophileMessage}</p>
          </div>

          <div class="summary-actions">
            <button type="button" class="share-button" id="shareWrappedBtn">
              Download Share Card
            </button>
            <button type="button" class="secondary-btn summary-reset-btn" id="generate-again">
              Start Over
            </button>
          </div>
        </div>
      </section>
    `;
  }

  getTimeMessage(totalSeconds) {
    const s = Math.max(0, Math.floor(Number(totalSeconds) || 0));
    const days = Math.floor(s / 86400);
    const hours = Math.floor((s % 86400) / 3600);
    const totalHours = Math.floor(s / 3600);
    const minutes = Math.floor((s % 3600) / 60);

    if (days >= 365) {
      return `You stacked <b>${days} days</b> (${hours} hours) of audio, more than a full calendar year of listening.`;
    }
    if (days >= 1) {
      return `You logged <b>${days} days, ${hours} hours, and ${minutes} minutes</b> across your library.`;
    }
    if (totalHours >= 1) {
      return `You clocked <b>${totalHours} hours and ${minutes} minutes</b> of music so far.`;
    }
    return `Every minute counts: <b>${minutes} minutes</b> logged so far.`;
  }

  getDiversityMessage(score) {
    const numScore = parseFloat(score) || 0;

    if (numScore >= 80) {
      return `Your diversity score is <b>${numScore.toFixed(1)}%</b>: wide-ranging ears, no single artist dominates your queue.`;
    }
    if (numScore >= 60) {
      return `Your diversity score is <b>${numScore.toFixed(1)}%</b>: clear favorites balanced with steady exploration.`;
    }
    if (numScore >= 40) {
      return `Your diversity score is <b>${numScore.toFixed(1)}%</b>: a reliable core rotation with regular detours.`;
    }
    return `Your diversity score is <b>${numScore.toFixed(1)}%</b>: deeply loyal to a focused group of artists.`;
  }

  getRatingMessage(rated, totalPlays, favorites) {
    const ratedPct = totalPlays ? Math.round((rated / totalPlays) * 100) : 0;
    const favPct = totalPlays ? Math.round((favorites / totalPlays) * 100) : 0;

    if (ratedPct > 70 && favPct > 20) {
      return `Rated <b>${ratedPct}%</b> and favorited <b>${favPct}%</b> relative to plays: analytical and enthusiastic.`;
    }
    if (ratedPct > 40 && favPct > 10) {
      return `Rated <b>${ratedPct}%</b> and favorited <b>${favPct}%</b> relative to plays: you curate with clear standards.`;
    }
    if (ratedPct === 0 && favPct > 0) {
      return `No star ratings yet, but <b>${favorites.toLocaleString()}</b> tracks marked as favorites.`;
    }
    if (ratedPct === 0 && favPct === 0) {
      return `No ratings or favorites recorded yet: you just press play and listen.`;
    }
    return `<b>${rated.toLocaleString()}</b> rated tracks and <b>${favorites.toLocaleString()}</b> favorites across your library.`;
  }

  getAudiophileMessage(qs, qsPlays, pctLoss, pctHR, avgKbps) {
    if (pctHR >= 50 && qs >= 95) {
      return `<b>Hi-Res Archive.</b> ${pctHR}% of your library is 24-bit / 96 kHz+ and your playback quality stays near the ceiling.`;
    }
    if (qs >= 90) {
      return `<b>Lossless First.</b> ${pctLoss}% lossless library with an average ${avgKbps} kbps stream profile.`;
    }
    if (qs >= 75) {
      return `<b>High-Fidelity Listener.</b> ${pctLoss}% lossless files keep your library crisp (${qsPlays}/100 play-weighted quality).`;
    }
    if (qs >= 55) {
      return `<b>Balanced Fidelity.</b> Mix of lossless and high-bitrate files averaging ${avgKbps} kbps.`;
    }
    return `<b>Practical Streamer.</b> Convenience over file size, averaging ${avgKbps} kbps across your collection.`;
  }

  calculateAverageRating(dist) {
    let total = 0;
    let count = 0;
    ["5_star", "4_star", "3_star", "2_star", "1_star"].forEach((key) => {
      const rating = parseInt(key.charAt(0), 10);
      const songCount = Number(dist[key]) || 0;
      total += rating * songCount;
      count += songCount;
    });
    return count ? total / count : 0;
  }

  render() {
    const wrappedContent = document.getElementById("wrappedContent");
    if (wrappedContent) {
      wrappedContent.innerHTML = this.sections.join("");
    }
  }

  renderProgressBar() {
    const container = document.getElementById("storyProgress");
    if (!container) return;

    container.innerHTML = this.sectionMeta
      .map(
        (meta, idx) => `
          <button
            type="button"
            class="story-seg ${idx === 0 ? "is-active" : ""}"
            role="tab"
            aria-selected="${idx === 0 ? "true" : "false"}"
            aria-label="Go to slide ${idx + 1}: ${escapeHtml(meta.label)}"
            data-slide-index="${idx}"
          >
            <span class="story-seg-fill"></span>
          </button>
        `
      )
      .join("");
  }

  setupNavigation() {
    const prevBtn = document.getElementById("prevBtn");
    const nextBtn = document.getElementById("nextBtn");
    const closeBtn = document.getElementById("closeWrappedBtn");
    const wrappedContent = document.getElementById("wrappedContent");
    const storyProgress = document.getElementById("storyProgress");
    const wrappedView = document.getElementById("wrappedView");

    if (prevBtn) prevBtn.addEventListener("click", this._onPrevClick);
    if (nextBtn) nextBtn.addEventListener("click", this._onNextClick);
    if (closeBtn) closeBtn.addEventListener("click", this._onCloseClick);
    if (storyProgress) storyProgress.addEventListener("click", this._onProgressClick);

    if (wrappedContent) {
      wrappedContent.addEventListener("click", this._onContentClick);
      wrappedContent.addEventListener("error", this._onImageError, true);
    }

    if (wrappedView) {
      wrappedView.addEventListener("touchstart", this._onTouchStart, { passive: true });
      wrappedView.addEventListener("touchend", this._onTouchEnd, { passive: true });
    }

    document.addEventListener("keydown", this._onKeyDown);
  }

  _handleKeyDown(e) {
    const wrappedView = document.getElementById("wrappedView");
    if (!wrappedView || wrappedView.style.display === "none") return;

    if (e.key === "ArrowLeft") this.prevSection();
    else if (e.key === "ArrowRight") this.nextSection();
    else if (e.key === "Escape") this.exitToLogin();
  }

  _handleTouchStart(e) {
    if (!e.touches || e.touches.length !== 1) return;
    this.touchStartX = e.touches[0].clientX;
    this.touchStartY = e.touches[0].clientY;
  }

  _handleTouchEnd(e) {
    if (this.touchStartX === null || !e.changedTouches || !e.changedTouches.length) {
      return;
    }
    const dx = e.changedTouches[0].clientX - this.touchStartX;
    const dy = e.changedTouches[0].clientY - this.touchStartY;
    this.touchStartX = null;
    this.touchStartY = null;

    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      if (dx < 0) this.nextSection();
      else this.prevSection();
    }
  }

  _handleProgressClick(e) {
    const btn = e.target.closest(".story-seg");
    if (!btn) return;
    const idx = parseInt(btn.dataset.slideIndex, 10);
    if (!isNaN(idx)) this.showSection(idx);
  }

  _handleContentClick(e) {
    if (e.target.closest("#generate-again")) {
      localStorage.removeItem("navidrome_wrapped");
      this.exitToLogin();
      return;
    }

    const chartTrigger = e.target.closest("[data-chart-target]");
    if (chartTrigger) {
      const target = chartTrigger.dataset.chartTarget;
      const readout = chartTrigger.dataset.readout;
      const readoutEl = document.getElementById(`readout-${target}`);
      if (readoutEl && readout) {
        readoutEl.textContent = readout;
      }

      const group = chartTrigger.closest(".chart-container");
      if (group) {
        group.querySelectorAll("[data-chart-target]").forEach((el) => {
          el.classList.toggle("is-selected", el.dataset.readout === readout);
        });
      }
    }
  }

  _handleImageError(e) {
    const img = e.target;
    if (!img || img.tagName !== "IMG" || !img.classList.contains("artwork-img")) {
      return;
    }
    const frame = img.closest(".artwork-frame");
    if (!frame) return;

    const initials = frame.dataset.initials || "?";
    const bg = frame.dataset.bg || "#17171C";
    const fg = frame.dataset.fg || "#F7F6F2";

    frame.style.background = bg;
    frame.style.color = fg;
    frame.classList.add("is-monogram");
    frame.textContent = "";

    const span = document.createElement("span");
    span.className = "artwork-fallback";
    span.setAttribute("aria-hidden", "true");
    span.textContent = initials;
    frame.appendChild(span);
  }

  animateActiveNumbers(sectionEl) {
    if (!sectionEl || typeof requestAnimationFrame !== "function") return;
    if (
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const targets = sectionEl.querySelectorAll("[data-count-to]");
    if (!targets || !targets.length) return;

    const duration = 650;
    const start = performance.now();

    targets.forEach((el) => {
      const target = parseFloat(el.dataset.countTo);
      const decimals = parseInt(el.dataset.countDecimals || "0", 10);
      const suffix = el.dataset.countSuffix || "";
      if (isNaN(target)) return;

      const step = (now) => {
        const progress = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - progress, 3);
        const current = target * eased;

        if (decimals > 0) {
          el.textContent = `${current.toFixed(decimals)}${suffix}`;
        } else {
          el.textContent = `${Math.round(current).toLocaleString()}${suffix}`;
        }

        if (progress < 1) {
          const frameId = requestAnimationFrame(step);
          this._animFrames.add(frameId);
        } else {
          el.textContent =
            decimals > 0
              ? `${target.toFixed(decimals)}${suffix}`
              : `${Math.round(target).toLocaleString()}${suffix}`;
        }
      };

      const frameId = requestAnimationFrame(step);
      this._animFrames.add(frameId);
    });
  }

  showSection(index) {
    this.cancelAnimations();
    const sections = document.querySelectorAll(".wrapped-section");
    const prevBtn = document.getElementById("prevBtn");
    const nextBtn = document.getElementById("nextBtn");
    const wrappedView = document.getElementById("wrappedView");
    const slideCounter = document.getElementById("slideCounter");

    if (sections.length === 0) return;

    sections.forEach((section) => section.classList.remove("active"));

    if (index >= 0 && index < sections.length) {
      const activeSection = sections[index];
      activeSection.classList.add("active");
      this.currentSection = index;

      const theme = activeSection.dataset.theme || "ink";
      if (wrappedView) {
        wrappedView.dataset.theme = theme;
        wrappedView.dataset.genreMood = this.genreMood;
        wrappedView.scrollTop = 0;
      }

      document.querySelectorAll(".story-seg").forEach((seg, segIdx) => {
        const isCurrent = segIdx === index;
        const isPast = segIdx < index;
        seg.classList.toggle("is-active", isCurrent);
        seg.classList.toggle("is-done", isPast);
        seg.setAttribute("aria-selected", isCurrent ? "true" : "false");
      });

      if (slideCounter) {
        slideCounter.textContent = `${index + 1} / ${sections.length}`;
      }

      if (prevBtn) prevBtn.disabled = index === 0;
      if (nextBtn) {
        nextBtn.disabled = index === sections.length - 1;
        nextBtn.textContent = index === sections.length - 2 ? "Summary" : "Next";
      }

      this.animateActiveNumbers(activeSection);
    }
  }

  nextSection() {
    if (this.currentSection < this.sections.length - 1) {
      this.showSection(this.currentSection + 1);
    }
  }

  prevSection() {
    if (this.currentSection > 0) {
      this.showSection(this.currentSection - 1);
    }
  }
}
