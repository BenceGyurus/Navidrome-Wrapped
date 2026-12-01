// Client-side Navidrome API client
const LASTFM_PLACEHOLDER_HASH = "2a96cbd8b46e442fc41c2b86b821562f";

class ClientSideND {
  constructor(url, user, pass) {
    this.root = url.replace(/\/$/, "");
    this.user = user;
    this.pass = pass;
    this.base = `${this.root}/rest`;
  }

  _rand(len = 16) {
    const array = new Uint8Array(len);
    crypto.getRandomValues(array);
    return Array.from(array, (byte) => byte.toString(16).padStart(2, "0"))
      .join("")
      .slice(0, len);
  }

  _buildUrl(end, params = {}) {
    const salt = this._rand();
    const token = md5(this.pass + salt);
    const queryParams = new URLSearchParams({
      u: this.user,
      t: token,
      s: salt,
      v: "1.16.1",
      c: "wrapped",
      f: "json",
      ...params,
    });
    return `${this.base}/${end}?${queryParams}`;
  }

  async _req(end, params = {}) {
    try {
      const response = await fetch(this._buildUrl(end, params), {
        method: "GET",
        headers: {
          Accept: "application/json",
        },
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();
      return data["subsonic-response"]?.status === "ok"
        ? data["subsonic-response"]
        : null;
    } catch (error) {
      return null;
    }
  }

  async _fetchCoverAsDataUrl(coverArtId, size = 300) {
    if (!coverArtId) return null;
    try {
      const url = this._buildUrl("getCoverArt", {
        id: String(coverArtId),
        size: String(size),
      });
      const response = await fetch(url, { method: "GET" });
      if (!response.ok) return null;
      const contentType = (response.headers.get("content-type") || "").toLowerCase();
      if (!contentType.startsWith("image/")) return null;

      const blob = await response.blob();
      if (!blob || blob.size === 0) return null;

      const maxDim = 256;
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;

      if (typeof createImageBitmap === "function") {
        const bitmap = await createImageBitmap(blob);
        try {
          const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
          canvas.width = Math.max(1, Math.round(bitmap.width * scale));
          canvas.height = Math.max(1, Math.round(bitmap.height * scale));
          ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        } finally {
          bitmap.close();
        }
      } else {
        const objUrl = URL.createObjectURL(blob);
        try {
          const img = await new Promise((resolve, reject) => {
            const el = new Image();
            el.onload = () => resolve(el);
            el.onerror = reject;
            el.src = objUrl;
          });
          const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        } finally {
          URL.revokeObjectURL(objUrl);
        }
      }

      return canvas.toDataURL("image/jpeg", 0.82);
    } catch {
      return null;
    }
  }

  _isValidExternalArtistImage(url) {
    const safe = sanitizeImageUrl(url);
    if (!safe) return "";
    if (safe.toLowerCase().includes(LASTFM_PLACEHOLDER_HASH)) return "";
    return safe;
  }

  async _fetchArtistImage(artistId, fallbackAlbumCoverId) {
    if (artistId) {
      const infoRes = await this._req("getArtistInfo2", { id: artistId });
      const info = infoRes?.artistInfo2;
      if (info) {
        const candidate =
          this._isValidExternalArtistImage(info.largeImageUrl) ||
          this._isValidExternalArtistImage(info.mediumImageUrl) ||
          this._isValidExternalArtistImage(info.smallImageUrl);
        if (candidate) {
          return { imageUrl: candidate, imageType: "artist" };
        }
      }

      const artistRes = await this._req("getArtist", { id: artistId });
      const artistCover = artistRes?.artist?.coverArt;
      if (artistCover) {
        const dataUrl = await this._fetchCoverAsDataUrl(artistCover, 300);
        if (dataUrl) return { imageUrl: dataUrl, imageType: "artist" };
      }

      const prefixedId = String(artistId).startsWith("ar-")
        ? String(artistId)
        : `ar-${artistId}`;
      const arDataUrl = await this._fetchCoverAsDataUrl(prefixedId, 300);
      if (arDataUrl) return { imageUrl: arDataUrl, imageType: "artist" };
    }

    if (fallbackAlbumCoverId) {
      const albDataUrl = await this._fetchCoverAsDataUrl(fallbackAlbumCoverId, 300);
      if (albDataUrl) return { imageUrl: albDataUrl, imageType: "album" };
    }

    return { imageUrl: null, imageType: "none" };
  }

  async _runBatch(items, worker, concurrency = 4) {
    const queue = [...items];
    const runners = Array.from(
      { length: Math.min(concurrency, queue.length) },
      async () => {
        while (queue.length > 0) {
          const item = queue.shift();
          await worker(item);
        }
      }
    );
    await Promise.allSettled(runners);
  }

  fmtDur(s) {
    return formatListeningTime(s);
  }

  async stats(progressCallback = () => {}) {
    const albums = [];
    const songs = [];
    const seenAlbumIds = new Set();
    const seenSongIds = new Set();
    const artistPlays = new Map();
    const artistIdToName = new Map();
    const artistTopCover = new Map();
    const artistPrimaryId = new Map();

    let offset = 0;
    let totalPlays = 0;
    let totalSec = 0;
    let rated = 0;
    let ratingSum = 0;
    let oldestDate = Infinity;
    let oldestSong = null;
    let totalBitrate = 0;
    let bitrateCount = 0;
    let totalDuration = 0;
    let numFavorites = 0;
    const artistIds = new Set();
    const artistsListened = new Set();

    let totalQuality = 0;
    let qualityCount = 0;
    let totalQualityWeightedByPlays = 0;
    let losslessCount = 0;
    let hiResCount = 0;

    function computeQualityScore(s) {
      const suffix = (s.suffix || "").toLowerCase();
      const ct = (s.contentType || "").toLowerCase();
      const br = Number(s.bitRate) || 0;
      const sr = Number(s.samplingRate || s.sampleRate) || 0;
      const bd = Number(s.bitDepth) || 0;

      const losslessSuffixes = ["flac", "alac", "wav", "aiff", "aif", "ape"];
      const lossySuffixes = ["mp3", "aac", "m4a", "ogg", "opus"];

      const isLossless =
        losslessSuffixes.includes(suffix) ||
        ct.includes("flac") ||
        ct.includes("wav") ||
        ct.includes("alac") ||
        ct.includes("aiff");
      const isLossy =
        lossySuffixes.includes(suffix) ||
        ct.includes("mpeg") ||
        ct.includes("mp3") ||
        ct.includes("aac") ||
        ct.includes("ogg") ||
        ct.includes("opus");

      if (isLossless) {
        losslessCount++;
        if (bd >= 24 && sr >= 96000) {
          hiResCount++;
          return 100;
        }
        if (bd >= 24 && sr >= 48000) return 95;
        if (bd >= 16 && sr >= 44100) return 85;
        return 75;
      }

      if (isLossy) {
        if (br >= 320) return 75;
        if (br >= 256) return 60;
        if (br >= 192) return 45;
        if (br >= 128) return 30;
        return 15;
      }

      if (bd >= 24 && sr >= 96000) {
        hiResCount++;
        return 98;
      }
      if (br >= 320) return 70;
      if (br) return Math.min(70, Math.floor((br / 320) * 70));
      return 50;
    }

    /* fetch all albums */
    progressCallback(5, "Starting album scan", "albums");
    while (true) {
      const batch =
        (
          await this._req("getAlbumList2", {
            type: "alphabeticalByName",
            size: 500,
            offset,
          })
        )?.albumList2?.album || [];

      if (!batch.length) break;
      for (const albItem of batch) {
        if (albItem?.id && !seenAlbumIds.has(albItem.id)) {
          seenAlbumIds.add(albItem.id);
          albums.push(albItem);
        }
      }
      offset += batch.length;

      progressCallback(
        Math.min(28, 8 + (albums.length / 5000) * 20),
        `Fetched ${albums.length} albums`,
        "albums"
      );

      await new Promise((resolve) => setTimeout(resolve, 60));
    }

    progressCallback(30, `Processing ${albums.length} albums`, "albums");

    /* walk albums -> songs */
    for (let i = 0; i < albums.length; i++) {
      const alb = (await this._req("getAlbum", { id: albums[i].id }))?.album;
      if (!alb) continue;

      for (const s of alb.song || []) {
        const songDedupKey = s.id || `${alb.id}:${s.track || ""}:${s.title || ""}`;
        if (seenSongIds.has(songDedupKey)) continue;
        seenSongIds.add(songDedupKey);

        const pc = Number(s.playCount) || 0;
        const dur = Number(s.duration) || 0;
        const rat = Number(s.userRating) || 0;
        const art = s.displayArtist || s.artist || alb.artist || "Unknown Artist";
        const artId = s.artistId || alb.artistId || "";
        const gen = s.genre || alb.genre || "";
        const yr = Number(s.year || alb.year) || 0;
        const coverId = s.coverArt || alb.coverArt || albums[i].coverArt || "";

        totalBitrate += Number(s.bitRate) || 0;
        bitrateCount += s.bitRate ? 1 : 0;
        totalDuration += dur;
        numFavorites += s.starred ? 1 : 0;

        const q = computeQualityScore(s);
        totalQuality += q;
        qualityCount += 1;
        totalQualityWeightedByPlays += q * (pc || 1);

        if (s.played) {
          const playedMS = new Date(s.played).getTime();
          if (!isNaN(playedMS) && playedMS < oldestDate) {
            oldestDate = playedMS;
            oldestSong = {
              title: s.title || "Unknown",
              artist: art,
              album: alb.name || "",
              playedDate: String(s.played).slice(0, 10),
            };
          }
        }

        const artistsArr =
          Array.isArray(s.artists) && s.artists.length
            ? s.artists
            : [
                {
                  id: artId,
                  name: art,
                },
              ];

        artistsArr.forEach((ar) => {
          const id = ar.id || ar.name;
          const name = ar.name || "Unknown";
          if (id) {
            artistIdToName.set(id, name);
            if (ar.id) artistPrimaryId.set(id, ar.id);
          }
          artistIds.add(id);
          if (pc > 0) {
            artistsListened.add(id);
            artistPlays.set(id, (artistPlays.get(id) || 0) + pc);
          }
          if (coverId) {
            const prevCover = artistTopCover.get(id);
            if (!prevCover || pc > prevCover.plays) {
              artistTopCover.set(id, { coverId, plays: pc });
            }
          }
        });

        songs.push({
          id: s.id || songDedupKey,
          title: s.title || "",
          artist: art,
          artistId: artistsArr[0]?.id || artId,
          artists: artistsArr,
          duration: dur,
          plays: pc,
          rating: rat,
          genre: gen,
          year: yr,
          album: alb.name || "",
          albumId: alb.id,
          coverArt: coverId,
          qualityScore: Math.round(q),
        });

        if (pc > 0) {
          totalPlays += pc;
          totalSec += dur * pc;
        }

        if (rat > 0) {
          rated++;
          ratingSum += rat;
        }
      }

      if (i % 25 === 0) {
        progressCallback(
          30 + (i / Math.max(albums.length, 1)) * 58,
          `Scanning album ${i + 1}/${albums.length}`,
          "albums"
        );
      }

      await new Promise((resolve) => setTimeout(resolve, 35));
    }

    const avgBitrate = bitrateCount ? totalBitrate / bitrateCount : 0;
    const avgQuality = qualityCount ? totalQuality / qualityCount : 0;
    const avgQualityByPlays =
      totalPlays > 0 ? totalQualityWeightedByPlays / totalPlays : avgQuality;
    const percentLossless = qualityCount
      ? (losslessCount / qualityCount) * 100
      : 0;
    const percentHiRes = qualityCount ? (hiResCount / qualityCount) * 100 : 0;

    progressCallback(90, "Fetching artist photos & artwork", "artwork");

    /* top lists */
    const topArtists = [...artistPlays.entries()]
      .sort((a, b) => b[1] - a[1])
      .filter(
        ([k]) =>
          (artistIdToName.get(k) || k).toLowerCase() !== "various artists"
      )
      .slice(0, 10)
      .map(([k, v]) => ({
        id: artistPrimaryId.get(k) || (artistIdToName.get(k) === k ? "" : k),
        name: artistIdToName.get(k) || k,
        plays: v,
        imageUrl: null,
        imageType: "none",
        fallbackCoverArt: artistTopCover.get(k)?.coverId || "",
      }));

    const topSongs = songs
      .filter((x) => x.plays > 0)
      .sort((a, b) => b.plays - a.plays)
      .slice(0, 10)
      .map((s) => ({
        title: s.title,
        artists: s.artists,
        plays: s.plays,
        coverArt: s.coverArt || "",
        imageUrl: null,
      }));

    const topAlbums = albums
      .filter((a) => (Number(a.playCount) || 0) > 0)
      .sort((a, b) => (Number(b.playCount) || 0) - (Number(a.playCount) || 0))
      .slice(0, 10)
      .map((a) => ({
        name: a.name,
        artists: Array.isArray(a.artists) && a.artists.length
          ? a.artists
          : [{ name: a.artist || "Unknown Artist" }],
        playCount: Number(a.playCount) || 0,
        id: a.id,
        coverArt: a.coverArt || "",
        imageUrl: null,
      }));

    // Fetch artist photos and top album/song covers concurrently without blocking on failures
    await this._runBatch(
      topArtists,
      async (artist) => {
        const res = await this._fetchArtistImage(
          artist.id,
          artist.fallbackCoverArt
        );
        artist.imageUrl = res.imageUrl;
        artist.imageType = res.imageType;
        delete artist.fallbackCoverArt;
      },
      4
    );

    progressCallback(94, "Fetching album & track artwork", "artwork");

    await this._runBatch(
      topAlbums.slice(0, 8),
      async (album) => {
        if (album.coverArt) {
          album.imageUrl = await this._fetchCoverAsDataUrl(album.coverArt, 300);
        }
      },
      4
    );

    await this._runBatch(
      topSongs.slice(0, 8),
      async (song) => {
        if (song.coverArt) {
          song.imageUrl = await this._fetchCoverAsDataUrl(song.coverArt, 200);
        }
      },
      4
    );

    const topRated = songs
      .filter((s) => s.rating > 0)
      .sort((a, b) => b.rating - a.rating)
      .slice(0, 5)
      .map((s) => [s.rating, s.title, s.artist]);

    /* ----------  genre / decade / deep-dive data  ---------- */
    const genreSongCounts = {};
    const genrePlayCounts = {};
    const decadeSongCounts = {};
    const decadePlayCounts = {};
    const artistSongMap = new Map();
    const artistAlbumSet = new Map();

    songs.forEach((s) => {
      if (s.genre) {
        genreSongCounts[s.genre] = (genreSongCounts[s.genre] || 0) + 1;
        genrePlayCounts[s.genre] =
          (genrePlayCounts[s.genre] || 0) + (s.plays || 0);
      }

      const dec = s.year ? `${Math.floor(s.year / 10) * 10}s` : "Unknown";
      decadeSongCounts[dec] = (decadeSongCounts[dec] || 0) + 1;
      decadePlayCounts[dec] = (decadePlayCounts[dec] || 0) + (s.plays || 0);

      s.artists.forEach((ar) => {
        const key = ar.name || s.artist;
        if (!artistSongMap.has(key)) artistSongMap.set(key, []);
        artistSongMap.get(key).push(s);

        if (!artistAlbumSet.has(key)) artistAlbumSet.set(key, new Set());
        if (s.albumId) artistAlbumSet.get(key).add(s.albumId);
      });
    });

    const topGenresByPlays = Object.entries(genrePlayCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
    const topDecadesByPlays = Object.entries(decadePlayCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);

    const deepArtists = [];
    for (let i = 0; i < Math.min(3, topArtists.length); i++) {
      const { name, plays } = topArtists[i];
      const artistSongs = artistSongMap.get(name) || [];
      const albSet = artistAlbumSet.get(name) || new Set();
      const dur = artistSongs.reduce((a, s) => a + (s.duration || 0), 0);
      const listeningTime = artistSongs.reduce(
        (a, s) => a + (s.duration || 0) * (s.plays || 0),
        0
      );
      const ratings = artistSongs.filter((s) => s.rating).map((s) => s.rating);
      const avgRating = ratings.length
        ? ratings.reduce((a, b) => a + b, 0) / ratings.length
        : 0;
      deepArtists.push({
        name,
        totalPlays: plays,
        totalSongs: artistSongs.length,
        albumCount: albSet.size,
        totalDuration: dur,
        listeningTime,
        averageRating: avgRating,
        topSongs: [...artistSongs]
          .sort((a, b) => (b.plays || 0) - (a.plays || 0))
          .slice(0, 3)
          .map((s) => [s.title, s.plays || 0]),
      });
    }

    const diversity = artistIds.size
      ? (artistsListened.size / artistIds.size) * 100
      : 0;

    const dist = {
      "5_star": 0,
      "4_star": 0,
      "3_star": 0,
      "2_star": 0,
      "1_star": 0,
      unrated: 0,
    };
    songs.forEach((s) => {
      if (!s.rating) dist.unrated++;
      else if (s.rating >= 4.5) dist["5_star"]++;
      else if (s.rating >= 3.5) dist["4_star"]++;
      else if (s.rating >= 2.5) dist["3_star"]++;
      else if (s.rating >= 1.5) dist["2_star"]++;
      else dist["1_star"]++;
    });

    progressCallback(100, "Done", "complete");

    return {
      username: this.user,
      totalSongs: songs.length,
      totalAlbums: albums.length,
      totalArtists: artistIds.size,
      totalDuration,
      listeningTime: totalSec,
      topArtistsByPlays: topArtists,
      topSongsByPlaycount: topSongs,
      topAlbumsByPlaycount: topAlbums,
      topRatedSongs: topRated,
      albumBasedStats: {
        totalPlays,
        totalRatings: rated,
        averageRating: rated ? ratingSum / rated : 0,
        listeningTimeBreakdown: { formatted: formatListeningTime(totalSec) },
        trueArtistDiversity: {
          listened: artistsListened.size,
          total: artistIds.size,
          percentage: diversity,
        },
        topGenresBySongs: Object.entries(genreSongCounts)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 5),
        topGenresByPlays,
        topDecadesBySongs: Object.entries(decadeSongCounts)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 5),
        topDecadesByPlays,
      },
      ratingDistribution: dist,
      genreBreakdown: genreSongCounts,
      decadeBreakdown: decadeSongCounts,
      diversityScore:
        totalPlays > 0
          ? (1 -
              [...artistPlays.values()].reduce(
                (a, p) => a + (p / totalPlays) ** 2,
                0
              )) *
            100
          : 0,
      deepArtists,
      neglectedTrack: oldestSong,
      qualityScore: Math.round(avgQuality),
      qualityScoreByPlays: Math.round(avgQualityByPlays),
      percentLossless: Math.round(percentLossless * 10) / 10,
      percentHiRes: Math.round(percentHiRes * 10) / 10,
      avgBitrate: Math.round(avgBitrate),
      numFavorites,
      generatedAt: new Date().toLocaleDateString(),
    };
  }
}
