"use strict";
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const audio = $("#audio");
const GENRES = ["Electronic", "Indie Folk", "Beats", "Ambient", "Indie Rock", "Pop", "Hip-Hop", "Jazz", "Classical", "Rock", "Other"];

const state = {
  tracks: [], artists: [], albums: [], playlists: [], recent: [], stats: null,
  view: "home", params: {}, genre: "All", libTab: "liked",
  currentId: null, queue: [], qIndex: -1, shuffle: false, repeat: 0,
  recorded: false, scrubbing: false, uploadFile: null,
};
const ICON = {
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4l13 8-13 8z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4h3.5v16H7zM13.5 4H17v16h-3.5z"/></svg>',
  heart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.5-9-9c-1.2-2.8.6-6 3.8-6C9 5 10.6 6.2 12 8c1.4-1.8 3-3 5.2-3 3.2 0 5 3.2 3.8 6-2 4.5-9 9-9 9z"/></svg>',
  repost: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h13l-3-3M20 16H7l3 3"/></svg>',
  plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  download: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11m0 0 4-4m-4 4-4-4M4 20h16"/></svg>',
  radio: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="2"/><path d="M8.5 15.5a5 5 0 0 1 0-7M15.5 8.5a5 5 0 0 1 0 7M6 18a9 9 0 0 1 0-12M18 6a9 9 0 0 1 0 12"/></svg>',
  x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  music: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18V6l10-2v11"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="15" r="2.5"/></svg>',
};

function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function fmtTime(sec) {
  sec = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(sec / 60), s = sec % 60;
  return m + ":" + String(s).padStart(2, "0");
}
function fmtCount(n) {
  n = Number(n || 0);
  if (n >= 1000000) return (n / 1000000).toFixed(1).replace(/\.0$/, "") + "M";
  if (n >= 1000) return (n / 1000).toFixed(1).replace(/\.0$/, "") + "k";
  return String(n);
}
function initials(name) {
  const parts = String(name || "?").trim().split(/\s+/).filter(Boolean);
  return (parts[0] ? parts[0][0] : "?") + (parts[1] ? parts[1][0] : "");
}
function coverBg(hue) {
  const h = Number(hue == null ? 262 : hue) % 360;
  return "background:linear-gradient(140deg,hsl(" + h + " 72% 46%),hsl(" + ((h + 55) % 360) + " 78% 30%))";
}
async function api(path, opts) {
  const res = await fetch(path, Object.assign({ headers: { "Content-Type": "application/json" } }, opts || {}));
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Something went wrong (" + res.status + ")");
  return data;
}
function toast(msg, isError) {
  const el = document.createElement("div");
  el.className = "toast" + (isError ? " is-error" : "");
  el.textContent = msg;
  $("#toasts").appendChild(el);
  setTimeout(() => el.remove(), 3600);
}
const trackById = (id) => state.tracks.find((t) => t.id === Number(id));
const artistById = (id) => state.artists.find((a) => a.id === Number(id));
const albumById = (id) => state.albums.find((a) => a.id === Number(id));
const playlistById = (id) => state.playlists.find((p) => p.id === Number(id));
const isPlaying = (id) => state.currentId === Number(id) && !audio.paused;
function eqHtml(id) {
  return state.currentId === Number(id) ? '<span class="eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span>' : "";
}

/* -------------------------------------------------------------- player */
function playContext(ids, startId) {
  const clean = (ids || []).map(Number).filter((id) => trackById(id));
  if (!clean.length) { toast("Nothing to play here yet."); return; }
  state.queue = clean.slice();
  let idx = clean.indexOf(Number(startId));
  if (idx < 0) idx = 0;
  loadTrack(clean[idx], true);
}
function loadTrack(id, autoplay) {
  const t = trackById(id);
  if (!t) return;
  state.currentId = t.id;
  state.qIndex = state.queue.indexOf(t.id);
  state.recorded = false;
  audio.src = t.audio_path;
  audio.load();
  updatePlayerUI();
  renderQueue();
  if (autoplay) {
    audio.play().then(recordPlay).catch(() => toast("Could not play that track — the file may be unreachable."));
  }
  if (!$("#lyrics-panel").hidden) updateLyrics();
}
function recordPlay() {
  if (state.recorded || !state.currentId) return;
  state.recorded = true;
  const id = state.currentId;
  api("/api/tracks/" + id + "/play", { method: "POST", body: "{}" })
    .then((d) => { const t = trackById(id); if (t && d) { t.plays = d.plays; t.likes = d.likes; } })
    .catch(() => {});
}
function nextTrack(manual) {
  if (!state.queue.length) return;
  if (state.repeat === 2 && !manual) { audio.currentTime = 0; audio.play(); return; }
  let idx;
  if (state.shuffle && state.queue.length > 1) {
    do { idx = Math.floor(Math.random() * state.queue.length); } while (idx === state.qIndex);
  } else {
    idx = state.qIndex + 1;
    if (idx >= state.queue.length) {
      if (state.repeat === 1 || manual) idx = 0;
      else { audio.pause(); setPlayIcon(false); return; }
    }
  }
  loadTrack(state.queue[idx], true);
}
function prevTrack() {
  if (audio.currentTime > 3) { audio.currentTime = 0; return; }
  if (!state.queue.length) return;
  let idx = state.qIndex - 1;
  if (idx < 0) idx = state.queue.length - 1;
  loadTrack(state.queue[idx], true);
}
function togglePlay() {
  if (!state.currentId) {
    playContext(state.tracks.slice().sort((a, b) => b.plays - a.plays).map((t) => t.id), null);
    return;
  }
  if (audio.paused) audio.play().then(recordPlay).catch(() => {});
  else audio.pause();
}
function setPlayIcon(playing) {
  $("#play-icon").innerHTML = playing ? '<path d="M7 4h3.5v16H7zM13.5 4H17v16h-3.5z"/>' : '<path d="M7 4l13 8-13 8z"/>';
  $("#play-btn").setAttribute("aria-label", playing ? "Pause" : "Play");
  refreshPlayingClasses();
}
function refreshPlayingClasses() {
  $$(".track-row").forEach((r) => r.classList.toggle("is-playing-row", Number(r.dataset.trackId) === state.currentId && !audio.paused));
  $$(".track-card").forEach((r) => r.classList.toggle("is-playing", Number(r.dataset.trackId) === state.currentId));
}
function updatePlayerUI() {
  const t = trackById(state.currentId);
  if (!t) return;
  $("#player-cover").style.cssText = coverBg(t.hue);
  $("#player-cover").innerHTML = "<span>" + esc(initials(t.title)) + "</span>";
  $("#player-title-btn").textContent = t.title;
  $("#player-artist").textContent = t.artist_name;
  const likeBtn = $("#player-like");
  likeBtn.classList.toggle("is-on", !!t.liked);
  likeBtn.setAttribute("aria-pressed", String(!!t.liked));
  $("#time-dur").textContent = fmtTime(t.duration_sec || audio.duration || 0);
  $("#time-cur").textContent = "0:00";
  $("#seek").value = 0;
  paintRange($("#seek"));
  refreshPlayingClasses();
}
function paintRange(input) {
  const pct = input.max ? (input.value / input.max) * 100 : 0;
  input.style.background = "linear-gradient(to right,#8F7BFF " + pct + "%,#2A2A3E " + pct + "%)";
}
function updateLyrics() {
  const t = trackById(state.currentId);
  const body = $("#lyrics-body");
  if (!t) { body.textContent = "Play a track that has lyrics and they will appear here."; return; }
  $("#lyrics-title").textContent = t.title + " — lyrics";
  body.textContent = t.lyrics && t.lyrics.trim() ? t.lyrics : "No lyrics for this one yet. Uploads keep exactly the audio you publish.";
}

