// Demo data generator
window.createDemoData = function () {
  const totalSongs = 1100;
  const totalAlbums = 85;
  const totalArtists = 240;
  const totalPlays = 2850;
  const totalRated = 485;
  const libraryDurationSeconds = totalSongs * 225; // ~2d 20h 45m library runtime
  const totalSeconds = 12 * 86400 + 6 * 3600 + 21 * 60; // 12d 6h 21m listening time
  const diversity = 72.5;
  const listenedArt = 187;

  const rand = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
  const pct = (part, whole) => (whole > 0 ? (part / whole) * 100 : 0);

  const topArtists = [
    { id: "demo-art-1", name: "Radiohead", plays: 342, imageUrl: null },
    { id: "demo-art-2", name: "Daft Punk", plays: 287, imageUrl: null },
    { id: "demo-art-3", name: "Kendrick Lamar", plays: 265, imageUrl: null },
    { id: "demo-art-4", name: "Tame Impala", plays: 243, imageUrl: null },
    { id: "demo-art-5", name: "The Beatles", plays: 221, imageUrl: null },
    { id: "demo-art-6", name: "Taylor Swift", plays: 198, imageUrl: null },
    { id: "demo-art-7", name: "Pink Floyd", plays: 187, imageUrl: null },
    { id: "demo-art-8", name: "Billie Eilish", plays: 176, imageUrl: null },
    { id: "demo-art-9", name: "Arctic Monkeys", plays: 165, imageUrl: null },
    { id: "demo-art-10", name: "David Bowie", plays: 154, imageUrl: null },
  ];

  const topSongs = [
    { title: "Bohemian Rhapsody", artists: [{ name: "Queen" }], plays: 45, imageUrl: null },
    { title: "Blinding Lights", artists: [{ name: "The Weeknd" }], plays: 42, imageUrl: null },
    { title: "Stairway to Heaven", artists: [{ name: "Led Zeppelin" }], plays: 38, imageUrl: null },
    { title: "Bad Guy", artists: [{ name: "Billie Eilish" }], plays: 36, imageUrl: null },
    { title: "Smells Like Teen Spirit", artists: [{ name: "Nirvana" }], plays: 34, imageUrl: null },
    { title: "Shape of You", artists: [{ name: "Ed Sheeran" }], plays: 32, imageUrl: null },
    { title: "Billie Jean", artists: [{ name: "Michael Jackson" }], plays: 30, imageUrl: null },
    { title: "Rolling in the Deep", artists: [{ name: "Adele" }], plays: 29, imageUrl: null },
    { title: "Hotel California", artists: [{ name: "Eagles" }], plays: 28, imageUrl: null },
    { title: "Uptown Funk", artists: [{ name: "Mark Ronson ft. Bruno Mars" }], plays: 27, imageUrl: null },
  ];

  const topAlbums = [
    { name: "Dark Side of the Moon", artists: [{ name: "Pink Floyd" }], playCount: 156, id: "demo1", imageUrl: null },
    { name: "Thriller", artists: [{ name: "Michael Jackson" }], playCount: 143, id: "demo2", imageUrl: null },
    { name: "Abbey Road", artists: [{ name: "The Beatles" }], playCount: 132, id: "demo3", imageUrl: null },
    { name: "Random Access Memories", artists: [{ name: "Daft Punk" }], playCount: 128, id: "demo4", imageUrl: null },
    { name: "To Pimp a Butterfly", artists: [{ name: "Kendrick Lamar" }], playCount: 121, id: "demo5", imageUrl: null },
    { name: "1989", artists: [{ name: "Taylor Swift" }], playCount: 118, id: "demo6", imageUrl: null },
    { name: "OK Computer", artists: [{ name: "Radiohead" }], playCount: 115, id: "demo7", imageUrl: null },
    { name: "Currents", artists: [{ name: "Tame Impala" }], playCount: 109, id: "demo8", imageUrl: null },
    { name: "The Rise and Fall of Ziggy Stardust", artists: [{ name: "David Bowie" }], playCount: 104, id: "demo9", imageUrl: null },
    { name: "AM", artists: [{ name: "Arctic Monkeys" }], playCount: 98, id: "demo10", imageUrl: null },
  ];

  const topRated = [
    [5, "Bohemian Rhapsody", "Queen"],
    [5, "Stairway to Heaven", "Led Zeppelin"],
    [5, "Hotel California", "Eagles"],
    [4.8, "Blinding Lights", "The Weeknd"],
    [4.7, "Bad Guy", "Billie Eilish"],
  ];

  const genrePlaysRel = [28, 22, 15, 12, 8, 5, 4, 3, 2, 1];
  const genres = ["Rock", "Pop", "Electronic", "Hip-Hop", "Jazz", "Classical", "Folk", "R&B", "Metal", "Indie"];
  const topGenresByPlays = genres.map((g, i) => [g, Math.round((genrePlaysRel[i] / 100) * totalPlays)]);
  const genreBreakdown = Object.fromEntries(topGenresByPlays.map(([g, p]) => [g, Math.round(p / rand(3, 6))]));

  const decadePlaysRel = [5, 10, 15, 20, 25, 20, 5];
  const decades = ["1960s", "1970s", "1980s", "1990s", "2000s", "2010s", "2020s"];
  const topDecadesByPlays = decades.map((d, i) => [d, Math.round((decadePlaysRel[i] / 100) * totalPlays)]);
  const decadeBreakdown = Object.fromEntries(topDecadesByPlays.map(([d, p]) => [d, Math.round(p / rand(4, 8))]));

  const unratedCount = totalSongs - totalRated;
  const star5 = Math.max(0, Math.round(totalRated * 0.28));
  const star4 = Math.max(0, Math.round(totalRated * 0.25));
  const star3 = Math.max(0, Math.round(totalRated * 0.22));
  const star2 = Math.max(0, Math.round(totalRated * 0.15));
  const star1 = Math.max(0, totalRated - (star5 + star4 + star3 + star2));
  const ratingDistribution = {
    "5_star": star5,
    "4_star": star4,
    "3_star": star3,
    "2_star": star2,
    "1_star": star1,
    unrated: unratedCount,
  };

  const deepArtists = topArtists.slice(0, 3).map(({ name, plays }) => ({
    name,
    totalPlays: plays,
    totalSongs: rand(20, 40),
    albumCount: rand(4, 10),
    totalDuration: rand(6000, 9000),
    listeningTime: plays * rand(210, 250),
    averageRating: (3.5 + Math.random()).toFixed(1),
    topSongs: topSongs
      .filter(
        (s) =>
          s.artists.some((a) => a.name === name) ||
          name.includes(s.artists[0]?.name.split(" ")[0])
      )
      .slice(0, 3)
      .map((s) => [s.title, s.plays]),
  }));

  const trueArtistDiversity = {
    listened: listenedArt,
    total: totalArtists,
    percentage: pct(listenedArt, totalArtists),
  };

  const losslessCount = Math.round(totalSongs * 0.42);
  const hiResCount = Math.round(losslessCount * 0.12);
  const avgBitrate = 812;
  const qualityScore = 74;
  const qualityScoreByPlays = 78;
  const percentLossless = pct(losslessCount, totalSongs);
  const percentHiRes = pct(hiResCount, totalSongs);
  const numFavorites = Math.round(totalSongs * 0.08);
  const neglectedTrack = {
    title: "Yellow Submarine",
    artist: "The Beatles",
    album: "Revolver",
    playedDate: "2023-08-14",
  };

  return {
    username: "Demo User",
    totalSongs,
    totalAlbums,
    totalArtists,
    totalDuration: libraryDurationSeconds,
    listeningTime: totalSeconds,
    topArtistsByPlays: topArtists,
    topSongsByPlaycount: topSongs,
    topAlbumsByPlaycount: topAlbums,
    topRatedSongs: topRated,
    albumBasedStats: {
      totalPlays,
      totalRatings: totalRated,
      averageRating: parseFloat(
        (
          Object.entries(ratingDistribution).reduce((s, [k, v]) => {
            const stars = { "5_star": 5, "4_star": 4, "3_star": 3, "2_star": 2, "1_star": 1 }[k];
            return s + (stars || 0) * v;
          }, 0) / totalRated
        ).toFixed(2)
      ),
      listeningTimeBreakdown: { formatted: formatListeningTime(totalSeconds) },
      trueArtistDiversity,
      topGenresBySongs: Object.entries(genreBreakdown).sort((a, b) => b[1] - a[1]).slice(0, 5),
      topGenresByPlays,
      topDecadesBySongs: Object.entries(decadeBreakdown).sort((a, b) => b[1] - a[1]).slice(0, 5),
      topDecadesByPlays,
    },
    ratingDistribution,
    genreBreakdown,
    decadeBreakdown,
    diversityScore: diversity,
    deepArtists,
    neglectedTrack,
    qualityScore,
    qualityScoreByPlays,
    percentLossless: Math.round(percentLossless * 10) / 10,
    percentHiRes: Math.round(percentHiRes * 10) / 10,
    avgBitrate,
    numFavorites,
    generatedAt: new Date().toLocaleDateString(),
  };
};