/* -------------------------------------------------------------- render helpers */
function trackCard(t, listIds) {
  const list = (listIds || state.tracks.map((x) => x.id)).join(",");
  return '<article class="track-card' + (state.currentId === t.id ? " is-playing" : "") + '" data-track-id="' + t.id + '">' +
    '<button class="cover" style="' + coverBg(t.hue) + '" data-action="play" data-id="' + t.id + '" data-list="' + list + '" aria-label="Play ' + esc(t.title) + '">' +
    '<span class="initials">' + esc(initials(t.title)) + "</span>" +
    '<span class="card-play">' + ICON.play + "</span></button>" +
    '<button class="card-title" data-action="open-track" data-id="' + t.id + '">' + esc(t.title) + eqHtml(t.id) + "</button>" +
    '<div><button class="card-artist artist-link" data-action="open-artist" data-id="' + t.artist_id + '">' + esc(t.artist_name) + "</button></div>" +
    '<div class="small muted">' + fmtCount(t.plays) + " plays · " + esc(t.genre) + "</div></article>";
}
function trackRow(t, rank, listIds, opts) {
  opts = opts || {};
  const list = (listIds || state.tracks.map((x) => x.id)).join(",");
  const playing = state.currentId === t.id && !audio.paused;
  return '<div class="track-row' + (playing ? " is-playing-row" : "") + '" data-track-id="' + t.id + '">' +
    '<span class="rank">' + (playing ? '<span class="eq" aria-label="Playing"><i></i><i></i><i></i><i></i></span>' : esc(rank != null ? rank : "")) + "</span>" +
    '<span style="min-width:0"><button class="t-title" data-action="play" data-id="' + t.id + '" data-list="' + list + '" style="max-width:100%">' + esc(t.title) + '</button>' +
    '<div class="t-artist"><button class="artist-link" data-action="open-artist" data-id="' + t.artist_id + '">' + esc(t.artist_name) + "</button></div></span>" +
    '<span class="num hide-m">' + fmtCount(t.plays) + " plays</span>" +
    '<span class="num hide-m">' + fmtTime(t.duration_sec) + "</span>" +
    '<span class="row-actions">' +
    '<button class="icon-btn like-btn' + (t.liked ? " is-on" : "") + '" data-action="like" data-id="' + t.id + '" data-track-id="' + t.id + '" aria-label="Like ' + esc(t.title) + '" aria-pressed="' + !!t.liked + '">' + ICON.heart + "</button>" +
    (opts.removable ? '<button class="icon-btn" data-action="remove-from-playlist" data-pid="' + opts.pid + '" data-id="' + t.id + '" aria-label="Remove from playlist">' + ICON.x + "</button>" : "") +
    "</span></div>";
}
function albumCard(al) {
  const artist = artistById(al.artist_id);
  return '<button class="track-card" data-action="open-album" data-id="' + al.id + '">' +
    '<span class="cover" style="' + coverBg(al.hue) + '"><span class="initials">' + esc(initials(al.title)) + "</span></span>" +
    '<span class="card-title">' + esc(al.title) + "</span>" +
    '<span class="card-artist">' + esc(al.artist_name || (artist && artist.name) || "") + " · " + al.track_count + " tracks</span></button>";
}
function playlistCard(p) {
  return '<button class="track-card" data-action="open-playlist" data-id="' + p.id + '">' +
    '<span class="cover" style="' + coverBg(p.hue) + '"><span class="initials">' + esc(initials(p.name)) + "</span></span>" +
    '<span class="card-title">' + esc(p.name) + "</span>" +
    '<span class="card-artist">' + p.track_count + " tracks" + (p.description ? " · " + esc(p.description) : "") + "</span></button>";
}
function emptyState(title, text, actionHtml) {
  return '<div class="empty-state"><strong>' + title + "</strong>" + text + (actionHtml || "") + "</div>";
}
function skeletons(n) {
  let s = '<div class="card-grid" aria-label="Loading">';
  for (let i = 0; i < (n || 4); i++) s += '<div class="skel"></div>';
  return s + "</div>";
}

/* -------------------------------------------------------------- views */
function homeView() {
  const st = state.stats || {};
  const genres = ["All"].concat(Array.from(new Set(state.tracks.map((t) => t.genre))));
  const byPlays = state.tracks.slice().sort((a, b) => b.plays - a.plays);
  const fresh = state.tracks.slice().sort((a, b) => b.id - a.id);
  const uploads = state.tracks.filter((t) => !t.is_demo);
  const quick = byPlays.slice(0, 6);
  const genreTracks = state.genre === "All" ? [] : state.tracks.filter((t) => t.genre === state.genre);
  let h = '<section class="hero">' +
    '<span class="eyebrow">Open · Ad-free · Yours</span>' +
    "<h1>Hear everything. Upload anything.<br>No ads, ever.</h1>" +
    '<p class="sub">dotter puts streaming, discovery and publishing in one place — press play, save what you love, publish your own sound. It is open source, so you can read every line and run your own.</p>' +
    '<div class="hero-actions">' +
    '<button class="btn btn-primary" data-action="play-any">' + ICON.play + " Play something</button>" +
    '<button class="btn" data-nav="upload">Upload a track</button></div>' +
    '<div class="hero-stats">' +
    '<span class="stat-chip"><strong>' + fmtCount(st.tracks || state.tracks.length) + "</strong>tracks</span>" +
    '<span class="stat-chip"><strong>' + fmtCount(st.artists || state.artists.length) + "</strong>artists</span>" +
    '<span class="stat-chip"><strong>' + fmtCount(st.plays || 0) + "</strong>plays</span>" +
    '<span class="stat-chip"><strong>0</strong>ads served, ever</span></div></section>';

  h += '<div class="tabs" role="group" aria-label="Browse by genre">' +
    genres.map((g) => '<button class="chip' + (state.genre === g ? " is-active" : "") + '" data-action="genre" data-genre="' + esc(g) + '">' + esc(g) + "</button>").join("") + "</div>";

  if (state.genre !== "All") {
    h += "<h2>" + esc(state.genre) + '</h2><div class="track-list">' +
      (genreTracks.length ? genreTracks.map((t, i) => trackRow(t, i + 1, genreTracks.map((x) => x.id))).join("") : "") + "</div>" +
      (genreTracks.length ? "" : emptyState("No " + esc(state.genre) + " tracks yet", "Upload the first one and it shows up here instantly.", ' <div style="margin-top:12px"><button class="btn btn-primary btn-sm" data-nav="upload">Upload a track</button></div>'));
  }

  h += '<div class="row-head"><div><h2>Quick picks</h2><p class="section-hint">Jump straight back in.</p></div></div>' +
    '<div class="quick-grid">' + quick.map((t) =>
      '<button class="quick-pick" data-action="play" data-id="' + t.id + '" data-list="' + byPlays.map((x) => x.id).join(",") + '">' +
      '<span class="cover" style="' + coverBg(t.hue) + '"><span class="initials">' + esc(initials(t.title)) + "</span></span>" +
      '<span class="quick-meta"><span class="quick-title">' + esc(t.title) + '</span><div class="quick-artist">' + esc(t.artist_name) + " · " + fmtCount(t.plays) + " plays</div></span>" +
      "</button>").join("") + "</div>";

  h += '<div class="row-head"><div><h2>Trending now</h2><p class="section-hint">Ranked by plays on this instance.</p></div>' +
    '<button class="btn btn-ghost btn-sm" data-nav="charts">Full charts →</button></div>' +
    '<div class="card-grid">' + byPlays.slice(0, 8).map((t) => trackCard(t, byPlays.map((x) => x.id))).join("") + "</div>";

  if (state.albums.length) {
    h += "<h2>New releases</h2><p class=\"section-hint\">Albums, in order.</p>" +
      '<div class="card-grid">' + state.albums.slice(0, 4).map(albumCard).join("") + "</div>";
  }

  h += "<h2>Fresh on dotter</h2><p class=\"section-hint\">The newest tracks published here.</p>" +
    '<div class="track-list">' + fresh.slice(0, 6).map((t, i) => trackRow(t, i + 1, fresh.map((x) => x.id))).join("") + "</div>";

  if (uploads.length) {
    h += "<h2>Uploaded by the community</h2>" +
      '<div class="card-grid">' + uploads.slice(0, 4).map((t) => trackCard(t, uploads.map((x) => x.id))).join("") + "</div>";
  } else {
    h += '<div class="empty-state"><strong>This instance has no uploads yet</strong>Be the first: publish a track and it appears here, on artist pages and in search, instantly.' +
      '<div style="margin-top:12px"><button class="btn btn-primary btn-sm" data-nav="upload">Upload the first track</button></div></div>';
  }

  h += "<h2>Made for listening</h2><p class=\"section-hint\">Playlists you can play, shuffle and extend.</p>" +
    '<div class="card-grid">' + state.playlists.map(playlistCard).join("") + "</div>";
  return h;
}

function chartsView() {
  const ranked = state.tracks.slice().sort((a, b) => b.plays - a.plays);
  const ids = ranked.map((t) => t.id);
  return "<h2>Charts</h2><p class=\"section-hint\">Ranked by total plays on this instance. Liked most: " +
    esc((state.tracks.slice().sort((a, b) => b.likes - a.likes)[0] || {}).title || "—") + ".</p>" +
    '<div class="track-list">' + ranked.map((t, i) => trackRow(t, i + 1, ids)).join("") + "</div>";
}

function searchView(q) {
  const needle = String(q || "").toLowerCase();
  const hit = (s) => String(s || "").toLowerCase().includes(needle);
  const tracks = state.tracks.filter((t) => hit(t.title) || hit(t.artist_name) || hit(t.tags) || hit(t.genre));
  const artists = state.artists.filter((a) => hit(a.name));
  const pls = state.playlists.filter((p) => hit(p.name) || hit(p.description));
  let h = "<h2>Results for “" + esc(q) + "”</h2>";
  if (!tracks.length && !artists.length && !pls.length) {
    h += emptyState("Nothing matched that", "Try a shorter word, a genre like “ambient”, or upload it yourself.", ' <div style="margin-top:12px"><button class="btn btn-primary btn-sm" data-nav="upload">Upload a track</button></div>');
    return h;
  }
  if (tracks.length) h += "<h2>Tracks</h2><div class=\"track-list\">" + tracks.map((t, i) => trackRow(t, i + 1, tracks.map((x) => x.id))).join("") + "</div>";
  if (artists.length) {
    h += "<h2>Artists</h2><div class=\"card-grid\">" + artists.map((a) =>
      '<button class="track-card" data-action="open-artist" data-id="' + a.id + '"><span class="cover" style="' + coverBg(262) + '"><span class="initials">' + esc(initials(a.name)) + '</span></span><span class="card-title">' + esc(a.name) + '</span><span class="card-artist">' + fmtCount(a.followers) + " followers · " + a.track_count + " tracks</span></button>").join("") + "</div>";
  }
  if (pls.length) h += "<h2>Playlists</h2><div class=\"card-grid\">" + pls.map(playlistCard).join("") + "</div>";
  return h;
}

function libraryView() {
  const tab = state.libTab;
  const tabBtn = (id, label) => '<button class="chip' + (tab === id ? " is-active" : "") + '" data-action="lib-tab" data-tab="' + id + '">' + label + "</button>";
  let h = "<h2>Your library</h2><p class=\"section-hint\">Saved on this instance under your local profile. No account needed to listen.</p>" +
    '<div class="tabs">' + tabBtn("liked", "Liked songs") + tabBtn("playlists", "Playlists") + tabBtn("recent", "Recently played") + "</div>";
  if (tab === "liked") {
    const liked = state.tracks.filter((t) => t.liked);
    h += liked.length ? '<div class="track-list">' + liked.map((t, i) => trackRow(t, i + 1, liked.map((x) => x.id))).join("") + "</div>"
      : emptyState("Nothing liked yet", "Tap the heart on any track and it will wait for you here.");
  } else if (tab === "playlists") {
    h += '<div style="margin-top:14px"><button class="btn btn-primary btn-sm" data-action="create-playlist">+ New playlist</button></div>' +
      (state.playlists.length ? '<div class="card-grid">' + state.playlists.map(playlistCard).join("") + "</div>"
        : emptyState("No playlists yet", "Create one, then add tracks from any track page."));
  } else {
    const recent = state.recent.map(trackById).filter(Boolean);
    h += recent.length ? '<div class="track-list">' + recent.map((t, i) => trackRow(t, i + 1, recent.map((x) => x.id))).join("") + "</div>"
      : emptyState("Nothing played yet", "Press play on anything and it will show up here as your recent listening.");
  }
  return h;
}

async function trackView(id) {
  let t = trackById(id);
  try { const d = await api("/api/tracks/" + id); if (d && d.id) { if (!t) state.tracks.unshift(d); t = Object.assign(t || {}, d); } } catch (e) { /* use cache */ }
  if (!t) return emptyState("That track is not here", "It may have been removed from this instance.");
  const artist = artistById(t.artist_id) || {};
  const album = t.album_id ? albumById(t.album_id) : null;
  const similar = state.tracks.filter((x) => x.genre === t.genre && x.id !== t.id).slice(0, 5);
  const comments = t.comments || [];
  let h = '<div class="detail-head"><div class="cover cover-lg" style="' + coverBg(t.hue) + '"><span class="initials" style="font-size:88px">' + esc(initials(t.title)) + "</span></div>" +
    '<div style="flex:1;min-width:260px"><span class="eyebrow">' + (t.is_demo ? "Demo track" : "Community upload") + "</span>" +
    "<h1>" + esc(t.title) + eqHtml(t.id) + "</h1>" +
    '<div><button class="artist-link" style="font-size:18px;font-weight:700" data-action="open-artist" data-id="' + t.artist_id + '">' + esc(t.artist_name) + "</button>" +
    (album ? ' · <button class="artist-link" data-action="open-album" data-id="' + album.id + '">' + esc(album.title) + "</button>" : "") + "</div>" +
    '<div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap"><span class="badge">' + esc(t.genre) + '</span><span class="badge badge-lossless">Lossless original file</span>' +
    (t.tags_list || []).map((tg) => '<span class="badge badge-demo">' + esc(tg) + "</span>").join("") + "</div>" +
    '<div class="meta-line"><span><strong>' + fmtCount(t.plays) + "</strong> plays</span><span><strong>" + fmtCount(t.likes) + "</strong> likes</span><span><strong>" + fmtCount(t.reposts) + "</strong> reposts</span><span><strong>" + comments.length + "</strong> comments</span><span>" + fmtTime(t.duration_sec) + "</span></div>" +
    '<div class="detail-actions">' +
    '<button class="btn btn-primary" data-action="play" data-id="' + t.id + '" data-list="' + state.tracks.filter((x) => x.genre === t.genre).map((x) => x.id).join(",") + '">' + ICON.play + " Play</button>" +
    '<button class="btn' + (t.liked ? " btn-primary" : "") + '" data-action="like" data-id="' + t.id + '" aria-pressed="' + !!t.liked + '">' + ICON.heart + " " + (t.liked ? "Liked" : "Like") + "</button>" +
    '<button class="btn' + (t.reposted ? " btn-primary" : "") + '" data-action="repost" data-id="' + t.id + '" aria-pressed="' + !!t.reposted + '">' + ICON.repost + " Repost</button>" +
    '<button class="btn" data-action="radio" data-id="' + t.id + '">' + ICON.radio + " Radio</button>" +
    '<button class="btn" data-action="add-playlist" data-id="' + t.id + '">' + ICON.plus + " Playlist</button>" +
    '<a class="btn" href="' + esc(t.audio_path) + '" download style="text-decoration:none">' + ICON.download + " Download</a></div></div></div>";
  if (t.description) h += '<p class="desc">' + esc(t.description) + "</p>";
  if (t.lyrics && t.lyrics.trim()) h += "<h2>Lyrics</h2><div class=\"lyrics-block\">" + esc(t.lyrics) + "</div>";
  h += "<h2>Comments</h2>" +
    '<form class="composer" id="comment-form"><span class="avatar" aria-hidden="true">Y</span>' +
    '<textarea name="body" maxlength="500" placeholder="Say something about this track…" aria-label="Add a comment"></textarea>' +
    '<button class="btn btn-primary btn-sm">Post</button></form>' +
    '<div style="margin-top:8px">' + (comments.length ? comments.map((c) =>
      '<div class="comment"><span class="avatar" aria-hidden="true">' + esc(initials(c.author)) + '</span><div class="comment-body"><div class="comment-head"><strong>' + esc(c.author) + "</strong> · " + esc(String(c.created_at || "").replace("T", " ").slice(0, 16)) +
      (c.at_sec ? '<button class="at-chip" data-action="seek-to" data-sec="' + c.at_sec + '">at ' + fmtTime(c.at_sec) + "</button>" : "") +
      '</div><div>' + esc(c.body) + "</div></div></div>").join("")
      : '<p class="muted" style="padding:14px 4px">No comments yet — yours could be the first.</p>') + "</div>";
  if (similar.length) h += "<h2>More like this</h2><div class=\"track-list\">" + similar.map((x, i) => trackRow(x, i + 1, similar.map((y) => y.id))).join("") + "</div>";
  $("#view").dataset.trackForm = t.id;
  return h;
}

function artistView(a) {
  if (!a) return emptyState("That artist is not here", "They may not have published on this instance yet.");
  const mine = state.tracks.filter((t) => t.artist_id === a.id);
  const top = mine.slice().sort((x, y) => y.plays - x.plays);
  const albums = state.albums.filter((al) => al.artist_id === a.id);
  let h = '<div class="detail-head"><div class="cover cover-lg" style="' + coverBg(262) + '"><span class="initials" style="font-size:88px">' + esc(initials(a.name)) + "</span></div>" +
    '<div style="flex:1;min-width:260px"><span class="eyebrow">Artist</span><h1>' + esc(a.name) + "</h1>" +
    '<div class="meta-line"><span><strong>' + fmtCount(a.followers) + "</strong> followers</span><span><strong>" + mine.length + "</strong> tracks</span></div>" +
    '<div class="detail-actions"><button class="btn ' + (a.following ? "btn-primary" : "") + '" data-action="follow" data-id="' + a.id + '" aria-pressed="' + !!a.following + '">' + (a.following ? "Following" : "Follow") + "</button>" +
    (top[0] ? '<button class="btn btn-primary" data-action="play" data-id="' + top[0].id + '" data-list="' + mine.map((x) => x.id).join(",") + '">' + ICON.play + " Play top tracks</button>" : "") + "</div>" +
    (a.bio ? '<p class="desc">' + esc(a.bio) + "</p>" : '<p class="desc">No bio yet. Their tracks, plays and releases live right here.</p>') + "</div></div>";
  if (albums.length) h += "<h2>Releases</h2><div class=\"card-grid\">" + albums.map(albumCard).join("") + "</div>";
  h += "<h2>Tracks</h2>" + (mine.length ? '<div class="track-list">' + top.map((t, i) => trackRow(t, i + 1, mine.map((x) => x.id))).join("") + "</div>"
    : emptyState("No tracks yet", a.name + " has not published on this instance."));
  return h;
}

function albumView(al) {
  if (!al) return emptyState("That album is not here", "");
  const artist = artistById(al.artist_id);
  const tracks = state.tracks.filter((t) => t.album_id === al.id).sort((a, b) => a.id - b.id);
  const ids = tracks.map((t) => t.id);
  return '<div class="detail-head"><div class="cover cover-lg" style="' + coverBg(al.hue) + '"><span class="initials" style="font-size:72px">' + esc(initials(al.title)) + "</span></div>" +
    '<div style="flex:1;min-width:260px"><span class="eyebrow">Album</span><h1>' + esc(al.title) + "</h1>" +
    '<div><button class="artist-link" style="font-weight:700" data-action="open-artist" data-id="' + al.artist_id + '">' + esc(al.artist_name || (artist && artist.name) || "") + "</button></div>" +
    '<div class="meta-line"><span><strong>' + tracks.length + "</strong> tracks</span></div>" +
    '<div class="detail-actions">' + (ids.length ? '<button class="btn btn-primary" data-action="play" data-id="' + ids[0] + '" data-list="' + ids.join(",") + '">' + ICON.play + " Play album</button>" : "") + "</div></div></div>" +
    '<div class="track-list">' + tracks.map((t, i) => trackRow(t, i + 1, ids)).join("") + "</div>";
}

function playlistView(p) {
  if (!p) return emptyState("That playlist is not here", "");
  const tracks = p.track_ids.map(trackById).filter(Boolean);
  const ids = tracks.map((t) => t.id);
  let h = '<div class="detail-head"><div class="cover cover-lg" style="' + coverBg(p.hue) + '"><span class="initials" style="font-size:72px">' + esc(initials(p.name)) + "</span></div>" +
    '<div style="flex:1;min-width:260px"><span class="eyebrow">Playlist</span><h1>' + esc(p.name) + "</h1>" +
    (p.description ? '<p class="desc">' + esc(p.description) + "</p>" : "") +
    '<div class="meta-line"><span><strong>' + tracks.length + "</strong> tracks</span></div>" +
    '<div class="detail-actions">' +
    (ids.length ? '<button class="btn btn-primary" data-action="play" data-id="' + ids[0] + '" data-list="' + ids.join(",") + '">' + ICON.play + " Play</button>" +
      '<button class="btn" data-action="shuffle-play" data-list="' + ids.join(",") + '">Shuffle</button>' : "") + "</div></div></div>";
  h += tracks.length ? '<div class="track-list">' + tracks.map((t, i) => trackRow(t, i + 1, ids, { removable: true, pid: p.id })).join("") + "</div>"
    : emptyState("This playlist is empty", "Open any track and choose “Playlist” to add it here.");
  return h;
}

function uploadView() {
  return "<h2>Upload a track</h2><p class=\"sub\">Publish your own sound on this instance. No label, no gatekeeper, no ads around it — and the file is stored exactly as you uploaded it.</p>" +
    '<form id="upload-form" novalidate style="max-width:720px">' +
    '<div class="field"><label for="up-file">Audio file</label>' +
    '<div class="dropzone" id="dropzone" tabindex="0" role="button" aria-label="Choose an audio file"><strong>Drop your audio here, or click to choose</strong>MP3, WAV, OGG, M4A, FLAC or OPUS · up to 25 MB</div>' +
    '<input type="file" id="up-file" accept="audio/*,.mp3,.wav,.ogg,.m4a,.flac,.opus" hidden>' +
    '<div class="upload-preview" id="up-preview" hidden></div>' +
    '<div class="error-text" id="up-file-error"></div></div>' +
    '<div class="two-col"><div class="field"><label for="up-title">Title *</label><input type="text" id="up-title" maxlength="160" placeholder="Name your track"><div class="error-text">Give your track a title.</div></div>' +
    '<div class="field"><label for="up-artist">Artist name *</label><input type="text" id="up-artist" maxlength="80" placeholder="Who made this?"><div class="error-text">Add an artist name.</div></div></div>' +
    '<div class="two-col"><div class="field"><label for="up-genre">Genre</label><input type="text" id="up-genre" list="genre-list" value="Electronic"><datalist id="genre-list">' + GENRES.map((g) => '<option value="' + esc(g) + '">').join("") + '</datalist></div>' +
    '<div class="field"><label for="up-vis">Visibility</label><select id="up-vis"><option value="public">Public — listed on this instance</option><option value="private">Private — saved, not listed</option></select></div></div>' +
    '<div class="field"><label for="up-desc">Description</label><textarea id="up-desc" rows="3" maxlength="600" placeholder="What is this track? Where did it come from?"></textarea></div>' +
    '<div class="field"><label for="up-tags">Tags</label><input type="text" id="up-tags" maxlength="200" placeholder="night drive, bedroom pop, first take"><div class="hint">Comma-separated. Tags power search.</div></div>' +
    '<div class="field"><label for="up-hue">Cover colour</label><div class="hue-row"><span class="hue-prev" id="up-hue-prev" style="' + coverBg(262) + '">♪</span><input type="range" id="up-hue" min="0" max="360" value="262" style="flex:1" aria-label="Cover colour"></div></div>' +
    '<div style="display:flex;gap:10px;margin-top:24px;flex-wrap:wrap"><button class="btn btn-primary" id="up-submit" type="submit">Publish track</button>' +
    '<button class="btn" type="button" data-nav="home">Cancel</button></div>' +
    '<p class="small muted" style="margin-top:14px" id="up-error" role="alert"></p></form>';
}

function aboutView() {
  return "<h2>How dotter works</h2><p class=\"sub\">One open app for listening <em>and</em> publishing. Everything runs on the machine you point it at — there is no dotter-the-company in the middle.</p>" +
    '<div class="about-grid">' +
    '<div class="about-card"><h3>No ads, by architecture</h3><p>There is no ad code to switch on: no audio ads, no sponsored rows, no trackers phoning home. The page loads zero third-party resources.</p></div>' +
    '<div class="about-card"><h3>100% open source</h3><p>MIT-licensed, dependency-free Python + vanilla web. Read it, fork it, run your own instance for your friends, band or classroom.</p></div>' +
    '<div class="about-card"><h3>For artists first</h3><p>Upload and you are published: track page, stats, comments, playlists and search, instantly. Your file is served as-is (lossless originals stay lossless).</p></div>' +
    '<div class="about-card"><h3>Run it yourself</h3><p style="margin-bottom:10px">Two commands, no install step:</p><p><code>git clone &lt;this repo&gt;</code><br><code>python3 server.py</code></p><p style="margin-top:10px">Then open <code>http://localhost:8000</code>. Data lives in <code>data/dotter.db</code>, uploads in <code>uploads/</code>.</p></div>' +
    '<div class="about-card"><h3>What is demo content?</h3><p>The eight built-in tracks are synthesised in code by <code>scripts/generate_demo_audio.py</code> — original audio this repo has every right to ship. Everything else here is whatever listeners publish on this instance.</p></div>' +
    '<div class="about-card"><h3>Honest roadmap</h3><p>Accounts, mobile apps, offline sync and artist payouts are <em>not</em> in this MVP — they are listed as future work in the project docs rather than faked in the UI.</p></div>' +
    "</div>" +
    '<div style="margin-top:24px;display:flex;gap:10px;flex-wrap:wrap"><button class="btn btn-primary" data-action="play-any">' + ICON.play + ' Play something</button><button class="btn" data-nav="upload">Upload a track</button></div>';
}

/* -------------------------------------------------------------- routing */
async function render(scrollTop) {
  const v = $("#view");
  $$(".nav-item").forEach((b) => b.classList.toggle("is-active", b.dataset.nav === state.view));
  v.innerHTML = skeletons(4);
  let html = "";
  try {
    if (state.view === "home") html = homeView();
    else if (state.view === "charts") html = chartsView();
    else if (state.view === "search") html = searchView(state.params.q || "");
    else if (state.view === "library") html = libraryView();
    else if (state.view === "upload") html = uploadView();
    else if (state.view === "about") html = aboutView();
    else if (state.view === "track") html = await trackView(state.params.id);
    else if (state.view === "artist") html = artistView(artistById(state.params.id));
    else if (state.view === "album") html = albumView(albumById(state.params.id));
    else if (state.view === "playlist") html = playlistView(playlistById(state.params.id));
    else html = homeView();
  } catch (e) {
    html = emptyState("Something went wrong", esc(e.message || "Please try again."));
  }
  v.innerHTML = html;
  if (state.view === "upload") wireUpload();
  if (scrollTop) window.scrollTo({ top: 0 });
  refreshPlayingClasses();
}
function navigate(view, params) {
  state.view = view;
  state.params = params || {};
  document.body.classList.remove("menu-open");
  render(true);
}
function renderSidePlaylists() {
  const el = $("#side-playlists");
  el.innerHTML = state.playlists.length
    ? state.playlists.slice(0, 8).map((p) =>
      '<button class="side-pl" data-action="open-playlist" data-id="' + p.id + '"><span class="dot" style="' + coverBg(p.hue).replace("background:", "background:") + '"></span>' + esc(p.name) + "</button>").join("")
    : '<p class="side-empty">No playlists yet.</p>';
}
async function refreshPlaylists() {
  try {
    const d = await api("/api/playlists");
    state.playlists = d.playlists || [];
    renderSidePlaylists();
  } catch (e) { /* keep cache */ }
}
async function loadAll() {
  const [tracks, artists, albums, playlists, recent, stats] = await Promise.all([
    api("/api/tracks"), api("/api/artists"), api("/api/albums"), api("/api/playlists"), api("/api/recent"), api("/api/stats"),
  ]);
  state.tracks = tracks.tracks || [];
  state.artists = artists.artists || [];
  state.albums = albums.albums || [];
  state.playlists = playlists.playlists || [];
  state.recent = recent.track_ids || [];
  state.stats = stats.stats || null;
  renderSidePlaylists();
}

/* -------------------------------------------------------------- queue */
function renderQueue() {
  const list = $("#queue-list");
  $("#queue-count").textContent = state.queue.length ? state.queue.length + " tracks" : "";
  list.innerHTML = state.queue.length ? state.queue.map((id, i) => {
    const t = trackById(id);
    if (!t) return "";
    return '<div class="queue-item' + (i === state.qIndex ? " is-current" : "") + '">' +
      '<button data-action="queue-jump" data-index="' + i + '" style="display:flex;align-items:center;gap:10px;flex:1;min-width:0;text-align:left">' +
      '<span class="cover cover-sm" style="' + coverBg(t.hue) + '"><span>' + esc(initials(t.title)) + "</span></span>" +
      '<span class="qt"><b>' + esc(t.title) + "</b><span>" + esc(t.artist_name) + "</span></span></button>" +
      '<button class="icon-btn" data-action="queue-remove" data-index="' + i + '" aria-label="Remove from queue">' + ICON.x + "</button></div>";
  }).join("") : '<li class="muted" style="padding:10px">Queue is empty. Press play anywhere.</li>';
}

/* -------------------------------------------------------------- modals */
function openModal(html) {
  $("#modal-root").innerHTML = '<div class="modal-backdrop" data-action="close-modal"><div class="modal" role="dialog" aria-modal="true" onclick="event.stopPropagation()">' + html + "</div></div>";
  const first = $("#modal-root input, #modal-root button");
  if (first) first.focus();
}
function closeModal() { $("#modal-root").innerHTML = ""; }
function createPlaylistModal(trackId) {
  openModal("<h3>New playlist</h3><p class=\"muted small\">Give it a name — you can add tracks straight away.</p>" +
    '<form id="create-playlist-form" data-track-id="' + (trackId || "") + '">' +
    '<div class="field"><label for="pl-name">Name *</label><input type="text" id="pl-name" maxlength="120" placeholder="e.g. Sunday reset"></div>' +
    '<div class="field"><label for="pl-desc">Description</label><input type="text" id="pl-desc" maxlength="300" placeholder="Optional"></div>' +
    '<p class="error-text" id="pl-error" style="color:var(--danger);font-size:13px"></p>' +
    '<div style="display:flex;gap:10px;margin-top:20px"><button class="btn btn-primary" type="submit">Create playlist</button>' +
    '<button class="btn" type="button" data-action="close-modal">Cancel</button></div></form>');
}
function addToPlaylistModal(trackId) {
  const t = trackById(trackId);
  let h = "<h3>Add to a playlist</h3><p class=\"muted small\">" + (t ? esc(t.title) : "") + "</p>";
  h += state.playlists.length ? state.playlists.map((p) =>
    '<button class="playlist-pick" data-action="pick-playlist" data-pid="' + p.id + '" data-tid="' + trackId + '"><span class="cover cover-sm" style="' + coverBg(p.hue) + '"><span>' + esc(initials(p.name)) + '</span></span><span><strong>' + esc(p.name) + '</strong><div class="small muted">' + p.track_count + " tracks</div></span></button>").join("")
    : '<p class="muted" style="margin-top:10px">No playlists yet — create the first one below.</p>';
  h += '<form id="create-playlist-form" data-track-id="' + trackId + '" style="margin-top:16px;border-top:1px solid var(--border);padding-top:14px">' +
    '<div class="field" style="margin-top:0"><label for="pl-name">Or create a new playlist</label><input type="text" id="pl-name" maxlength="120" placeholder="Playlist name"></div>' +
    '<p class="error-text" id="pl-error" style="color:var(--danger);font-size:13px"></p>' +
    '<div style="margin-top:14px"><button class="btn btn-primary btn-sm" type="submit">Create and add</button></div></form>';
  openModal(h);
}

/* -------------------------------------------------------------- upload wiring */
function wireUpload() {
  const dz = $("#dropzone"), fileInput = $("#up-file");
  if (!dz) return;
  const pick = () => fileInput.click();
  dz.addEventListener("click", pick);
  dz.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(); } });
  ["dragenter", "dragover"].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.add("is-over"); }));
  ["dragleave", "drop"].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.remove("is-over"); }));
  dz.addEventListener("drop", (e) => { const f = e.dataTransfer.files && e.dataTransfer.files[0]; if (f) handleFile(f); });
  fileInput.addEventListener("change", () => { const f = fileInput.files && fileInput.files[0]; if (f) handleFile(f); });
  const hue = $("#up-hue"), huePrev = $("#up-hue-prev");
  hue.addEventListener("input", () => { huePrev.setAttribute("style", coverBg(Number(hue.value))); });
  function handleFile(f) {
    const err = $("#up-file-error");
    const extOk = /\.(mp3|wav|ogg|m4a|flac|opus|oga)$/i.test(f.name) || (f.type || "").startsWith("audio");
    if (!extOk) { if (err) err.textContent = "That file type does not work here — try MP3, WAV, OGG, M4A or FLAC."; return; }
    if (f.size > 25 * 1024 * 1024) { if (err) err.textContent = "That file is over the 25 MB limit."; return; }
    if (err) err.textContent = "";
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      state.uploadFile = { name: f.name, size: f.size, data: dataUrl.split(",")[1] || "" };
      const prev = $("#up-preview");
      prev.hidden = false;
      prev.innerHTML = "<strong>" + esc(f.name) + '</strong> <span class="muted small">(' + (f.size / 1024 / 1024).toFixed(2) + " MB)</span>" +
        '<div style="margin-top:8px"><audio controls preload="metadata" src="' + dataUrl + '" style="width:100%"></audio></div>';
      const titleEl = $("#up-title");
      if (titleEl && !titleEl.value) titleEl.value = f.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim();
    };
    reader.readAsDataURL(f);
  }
}

/* -------------------------------------------------------------- actions */
async function toggleLike(id) {
  const t = trackById(id);
  try {
    const d = await api("/api/tracks/" + id + "/like", { method: "POST", body: "{}" });
    if (t && d) { t.liked = d.liked; t.likes = d.likes; }
    if (state.currentId === Number(id)) updatePlayerUI();
    render(false);
  } catch (e) { toast(e.message, true); }
}
async function toggleRepost(id) {
  const t = trackById(id);
  try {
    const d = await api("/api/tracks/" + id + "/repost", { method: "POST", body: "{}" });
    if (t && d) { t.reposted = d.reposted; t.reposts = d.reposts; }
    toast(t && t.reposted ? "Reposted to your profile feed." : "Repost removed.");
    render(false);
  } catch (e) { toast(e.message, true); }
}
async function toggleFollow(id) {
  try {
    const d = await api("/api/artists/" + id + "/follow", { method: "POST", body: "{}" });
    const a = artistById(id);
    if (a && d.artist) { a.following = d.artist.following; a.followers = d.artist.followers; }
    toast(d.artist && d.artist.following ? "Following — new releases will surface here." : "Unfollowed.");
    render(false);
  } catch (e) { toast(e.message, true); }
}

document.addEventListener("click", (e) => {
  const navEl = e.target.closest("[data-nav]");
  const actEl = e.target.closest("[data-action]");
  if (actEl) {
    const a = actEl.dataset.action, id = actEl.dataset.id;
    if (a === "play") { playContext((actEl.dataset.list || "").split(",").filter(Boolean), id); return; }
    if (a === "shuffle-play") { const ids = (actEl.dataset.list || "").split(",").filter(Boolean); playContext(ids, ids[Math.floor(Math.random() * ids.length)]); return; }
    if (a === "play-any") { const s = state.tracks.slice().sort(() => Math.random() - 0.5); playContext(s.map((t) => t.id), s[0] && s[0].id); return; }
    if (a === "open-track") { navigate("track", { id: Number(id) }); return; }
    if (a === "open-artist") { navigate("artist", { id: Number(id) }); return; }
    if (a === "open-album") { navigate("album", { id: Number(id) }); return; }
    if (a === "open-playlist") { navigate("playlist", { id: Number(id) }); return; }
    if (a === "like") { toggleLike(id); return; }
    if (a === "repost") { toggleRepost(id); return; }
    if (a === "follow") { toggleFollow(id); return; }
    if (a === "radio") {
      const t = trackById(id);
      if (!t) return;
      const same = state.tracks.filter((x) => x.genre === t.genre && x.id !== t.id).sort(() => Math.random() - 0.5).map((x) => x.id);
      playContext([t.id].concat(same), t.id);
      toast("Radio on — more " + t.genre + " next.");
      return;
    }
    if (a === "add-playlist") { addToPlaylistModal(Number(id)); return; }
    if (a === "create-playlist") { createPlaylistModal(null); return; }
    if (a === "pick-playlist") {
      api("/api/playlists/" + actEl.dataset.pid + "/items", { method: "POST", body: JSON.stringify({ track_id: Number(actEl.dataset.tid) }) })
        .then(async () => { await refreshPlaylists(); closeModal(); toast("Added to playlist."); if (state.view === "playlist") render(false); })
        .catch((err) => toast(err.message, true));
      return;
    }
    if (a === "remove-from-playlist") {
      api("/api/playlists/" + actEl.dataset.pid + "/items/" + id, { method: "DELETE" })
        .then(async () => { await refreshPlaylists(); render(false); toast("Removed from playlist."); })
        .catch((err) => toast(err.message, true));
      return;
    }
    if (a === "genre") { state.genre = actEl.dataset.genre; render(false); return; }
    if (a === "lib-tab") { state.libTab = actEl.dataset.tab; render(false); return; }
    if (a === "seek-to") { audio.currentTime = Number(actEl.dataset.sec || 0); audio.play().catch(() => {}); return; }
    if (a === "queue-jump") { const i = Number(actEl.dataset.index); if (state.queue[i]) loadTrack(state.queue[i], true); return; }
    if (a === "queue-remove") {
      const i = Number(actEl.dataset.index);
      state.queue.splice(i, 1);
      if (i === state.qIndex) state.qIndex = Math.min(state.qIndex, state.queue.length - 1);
      else if (i < state.qIndex) state.qIndex--;
      renderQueue();
      return;
    }
    if (a === "close-modal") { closeModal(); return; }
  }
  if (navEl) { navigate(navEl.dataset.nav, {}); return; }
  if (e.target.classList && e.target.classList.contains("modal-backdrop")) closeModal();
});

document.addEventListener("submit", async (e) => {
  const form = e.target;
  if (form.id === "comment-form") {
    e.preventDefault();
    const tid = Number($("#view").dataset.trackForm);
    const body = form.body.value.trim();
    if (!body) { toast("Write something first.", true); return; }
    try {
      await api("/api/tracks/" + tid + "/comments", { method: "POST", body: JSON.stringify({ body: body, at_sec: Math.floor(audio.currentTime || 0) }) });
      toast("Comment posted.");
      render(false);
    } catch (err) { toast(err.message, true); }
    return;
  }
  if (form.id === "create-playlist-form") {
    e.preventDefault();
    const name = $("#pl-name").value.trim();
    const descEl = $("#pl-desc");
    const errEl = $("#pl-error");
    if (!name) { if (errEl) errEl.textContent = "Give the playlist a name."; return; }
    try {
      const d = await api("/api/playlists", { method: "POST", body: JSON.stringify({ name: name, description: descEl ? descEl.value.trim() : "" }) });
      const pid = d.playlist.id;
      const tid = form.dataset.trackId;
      if (tid) await api("/api/playlists/" + pid + "/items", { method: "POST", body: JSON.stringify({ track_id: Number(tid) }) });
      await refreshPlaylists();
      closeModal();
      toast(tid ? "Playlist created and track added." : "Playlist created.");
      navigate("playlist", { id: pid });
    } catch (err) { if (errEl) errEl.textContent = err.message; else toast(err.message, true); }
    return;
  }
  if (form.id === "upload-form") {
    e.preventDefault();
    const title = $("#up-title").value.trim();
    const artist = $("#up-artist").value.trim();
    const errEl = $("#up-error");
    const mark = (fieldId, bad) => { const f = $(fieldId); if (f) f.closest(".field").classList.toggle("has-error", bad); };
    mark("#up-title", !title); mark("#up-artist", !artist);
    if (!title || !artist) { errEl.textContent = "Add a title and an artist name, then publish."; return; }
    if (!state.uploadFile) { errEl.textContent = "Choose an audio file first."; return; }
    const btn = $("#up-submit");
    btn.disabled = true; btn.textContent = "Publishing…";
    try {
      const d = await api("/api/tracks", {
        method: "POST",
        body: JSON.stringify({
          title: title, artist: artist,
          genre: $("#up-genre").value.trim() || "Electronic",
          description: $("#up-desc").value.trim(), tags: $("#up-tags").value.trim(),
          visibility: $("#up-vis").value, hue: Number($("#up-hue").value),
          filename: state.uploadFile.name, audioData: state.uploadFile.data,
        }),
      });
      errEl.textContent = "";
      await loadAll();
      state.uploadFile = null;
      toast("Published — your track is live on this instance.");
      navigate("track", { id: d.track.id });
    } catch (err) {
      errEl.textContent = err.message;
      btn.disabled = false; btn.textContent = "Publish track";
    }
  }
});

/* player wiring */
$("#play-btn").addEventListener("click", togglePlay);
$("#next-btn").addEventListener("click", () => nextTrack(true));
$("#prev-btn").addEventListener("click", prevTrack);
$("#shuffle-btn").addEventListener("click", (e) => {
  state.shuffle = !state.shuffle;
  e.currentTarget.classList.toggle("is-on", state.shuffle);
  e.currentTarget.setAttribute("aria-pressed", String(state.shuffle));
});
$("#repeat-btn").addEventListener("click", (e) => {
  state.repeat = (state.repeat + 1) % 3;
  e.currentTarget.classList.toggle("is-on", state.repeat > 0);
  e.currentTarget.setAttribute("aria-pressed", String(state.repeat > 0));
  toast(state.repeat === 0 ? "Repeat off" : state.repeat === 1 ? "Repeat all" : "Repeat this track");
});
$("#player-like").addEventListener("click", () => { if (state.currentId) toggleLike(state.currentId); });
$("#player-title-btn").addEventListener("click", () => { if (state.currentId) navigate("track", { id: state.currentId }); });
$("#queue-btn").addEventListener("click", (e) => {
  const q = $("#queue-drawer");
  q.hidden = !q.hidden;
  e.currentTarget.setAttribute("aria-pressed", String(!q.hidden));
  e.currentTarget.classList.toggle("is-on", !q.hidden);
  if (!q.hidden) renderQueue();
});
$("#queue-clear").addEventListener("click", () => {
  state.queue = state.currentId ? [state.currentId] : [];
  state.qIndex = state.currentId ? 0 : -1;
  renderQueue();
});
$("#lyrics-btn").addEventListener("click", (e) => {
  const p = $("#lyrics-panel");
  p.hidden = !p.hidden;
  e.currentTarget.setAttribute("aria-pressed", String(!p.hidden));
  e.currentTarget.classList.toggle("is-on", !p.hidden);
  if (!p.hidden) updateLyrics();
});
$("#lyrics-close").addEventListener("click", () => { $("#lyrics-panel").hidden = true; $("#lyrics-btn").classList.remove("is-on"); });
const seek = $("#seek");
seek.addEventListener("input", () => { state.scrubbing = true; paintRange(seek); if (audio.duration) $("#time-cur").textContent = fmtTime((seek.value / seek.max) * audio.duration); });
seek.addEventListener("change", () => {
  if (audio.duration) audio.currentTime = (seek.value / seek.max) * audio.duration;
  state.scrubbing = false;
});
$("#volume").addEventListener("input", (e) => { audio.volume = Number(e.target.value) / 100; paintRange(e.target); });
audio.addEventListener("play", () => { setPlayIcon(true); recordPlay(); });
audio.addEventListener("pause", () => setPlayIcon(false));
audio.addEventListener("ended", () => nextTrack(false));
audio.addEventListener("loadedmetadata", () => {
  $("#time-dur").textContent = fmtTime(audio.duration || 0);
  const t = trackById(state.currentId);
  if (t && !t.duration_sec && audio.duration) t.duration_sec = Math.floor(audio.duration);
});
audio.addEventListener("timeupdate", () => {
  if (state.scrubbing || !audio.duration) return;
  seek.value = Math.floor((audio.currentTime / audio.duration) * seek.max);
  paintRange(seek);
  $("#time-cur").textContent = fmtTime(audio.currentTime);
});
audio.volume = 0.8;
paintRange($("#volume"));

/* search + misc */
let searchTimer = null;
$("#search-input").addEventListener("input", (e) => {
  const q = e.target.value.trim();
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    if (q) navigate("search", { q: q });
    else if (state.view === "search") navigate("home", {});
  }, 220);
});
$("#new-playlist-btn").addEventListener("click", () => createPlaylistModal(null));
$("#menu-btn").addEventListener("click", () => document.body.classList.toggle("menu-open"));
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") { closeModal(); $("#queue-drawer").hidden = true; $("#lyrics-panel").hidden = true; return; }
  const tag = (e.target.tagName || "").toLowerCase();
  if (e.code === "Space" && !["input", "textarea", "select", "button", "a"].includes(tag)) {
    e.preventDefault(); togglePlay();
  }
});

/* init */
paintRange(seek);
loadAll().then(() => render(true)).catch((err) => {
  $("#view").innerHTML = emptyState("Could not reach the server", esc(err.message || "Is the server running? Try reloading."));
});
