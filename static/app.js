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
  heart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.5-9-9c-1.2-2.8.6-6 3.8-6C9 5 10.6 6.2 12 8c1.4-1.8 3-3 5.2-3 3.2 0 5 3.2 3.8 6-2 4.5-9 9-9 9z"/></svg>',
  repost: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h13l-3-3M20 16H7l3 3"/></svg>',
  plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  download: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11m0 0 4-4m-4 4-4-4M4 20h16"/></svg>',
  radio: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="2"/><path d="M8.5 15.5a5 5 0 0 1 0-7M15.5 8.5a5 5 0 0 1 0 7M6 18a9 9 0 0 1 0-12M18 6a9 9 0 0 1 0 12"/></svg>',
  shuffle: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h4l10 12h2m0 0-3-3m3 3-3 3M20 6h-4l-2.5 3M4 18h4l2.5-3M4 6l2.5 3"/></svg>',
  x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
};

function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function fmtTime(sec) {
  sec = Math.max(0, Math.floor(sec || 0));
  return Math.floor(sec / 60) + ":" + String(sec % 60).padStart(2, "0");
}
function fmtCount(n) {
  n = Number(n || 0);
  if (n >= 1000000) return (n / 1000000).toFixed(1).replace(/\.0$/, "") + "M";
  if (n >= 1000) return (n / 1000).toFixed(1).replace(/\.0$/, "") + "k";
  return String(n);
}
function initials(name) {
  const parts = String(name || "?").trim().split(/\s+/).filter(Boolean);
  return ((parts[0] && parts[0][0]) || "?") + ((parts[1] && parts[1][0]) || "");
}
function hashStr(str) {
  let h = 2166136261;
  const s = String(str || "");
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return Math.abs(h);
}
function hueOf(obj) {
  if (obj && obj.hue != null) return Number(obj.hue) % 360;
  const label = obj ? (obj.title || obj.name || obj.genre || "") : "";
  return hashStr(label) % 360;
}
function rng32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/* Generated abstract cover art: deterministic per item, no external images,
   no borrowed artwork. Four families: orbit rings, waves, horizon, bars. */
function coverSVG(obj) {
  const h = hueOf(obj);
  const label = (obj && (obj.title || obj.name)) || "";
  const seed = hashStr(label) ^ Math.imul((obj && obj.id) || 0, 2654435761);
  const R = rng32(seed);
  const c1 = `hsl(${h} 78% 64%)`, c2 = `hsl(${(h + 48) % 360} 82% 56%)`, c3 = `hsl(${(h + 150) % 360} 75% 62%)`;
  const bg = `hsl(${h} 42% 19%)`;
  const kind = Math.floor(R() * 4);
  let inner = "";
  if (kind === 0) {
    const cx = 58 + R() * 28, cy = 30 + R() * 18;
    for (let r = 12; r <= 58; r += 11) {
      inner += `<circle cx="${cx.toFixed(0)}" cy="${cy.toFixed(0)}" r="${r}" fill="none" stroke="${r % 22 < 11 ? c1 : c3}" stroke-width="5" opacity="${(0.85 - r / 95).toFixed(2)}"/>`;
    }
    inner += `<circle cx="${(cx - 22).toFixed(0)}" cy="${(cy + 26).toFixed(0)}" r="7" fill="${c2}"/>`;
  } else if (kind === 1) {
    for (let i = 0; i < 7; i++) {
      const y = 16 + i * 12, amp = 5 + R() * 7, ph = R() * 30;
      const col = [c1, c2, c3][i % 3];
      inner += `<path d="M-4 ${y} C 20 ${(y - amp).toFixed(1)}, 40 ${(y + amp).toFixed(1)}, 62 ${y} S 95 ${(y - amp).toFixed(1)}, 106 ${y}" fill="none" stroke="${col}" stroke-width="${3 + R() * 3}" opacity="0.85" transform="translate(0 ${ph - 15})"/>`;
    }
  } else if (kind === 2) {
    const cy = 52 + R() * 12;
    inner += `<circle cx="50" cy="${cy}" r="24" fill="${c1}"/><circle cx="50" cy="${cy}" r="24" fill="none" stroke="${c2}" stroke-width="4" opacity="0.7" transform="translate(10 -6)"/>`;
    for (let i = 0; i < 4; i++) {
      const y = cy + 30 + i * 9;
      inner += `<rect x="${8 + R() * 10}" y="${y}" width="${84 - R() * 24}" height="4" rx="2" fill="${i % 2 ? c3 : c2}" opacity="0.75"/>`;
    }
  } else {
    for (let i = 0; i < 9; i++) {
      const bh = 14 + R() * 58, x = 8 + i * 10;
      inner += `<rect x="${x}" y="${(92 - bh).toFixed(0)}" width="6" height="${bh.toFixed(0)}" rx="3" fill="${[c1, c2, c3][i % 3]}" opacity="0.9"/>`;
    }
    inner += `<circle cx="78" cy="18" r="8" fill="${c2}"/>`;
  }
  return `<svg class="cover-svg" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="100" height="100" fill="${bg}"/>${inner}<circle cx="18" cy="84" r="26" fill="#ffffff" opacity="0.05"/></svg>`;
}
function artSpan(obj, style) {
  return `<span class="art" style="${style || "aspect-ratio:1;display:block;width:100%"}">${coverSVG(obj)}</span>`;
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
function eqHtml(id) {
  return state.currentId === Number(id) ? '<span class="eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span>' : "";
}

/* -------------------------------------------------------------- player */
function playAudio() {
  try { const r = audio.play(); return (r && typeof r.catch === "function") ? r : Promise.resolve(); }
  catch (e) { return Promise.resolve(); }
}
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
    playAudio().then(recordPlay).catch(() => toast("Could not play that track — the file may be unreachable."));
  }
  if (!$("#lyrics-panel").hidden) updateLyrics();
}
function recordPlay() {
  if (state.recorded || !state.currentId) return;
  state.recorded = true;
  const id = state.currentId;
  api("/api/tracks/" + id + "/play", { method: "POST", body: "{}" })
    .then((d) => { const t = trackById(id); if (t && d) t.plays = d.plays; })
    .catch(() => {});
}
function nextTrack(manual) {
  if (!state.queue.length) return;
  if (state.repeat === 2 && !manual) { audio.currentTime = 0; playAudio(); return; }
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
  if (audio.paused) playAudio().then(recordPlay).catch(() => {});
  else audio.pause();
}
function setPlayIcon(playing) {
  $("#play-icon").innerHTML = playing ? '<path d="M7 4h3.5v16H7zM13.5 4H17v16h-3.5z"/>' : '<path d="M7 4l13 8-13 8z"/>';
  $("#play-btn").setAttribute("aria-label", playing ? "Pause" : "Play");
  refreshPlayingClasses();
}
function refreshPlayingClasses() {
  const playing = !audio.paused;
  $$(".trow").forEach((r) => {
    const cur = Number(r.dataset.trackId) === state.currentId;
    r.classList.toggle("is-current-row", cur);
    const rank = $(".rank", r);
    if (rank) rank.innerHTML = cur && playing ? '<span class="eq" aria-label="Playing"><i></i><i></i><i></i><i></i></span>' : (r.dataset.rank || "");
  });
  $$(".tcard").forEach((r) => r.classList.toggle("is-playing", Number(r.dataset.trackId) === state.currentId));
}
function updatePlayerUI() {
  const t = trackById(state.currentId);
  if (!t) return;
  $("#player-cover").innerHTML = coverSVG(t);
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
  input.style.background = "linear-gradient(to right,#FA243C " + pct + "%,#D9D9DE " + pct + "%)";
}
function updateLyrics() {
  const t = trackById(state.currentId);
  const panel = $("#lyrics-panel");
  const body = $("#lyrics-body");
  if (!t) { body.innerHTML = '<span class="lyrics-empty">Play a song that has lyrics and they will appear here, big.</span>'; return; }
  $("#lyrics-title").textContent = t.title + " · " + t.artist_name;
  panel.style.background = `linear-gradient(180deg,hsl(${hueOf(t)} 38% 95%),#FFFFFF 70%)`;
  if (!t.lyrics || !t.lyrics.trim()) {
    body.innerHTML = '<span class="lyrics-empty">No lyrics for this one yet. Uploads keep exactly the audio you publish.</span>';
    return;
  }
  body.innerHTML = t.lyrics.split("\n").map((line) =>
    line.trim() ? `<span class="lyr-line">${esc(line)}</span>` : '<span class="lyr-blank"></span>').join("");
  highlightLyrics();
}
function highlightLyrics() {
  const panel = $("#lyrics-panel");
  if (panel.hidden || !audio.duration) return;
  const lines = $$(".lyr-line", panel);
  if (!lines.length) return;
  const idx = Math.min(lines.length - 1, Math.floor((audio.currentTime / audio.duration) * lines.length));
  lines.forEach((el, i) => {
    el.classList.toggle("is-active", i === idx);
    el.classList.toggle("is-sung", i < idx);
  });
  if (lines[idx]) panel.scrollTo({ top: Math.max(0, lines[idx].offsetTop - panel.clientHeight / 2 + 80), behavior: "smooth" });
}

/* -------------------------------------------------------------- render helpers */
function trackCard(t, listIds) {
  const list = (listIds || state.tracks.map((x) => x.id)).join(",");
  return `<article class="tcard${state.currentId === t.id ? " is-playing" : ""}" data-track-id="${t.id}">
    <button class="art-wrap" data-action="play" data-id="${t.id}" data-list="${list}" aria-label="Play ${esc(t.title)} by ${esc(t.artist_name)}">
      ${artSpan(t)}<span class="art-play">${ICON.play}</span></button>
    <button class="tcard-title" data-action="open-track" data-id="${t.id}">${esc(t.title)}${eqHtml(t.id)}</button>
    <button class="tcard-sub" data-action="open-artist" data-id="${t.artist_id}">${esc(t.artist_name)}</button>
    <div class="tcard-meta">${fmtCount(t.plays)} plays</div></article>`;
}
function trackRow(t, rank, listIds, opts) {
  opts = opts || {};
  const list = (listIds || state.tracks.map((x) => x.id)).join(",");
  const cur = state.currentId === t.id;
  const rankHtml = cur && !audio.paused ? '<span class="eq" aria-label="Playing"><i></i><i></i><i></i><i></i></span>' : esc(rank != null ? rank : "");
  const main = `<span class="tmain"><button class="tt" data-action="open-track" data-id="${t.id}">${esc(t.title)}</button>
    <span class="ta"><button data-action="open-artist" data-id="${t.artist_id}">${esc(t.artist_name)}</button></span></span>`;
  const actions = `<span class="row-actions">
      <button class="icon-btn like-btn${t.liked ? " is-on" : ""}" data-action="like" data-id="${t.id}" aria-label="Like ${esc(t.title)}" aria-pressed="${!!t.liked}">${ICON.heart}</button>
      ${opts.removable
        ? `<button class="icon-btn" data-action="remove-from-playlist" data-pid="${opts.pid}" data-id="${t.id}" aria-label="Remove from playlist">${ICON.x}</button>`
        : `<button class="icon-btn" data-action="add-playlist" data-id="${t.id}" aria-label="Add ${esc(t.title)} to a playlist">${ICON.plus}</button>`}
    </span>`;
  if (opts.noThumb) {
    return `<div class="trow no-thumb${cur ? " is-current-row" : ""}" data-track-id="${t.id}" data-rank="${rank != null ? rank : ""}">
      <span class="rank">${rankHtml}</span>${main}<span class="num">${fmtTime(t.duration_sec)}</span>${actions}</div>`;
  }
  return `<div class="trow${cur ? " is-current-row" : ""}" data-track-id="${t.id}" data-rank="${rank != null ? rank : ""}">
    <span class="rank">${rankHtml}</span>
    <button class="thumb" data-action="play" data-id="${t.id}" data-list="${list}" aria-label="Play ${esc(t.title)}">${coverSVG(t)}<span class="thumb-play">${ICON.play}</span></button>
    ${main}<span class="num hide-m">${fmtCount(t.plays)}</span><span class="num">${fmtTime(t.duration_sec)}</span>${actions}</div>`;
}
function listHead(noPlays) {
  return noPlays
    ? `<div class="list-head no-plays" aria-hidden="true"><span>#</span><span></span><span>Title</span><span class="r">Time</span><span></span></div>`
    : `<div class="list-head" aria-hidden="true"><span class="r">#</span><span></span><span>Title</span><span class="r hide-m">Plays</span><span class="r">Time</span><span></span></div>`;
}
function albumCard(al) {
  return `<article class="tcard">
    <button class="art-wrap" data-action="open-album" data-id="${al.id}" aria-label="Open album ${esc(al.title)}">${artSpan(al)}<span class="art-play">${ICON.play}</span></button>
    <button class="tcard-title" data-action="open-album" data-id="${al.id}">${esc(al.title)}</button>
    <button class="tcard-sub" data-action="open-artist" data-id="${al.artist_id}">${esc(al.artist_name || "")}</button>
    <div class="tcard-meta">Album · ${al.track_count} songs</div></article>`;
}
function playlistCard(p) {
  return `<article class="tcard">
    <button class="art-wrap" data-action="open-playlist" data-id="${p.id}" aria-label="Open playlist ${esc(p.name)}">${artSpan(p)}<span class="art-play">${ICON.play}</span></button>
    <button class="tcard-title" data-action="open-playlist" data-id="${p.id}">${esc(p.name)}</button>
    <span class="tcard-sub" style="display:block">${esc(p.description || p.track_count + " songs")}</span>
    <div class="tcard-meta">Playlist · ${p.track_count} songs</div></article>`;
}
function artistCard(a) {
  const obj = { id: a.id, name: a.name, hue: 262 + (a.id % 5) * 32 };
  return `<article class="tcard circle">
    <button class="art-wrap" data-action="open-artist" data-id="${a.id}" aria-label="Open artist ${esc(a.name)}">${artSpan(obj)}</button>
    <button class="tcard-title" data-action="open-artist" data-id="${a.id}" style="text-align:center">${esc(a.name)}</button>
    <div class="tcard-meta" style="text-align:center">${fmtCount(a.followers)} followers</div></article>`;
}
function mixCard(genre, tracks) {
  const first = tracks[0] || {};
  const obj = { hue: hueOf(first) || hashStr(genre) % 360, title: genre + " Mix", id: hashStr(genre) % 997 };
  const artists = [...new Set(tracks.map((t) => t.artist_name))].slice(0, 3).join(" · ");
  return `<article class="tcard">
    <button class="art-wrap" data-action="play-genre" data-genre="${esc(genre)}" aria-label="Play your ${esc(genre)} mix">${artSpan(obj)}<span class="art-play">${ICON.play}</span></button>
    <button class="tcard-title" data-action="play-genre" data-genre="${esc(genre)}">Your ${esc(genre)} Mix</button>
    <span class="tcard-sub" style="display:block">${esc(artists)}</span>
    <div class="tcard-meta">${tracks.length} songs · Mix</div></article>`;
}
function genreTiles() {
  const genres = [...new Set(state.tracks.map((t) => t.genre))];
  return `<div class="tile-grid">${genres.map((g) => {
    const first = state.tracks.find((t) => t.genre === g);
    const h = first ? hueOf(first) : hashStr(g) % 360;
    return `<button class="btile" style="background:linear-gradient(135deg,hsl(${h} 62% 42%),hsl(${(h + 40) % 360} 58% 32%))" data-action="genre" data-genre="${esc(g)}"><strong>${esc(g)}</strong><span class="btile-art">${coverSVG({ hue: h, title: g, id: hashStr(g) % 89 })}</span></button>`;
  }).join("")}</div>`;
}
function edCard(o) {
  return `<article class="ed-card">
    <span class="ed-art">${coverSVG(o.obj)}</span><span class="ed-shade"></span>
    <span class="ed-text"><span class="ed-eyebrow">${esc(o.eyebrow)}</span><span class="ed-title">${esc(o.title)}</span>${o.sub ? `<span class="ed-sub" style="display:block">${esc(o.sub)}</span>` : ""}</span>
    <span class="ed-play">${ICON.play}</span>
    <button class="ed-open" ${o.attrs} aria-label="${esc(o.title)}"></button></article>`;
}
function secHead(title, seeAll) {
  let right = "";
  if (seeAll && seeAll.tab) right = `<button class="see-all" data-action="lib-go" data-tab="${seeAll.tab}">See All</button>`;
  else if (seeAll && seeAll.nav) right = `<button class="see-all" data-nav="${seeAll.nav}">See All</button>`;
  return `<div class="sec-head"><h2>${title}</h2>${right}</div>`;
}
function emptyState(title, text, actionHtml) {
  return `<div class="empty-state"><strong>${title}</strong>${text}${actionHtml || ""}</div>`;
}
function skeletons() {
  let s = '<div class="hscroll" aria-label="Loading">';
  for (let i = 0; i < 5; i++) s += '<div class="skel" style="width:178px;flex:none"></div>';
  return s + "</div>";
}

/* -------------------------------------------------------------- views */
function homeView() {
  const st = state.stats || {};
  const byPlays = state.tracks.slice().sort((a, b) => b.plays - a.plays);
  const byPlaysIds = byPlays.map((t) => t.id);
  const uploads = state.tracks.filter((t) => !t.is_demo);
  const recentTracks = state.recent.map(trackById).filter(Boolean);
  const recentItems = (recentTracks.length >= 3 ? recentTracks : byPlays).slice(0, 8);
  const genres = [...new Set(state.tracks.map((t) => t.genre))];
  let h = "";

  if (state.genre !== "All") {
    const gt = state.tracks.filter((t) => t.genre === state.genre);
    h += `<div class="sec-head"><h2>${esc(state.genre)}</h2><button class="see-all" data-action="genre" data-genre="All">Clear filter</button></div>` +
      listHead() + `<div class="track-list">${gt.map((t, i) => trackRow(t, i + 1, gt.map((x) => x.id))).join("")}</div>`;
  }

  // Editorial hero cards (Listen Now style)
  const eds = [];
  if (state.albums.length) {
    const al = state.albums[0];
    eds.push({ obj: al, eyebrow: "New Release", title: al.title, sub: al.artist_name || "", attrs: `data-action="open-album" data-id="${al.id}"` });
  }
  if (state.playlists.length) {
    const p = state.playlists[0];
    eds.push({ obj: p, eyebrow: "Playlist", title: p.name, sub: p.description || p.track_count + " songs", attrs: `data-action="open-playlist" data-id="${p.id}"` });
  }
  if (byPlays.length) {
    const t = byPlays[0];
    eds.push({ obj: t, eyebrow: "Trending Song", title: t.title, sub: t.artist_name, attrs: `data-action="play" data-id="${t.id}" data-list="${byPlaysIds.join(",")}"` });
  }
  if (genres.length) {
    eds.push({ obj: { hue: hueOf(state.tracks.find((t) => t.genre === genres[0])), title: genres[0] + " Mix", id: 77 }, eyebrow: "Made For You", title: "Your " + genres[0] + " Mix", sub: "Updated with what's on this instance", attrs: `data-action="play-genre" data-genre="${esc(genres[0])}"` });
  }
  if (eds.length) h += `<div class="ed-row">${eds.map(edCard).join("")}</div>`;

  h += secHead("Recently Played", { tab: "recent" }) +
    `<div class="hscroll">${recentItems.map((t) => trackCard(t, byPlaysIds)).join("")}</div>`;

  h += secHead("For You") +
    `<div class="hscroll">${genres.map((g) => mixCard(g, state.tracks.filter((t) => t.genre === g))).join("")}</div>`;

  h += secHead("Top Songs", { nav: "charts" }) + `<div class="charts-cols">` +
    [byPlays.slice(0, 5), byPlays.slice(5, 10)].map((half, hi) =>
      `<div>${half.map((t, i) => trackRow(t, hi * 5 + i + 1, byPlaysIds)).join("")}</div>`).join("") + `</div>`;

  if (state.albums.length) {
    h += secHead("New Releases") + `<div class="hscroll">${state.albums.slice(0, 8).map(albumCard).join("")}</div>`;
  }

  if (uploads.length) {
    h += secHead("Fresh Uploads") + `<div class="hscroll">${uploads.slice(0, 8).map((t) => trackCard(t, uploads.map((x) => x.id))).join("")}</div>`;
  } else {
    h += secHead("Fresh Uploads") + emptyState("Nothing uploaded here yet", "Publish the first track — it gets a page, stats, comments and search tags instantly.",
      '<div style="margin-top:12px"><button class="pill pill-accent" data-nav="upload">Publish a Track</button></div>');
  }

  h += secHead("Your Playlists", { tab: "playlists" }) +
    `<div class="hscroll">${state.playlists.map(playlistCard).join("")}<button class="create-tile" data-action="create-playlist">+ New Playlist</button></div>`;

  h += secHead("Browse", { nav: "browse" }) + genreTiles();

  h += `<div class="footer-trust"><span><strong style="color:var(--text)">dotter</strong> · open source (MIT)</span><span>${fmtCount(st.tracks || state.tracks.length)} songs</span><span>${fmtCount(st.artists || state.artists.length)} artists</span><span>${fmtCount(st.plays || 0)} plays</span><span>0 ads served, ever</span><button data-nav="about">How dotter works</button></div>`;
  return h;
}

function browseView() {
  const byPlays = state.tracks.slice().sort((a, b) => b.plays - a.plays);
  return `<h1 class="headline">Browse</h1>` + secHead("Categories") + genreTiles() +
    secHead("Top Songs", { nav: "charts" }) + listHead() +
    `<div class="track-list">${byPlays.slice(0, 6).map((t, i) => trackRow(t, i + 1, byPlays.map((x) => x.id))).join("")}</div>` +
    (state.albums.length ? secHead("New Releases") + `<div class="hscroll">${state.albums.slice(0, 8).map(albumCard).join("")}</div>` : "");
}

function radioView() {
  const genres = [...new Set(state.tracks.map((t) => t.genre))];
  const station = (g) => {
    const tracks = state.tracks.filter((t) => t.genre === g);
    const artists = [...new Set(tracks.map((t) => t.artist_name))].slice(0, 3).join(" · ");
    const obj = { hue: hueOf(tracks[0]), title: g + " Radio", id: hashStr(g) % 997 };
    return `<div style="display:flex;align-items:center;gap:16px;padding:13px 6px;border-bottom:1px solid var(--hairline)">
      <button class="thumb" style="width:58px;height:58px;border-radius:10px;overflow:hidden;flex:none" data-action="play-genre" data-genre="${esc(g)}" aria-label="Play ${esc(g)} Radio">${coverSVG(obj)}<span class="thumb-play">${ICON.play}</span></button>
      <div style="flex:1;min-width:0"><div style="font-weight:700;font-size:17px">${esc(g)} Radio</div><div class="muted small">${esc(artists)} · ${tracks.length} songs, non-stop</div></div>
      <button class="pill pill-accent btn-sm" data-action="play-genre" data-genre="${esc(g)}">${ICON.play} Play</button></div>`;
  };
  return `<h1 class="headline">Radio</h1><p class="sec-sub">Stations built from what's on this instance — pick one and it plays non-stop.</p>` +
    `<div style="margin-top:10px">${genres.map(station).join("")}</div>` +
    secHead("Your Mixes") + `<div class="hscroll">${genres.map((g) => mixCard(g, state.tracks.filter((t) => t.genre === g))).join("")}</div>`;
}

function chartsView() {
  const ranked = state.tracks.slice().sort((a, b) => b.plays - a.plays);
  const ids = ranked.map((t) => t.id);
  return `<h1 class="headline">Charts</h1><p class="sec-sub">Top Songs ranked by plays on this instance.</p>` +
    listHead() + `<div class="track-list">${ranked.map((t, i) => trackRow(t, i + 1, ids)).join("")}</div>`;
}

function searchView(q) {
  const needle = String(q || "").toLowerCase();
  const hit = (s) => String(s || "").toLowerCase().includes(needle);
  const tracks = state.tracks.filter((t) => hit(t.title) || hit(t.artist_name) || hit(t.tags) || hit(t.genre));
  const artists = state.artists.filter((a) => hit(a.name));
  const albs = state.albums.filter((a) => hit(a.title) || hit(a.artist_name));
  const pls = state.playlists.filter((p) => hit(p.name) || hit(p.description));
  let h = `<h1 class="headline">Results for “${esc(q)}”</h1>`;
  if (!tracks.length && !artists.length && !albs.length && !pls.length) {
    h += emptyState("No results for that yet", "Try a shorter word or a genre like “ambient” — or publish it yourself.",
      '<div style="margin-top:12px"><button class="pill pill-accent" data-nav="upload">Publish a Track</button></div>');
    h += secHead("Browse") + genreTiles();
    return h;
  }
  if (tracks.length) h += secHead("Songs") + listHead() +
    `<div class="track-list">${tracks.map((t, i) => trackRow(t, i + 1, tracks.map((x) => x.id))).join("")}</div>`;
  if (artists.length) h += secHead("Artists") + `<div class="hscroll">${artists.map(artistCard).join("")}</div>`;
  if (albs.length) h += secHead("Albums") + `<div class="hscroll">${albs.map(albumCard).join("")}</div>`;
  if (pls.length) h += secHead("Playlists") + `<div class="hscroll">${pls.map(playlistCard).join("")}</div>`;
  h += secHead("Browse") + genreTiles();
  return h;
}

function libraryView() {
  const tab = state.libTab;
  const tabBtn = (id, label) => `<button class="chip${tab === id ? " is-active" : ""}" data-action="lib-tab" data-tab="${id}">${label}</button>`;
  let h = `<h1 class="headline">Library</h1>` +
    `<div class="tabs">${tabBtn("recent", "Recently Added")}${tabBtn("songs", "Songs")}${tabBtn("albums", "Albums")}${tabBtn("artists", "Artists")}${tabBtn("liked", "Liked Songs")}${tabBtn("playlists", "Playlists")}</div>`;
  if (tab === "recent") {
    const fresh = state.tracks.slice().sort((a, b) => b.id - a.id);
    h += listHead() + `<div class="track-list">${fresh.map((t, i) => trackRow(t, i + 1, fresh.map((x) => x.id))).join("")}</div>`;
  } else if (tab === "songs") {
    h += listHead() + `<div class="track-list">${state.tracks.map((t, i) => trackRow(t, i + 1, state.tracks.map((x) => x.id))).join("")}</div>`;
  } else if (tab === "liked") {
    const liked = state.tracks.filter((t) => t.liked);
    h += liked.length ? listHead() + `<div class="track-list">${liked.map((t, i) => trackRow(t, i + 1, liked.map((x) => x.id))).join("")}</div>`
      : emptyState("Songs you like will live here", "Tap the heart on any song and it waits for you in Liked Songs.");
  } else if (tab === "albums") {
    h += state.albums.length ? `<div class="hscroll">${state.albums.map(albumCard).join("")}</div>`
      : emptyState("No albums yet", "Albums published on this instance will show up here.");
  } else if (tab === "artists") {
    h += state.artists.length ? `<div class="hscroll">${state.artists.map(artistCard).join("")}</div>`
      : emptyState("No artists yet", "Artists publishing here will show up here.");
  } else {
    h += `<div style="margin-top:14px"><button class="pill pill-accent btn-sm" data-action="create-playlist">+ New Playlist</button></div>` +
      (state.playlists.length ? `<div class="hscroll">${state.playlists.map(playlistCard).join("")}</div>`
        : emptyState("Playlists you create will live here", "Create one, then add songs from any song page."));
  }
  return h;
}

async function trackView(id) {
  let t = trackById(id);
  try { const d = await api("/api/tracks/" + id); if (d && d.id) { if (!t) state.tracks.unshift(d); t = Object.assign(t || {}, d); } } catch (e) { /* use cache */ }
  if (!t) return emptyState("That song is not here", "It may have been removed from this instance.");
  const album = t.album_id ? albumById(t.album_id) : null;
  const similar = state.tracks.filter((x) => x.genre === t.genre && x.id !== t.id).slice(0, 5);
  const comments = t.comments || [];
  const genreIds = state.tracks.filter((x) => x.genre === t.genre).map((x) => x.id).join(",");
  let h = `<section class="entity-hero">
    <div class="entity-top">
      <div class="entity-art">${coverSVG(t)}</div>
      <div style="min-width:0">
        <div class="entity-kind">Song</div>
        <h1 class="entity-title">${esc(t.title)}${eqHtml(t.id)}</h1>
        <div class="entity-sub">
          <button data-action="open-artist" data-id="${t.artist_id}"><strong>${esc(t.artist_name)}</strong></button>
          ${album ? `<span class="dot">•</span><button data-action="open-album" data-id="${album.id}">${esc(album.title)}</button>` : ""}
          <span class="dot">•</span><span>${fmtCount(t.plays)} plays</span><span class="dot">•</span><span>${fmtTime(t.duration_sec)}</span>
        </div>
        <div class="entity-badges"><span class="badge">${esc(t.genre)}</span><span class="badge badge-lossless">Lossless original file</span><span class="badge badge-demo">${t.is_demo ? "Demo track" : "Community upload"}</span>${(t.tags_list || []).map((tg) => `<span class="badge badge-demo">${esc(tg)}</span>`).join("")}</div>
        ${t.description ? `<p class="entity-desc">${esc(t.description)}</p>` : ""}
      </div>
    </div>
    <div class="entity-actions">
      <button class="pill pill-accent" data-action="play" data-id="${t.id}" data-list="${genreIds}">${ICON.play} Play</button>
      <button class="pill pill-light" data-action="shuffle-play" data-list="${genreIds}">${ICON.shuffle} Shuffle</button>
      <button class="pill pill-light${t.liked ? " is-on" : ""}" data-action="like" data-id="${t.id}" aria-pressed="${!!t.liked}">${ICON.heart} ${t.liked ? "Liked" : "Like"} · ${fmtCount(t.likes)}</button>
      <button class="pill pill-light${t.reposted ? " is-on" : ""}" data-action="repost" data-id="${t.id}" aria-pressed="${!!t.reposted}">${ICON.repost} Repost · ${fmtCount(t.reposts)}</button>
      <button class="circle-outline" data-action="radio" data-id="${t.id}" aria-label="Start radio from this song" title="Radio">${ICON.radio}</button>
      <button class="circle-outline" data-action="add-playlist" data-id="${t.id}" aria-label="Add to playlist" title="Add to Playlist">${ICON.plus}</button>
      <a class="circle-outline" href="${esc(t.audio_path)}" download aria-label="Download audio" title="Download" style="text-decoration:none">${ICON.download}</a>
    </div>
  </section><div class="page-body">`;

  if (t.lyrics && t.lyrics.trim()) {
    h += `<h2 style="font-size:21px;font-weight:800;margin:26px 0 10px">Lyrics</h2><p class="lyrics-block">${esc(t.lyrics)}</p>`;
  }
  h += `<h2 style="font-size:21px;font-weight:800;margin:30px 0 4px">Comments</h2>
    <form class="composer" id="comment-form"><span class="avatar" aria-hidden="true">Y</span>
    <textarea name="body" maxlength="500" placeholder="Add a comment (it stamps where you are in the song)…" aria-label="Add a comment"></textarea>
    <button class="pill pill-accent btn-sm" type="submit">Post</button></form>
    <div>${comments.length ? comments.map((c) =>
      `<div class="comment"><span class="avatar" aria-hidden="true">${esc(initials(c.author))}</span><div class="comment-body"><div class="comment-head"><strong>${esc(c.author)}</strong> · ${esc(String(c.created_at || "").replace("T", " ").slice(0, 16))}` +
      (c.at_sec ? `<button class="at-chip" data-action="seek-to" data-sec="${c.at_sec}">${fmtTime(c.at_sec)}</button>` : "") +
      `</div><div>${esc(c.body)}</div></div></div>`).join("")
      : '<p class="muted" style="padding:14px 4px">No comments yet — yours could be the first.</p>'}</div>`;
  if (similar.length) h += secHead("More Like This") + listHead() +
    `<div class="track-list">${similar.map((x, i) => trackRow(x, i + 1, similar.map((y) => y.id))).join("")}</div>`;
  h += "</div>";
  $("#view").dataset.trackForm = t.id;
  return h;
}

function artistView(a) {
  if (!a) return emptyState("That artist is not here", "They may not have published on this instance yet.");
  const mine = state.tracks.filter((t) => t.artist_id === a.id);
  const top = mine.slice().sort((x, y) => y.plays - x.plays);
  const albums = state.albums.filter((al) => al.artist_id === a.id);
  const hue = 262 + (a.id % 5) * 32;
  const coverObj = { id: a.id, name: a.name, hue };
  let h = `<section class="entity-hero artist-hero">
    <div class="artist-bg" aria-hidden="true">${coverSVG(coverObj)}</div><div class="artist-shade"></div>
    <div style="position:relative;z-index:2">
      <div class="entity-kind">Artist</div>
      <h1 class="entity-title">${esc(a.name)}</h1>
      <div class="entity-sub"><span><strong>${fmtCount(a.followers)}</strong> followers</span><span class="dot">•</span><span>${mine.length} songs</span></div>
      ${a.bio ? `<p class="entity-desc" style="color:rgba(255,255,255,.92)">${esc(a.bio)}</p>` : ""}
    </div>
    <div class="entity-actions">
      ${top[0] ? `<button class="pill pill-accent" data-action="play" data-id="${top[0].id}" data-list="${mine.map((x) => x.id).join(",")}">${ICON.play} Play</button>` : ""}
      <button class="pill pill-light${a.following ? " is-on" : ""}" data-action="follow" data-id="${a.id}" aria-pressed="${!!a.following}">${a.following ? "Following" : "Follow"}</button>
      ${top[0] ? `<button class="pill pill-light" data-action="shuffle-play" data-list="${mine.map((x) => x.id).join(",")}">${ICON.shuffle} Shuffle</button>` : ""}
    </div>
  </section><div class="page-body">`;
  if (top.length) h += secHead("Top Songs") + listHead() +
    `<div class="track-list">${top.map((t, i) => trackRow(t, i + 1, mine.map((x) => x.id))).join("")}</div>`;
  else h += emptyState("No songs yet", esc(a.name) + " has not published on this instance.");
  if (albums.length) h += secHead("Albums") + `<div class="hscroll">${albums.map(albumCard).join("")}</div>`;
  h += "</div>";
  return h;
}

function albumView(al) {
  if (!al) return emptyState("That album is not here", "");
  const artist = artistById(al.artist_id);
  const tracks = state.tracks.filter((t) => t.album_id === al.id).sort((x, y) => x.id - y.id);
  const ids = tracks.map((t) => t.id);
  const totalSec = tracks.reduce((s, t) => s + (t.duration_sec || 0), 0);
  const genres = [...new Set(tracks.map((t) => t.genre))];
  return `<section class="entity-hero">
    <div class="entity-top">
      <div class="entity-art">${coverSVG(al)}</div>
      <div style="min-width:0">
        <div class="entity-kind">Album</div>
        <h1 class="entity-title">${esc(al.title)}</h1>
        <div class="entity-sub"><button data-action="open-artist" data-id="${al.artist_id}"><strong>${esc(al.artist_name || (artist && artist.name) || "")}</strong></button><span class="dot">•</span><span>${tracks.length} songs, ${fmtTime(totalSec)}</span></div>
        ${genres.length ? `<div class="entity-badges">${genres.map((g) => `<span class="badge">${esc(g)}</span>`).join("")}</div>` : ""}
      </div>
    </div>
    <div class="entity-actions">
      ${ids.length ? `<button class="pill pill-accent" data-action="play" data-id="${ids[0]}" data-list="${ids.join(",")}">${ICON.play} Play</button>
      <button class="pill pill-light" data-action="shuffle-play" data-list="${ids.join(",")}">${ICON.shuffle} Shuffle</button>
      <button class="circle-outline" data-action="radio" data-id="${ids[0]}" aria-label="Radio from this album" title="Radio">${ICON.radio}</button>` : ""}
    </div>
  </section><div class="page-body">` +
    (tracks.length ? listHead(true) + `<div class="track-list">${tracks.map((t, i) => trackRow(t, i + 1, ids, { noThumb: true })).join("")}</div>` : emptyState("No songs on this album yet", "")) + "</div>";
}

function playlistView(p) {
  if (!p) return emptyState("That playlist is not here", "");
  const tracks = p.track_ids.map(trackById).filter(Boolean);
  const ids = tracks.map((t) => t.id);
  let h = `<section class="entity-hero">
    <div class="entity-top">
      <div class="entity-art">${coverSVG(p)}</div>
      <div style="min-width:0">
        <div class="entity-kind">Playlist</div>
        <h1 class="entity-title">${esc(p.name)}</h1>
        ${p.description ? `<p class="entity-desc">${esc(p.description)}</p>` : ""}
        <div class="entity-sub" style="margin-top:10px"><strong style="color:var(--text)">dotter</strong><span class="dot">•</span><span>${tracks.length} songs</span></div>
      </div>
    </div>
    <div class="entity-actions">
      ${ids.length ? `<button class="pill pill-accent" data-action="play" data-id="${ids[0]}" data-list="${ids.join(",")}">${ICON.play} Play</button>
      <button class="pill pill-light" data-action="shuffle-play" data-list="${ids.join(",")}">${ICON.shuffle} Shuffle</button>` : ""}
    </div>
  </section><div class="page-body">`;
  h += tracks.length ? listHead() + `<div class="track-list">${tracks.map((t, i) => trackRow(t, i + 1, ids, { removable: true, pid: p.id })).join("")}</div>`
    : emptyState("This playlist is empty", "Open any song and tap + to add it here.");
  return h + "</div>";
}

function uploadView() {
  return `<h1 class="headline">Publish a Song</h1><p class="sec-sub" style="max-width:640px">Upload your sound and it gets a page, stats, comments and search tags instantly. No label, no gatekeeper, no ads around it — and the file is stored exactly as you upload it.</p>
  <form id="upload-form" novalidate style="max-width:740px;margin-top:10px">
    <div class="field"><label for="up-file">Audio file</label>
    <div class="dropzone" id="dropzone" tabindex="0" role="button" aria-label="Choose an audio file"><strong>Drag your audio here</strong>or click to choose · MP3, WAV, OGG, M4A, FLAC or OPUS · up to 25 MB</div>
    <input type="file" id="up-file" accept="audio/*,.mp3,.wav,.ogg,.m4a,.flac,.opus" hidden>
    <div class="upload-preview" id="up-preview" hidden></div>
    <div class="error-text" id="up-file-error" style="color:var(--danger);font-size:13px"></div></div>
    <div class="two-col"><div class="field"><label for="up-title">Title *</label><input type="text" id="up-title" maxlength="160" placeholder="Name your song"><div class="error-text">Give your song a title.</div></div>
    <div class="field"><label for="up-artist">Artist name *</label><input type="text" id="up-artist" maxlength="80" placeholder="Who made this?"><div class="error-text">Add an artist name.</div></div></div>
    <div class="two-col"><div class="field"><label for="up-genre">Genre</label><input type="text" id="up-genre" list="genre-list" value="Electronic"><datalist id="genre-list">${GENRES.map((g) => `<option value="${esc(g)}">`).join("")}</datalist></div>
    <div class="field"><label for="up-vis">Visibility</label><select id="up-vis"><option value="public">Public — listed on this instance</option><option value="private">Private — saved, not listed</option></select></div></div>
    <div class="field"><label for="up-desc">Description</label><textarea id="up-desc" rows="3" maxlength="600" placeholder="What is this song? Where did it come from?"></textarea></div>
    <div class="field"><label for="up-tags">Tags</label><input type="text" id="up-tags" maxlength="200" placeholder="night drive, bedroom pop, first take"><div class="hint">Comma-separated. Tags power search.</div></div>
    <div class="field"><label for="up-hue">Cover colour</label><div class="hue-row"><span class="hue-prev" id="up-hue-prev">${coverSVG({ hue: 262, title: "Your cover", id: 4242 })}</span><input type="range" id="up-hue" min="0" max="360" value="262" style="flex:1" aria-label="Cover colour"></div></div>
    <div style="display:flex;gap:12px;margin-top:26px;flex-wrap:wrap;align-items:center"><button class="pill pill-accent" id="up-submit" type="submit">Publish</button>
    <button class="pill pill-light" type="button" data-nav="home">Cancel</button></div>
    <p class="small" style="margin-top:14px;color:var(--danger)" id="up-error" role="alert"></p></form>`;
}

function aboutView() {
  return `<h1 class="headline">How dotter works</h1><p class="sec-sub" style="max-width:680px">One open app for listening <em>and</em> publishing. Everything runs on the machine you point it at — there is no dotter-the-company in the middle.</p>
  <div class="about-grid">
    <div class="about-card"><h3>No ads, by architecture</h3><p>There is no ad code to switch on: no audio ads, no sponsored rows, no trackers phoning home. The page loads zero third-party resources.</p></div>
    <div class="about-card"><h3>100% open source</h3><p>MIT-licensed, dependency-free Python + vanilla web. Read it, fork it, run your own instance for your friends, band or classroom.</p></div>
    <div class="about-card"><h3>For artists first</h3><p>Upload and you are published: song page, stats, comments, playlists and search, instantly. Your file is served as-is (lossless originals stay lossless).</p></div>
    <div class="about-card"><h3>Run it yourself</h3><p style="margin-bottom:10px">Two commands, no install step:</p><p><code>git clone &lt;this repo&gt;</code><br><code>python3 server.py</code></p><p style="margin-top:10px">Then open <code>http://localhost:8000</code>. Data lives in <code>data/dotter.db</code>, uploads in <code>uploads/</code>.</p></div>
    <div class="about-card"><h3>What is demo content?</h3><p>The eight built-in tracks are synthesised in code by <code>scripts/generate_demo_audio.py</code> — original audio this repo has every right to ship. Everything else here is whatever listeners publish on this instance.</p></div>
    <div class="about-card"><h3>Honest roadmap</h3><p>Accounts, mobile apps, offline sync and artist payouts are <em>not</em> in this MVP — they are listed as future work in the project docs rather than faked in the UI.</p></div>
  </div>
  <div style="margin-top:26px;display:flex;gap:12px;flex-wrap:wrap"><button class="pill pill-accent" data-action="play-any">${ICON.play} Play Something</button><button class="pill pill-light" data-nav="upload">Publish a Song</button></div>`;
}

/* -------------------------------------------------------------- routing */
async function render(scrollTop) {
  const v = $("#view");
  $$(".nav-item").forEach((b) => b.classList.toggle("is-active", b.dataset.nav === state.view));
  $$("[data-action='lib-go']").forEach((b) => b.classList.toggle("is-active", state.view === "library" && b.dataset.tab === state.libTab));
  v.innerHTML = skeletons();
  let html = "";
  try {
    if (state.view === "home") html = homeView();
    else if (state.view === "browse") html = browseView();
    else if (state.view === "radio") html = radioView();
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
    ? state.playlists.slice(0, 10).map((p) =>
      `<button class="side-pl" data-action="open-playlist" data-id="${p.id}"><span class="pl-art">${coverSVG(p)}</span><span style="min-width:0"><strong>${esc(p.name)}</strong><span>Playlist · ${p.track_count} songs</span></span></button>`).join("")
    : '<p class="side-empty">Playlists you create will show up here.</p>';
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
  $("#queue-count").textContent = state.queue.length ? state.queue.length + " songs" : "";
  list.innerHTML = state.queue.length ? state.queue.map((id, i) => {
    const t = trackById(id);
    if (!t) return "";
    return `<li class="queue-item${i === state.qIndex ? " is-current" : ""}">
      <button class="queue-jump" data-action="queue-jump" data-index="${i}">
        <span class="art">${coverSVG(t)}</span>
        <span class="qt"><b>${esc(t.title)}</b><span>${esc(t.artist_name)}</span></span></button>
      <button class="icon-btn" data-action="queue-remove" data-index="${i}" aria-label="Remove from queue">${ICON.x}</button></li>`;
  }).join("") : '<li class="muted" style="padding:10px">Queue is empty. Press play anywhere.</li>';
}

/* -------------------------------------------------------------- modals */
function openModal(html) {
  $("#modal-root").innerHTML = `<div class="modal-backdrop" data-action="close-modal"><div class="modal" role="dialog" aria-modal="true" onclick="event.stopPropagation()">${html}</div></div>`;
  const first = $("#modal-root input, #modal-root button");
  if (first) first.focus();
}
function closeModal() { $("#modal-root").innerHTML = ""; }
function createPlaylistModal(trackId) {
  openModal(`<h3>Create Playlist</h3><p class="muted small">Give it a name — you can add songs straight away.</p>
    <form id="create-playlist-form" data-track-id="${trackId || ""}">
    <div class="field"><label for="pl-name">Name *</label><input type="text" id="pl-name" maxlength="120" placeholder="e.g. Sunday reset"></div>
    <div class="field"><label for="pl-desc">Description</label><input type="text" id="pl-desc" maxlength="300" placeholder="Optional"></div>
    <p id="pl-error" style="color:var(--danger);font-size:13px"></p>
    <div style="display:flex;gap:10px;margin-top:20px"><button class="pill pill-accent" type="submit">Create</button>
    <button class="pill pill-light" type="button" data-action="close-modal">Cancel</button></div></form>`);
}
function addToPlaylistModal(trackId) {
  const t = trackById(trackId);
  let h = `<h3>Add to Playlist</h3><p class="muted small">${t ? esc(t.title) + " · " + esc(t.artist_name) : ""}</p>`;
  h += state.playlists.length ? state.playlists.map((p) =>
    `<button class="playlist-pick" data-action="pick-playlist" data-pid="${p.id}" data-tid="${trackId}"><span class="art">${coverSVG(p)}</span><span><strong>${esc(p.name)}</strong><div class="small muted">${p.track_count} songs</div></span></button>`).join("")
    : '<p class="muted" style="margin-top:10px">No playlists yet — create the first one below.</p>';
  h += `<form id="create-playlist-form" data-track-id="${trackId}" style="margin-top:16px;border-top:1px solid var(--hairline);padding-top:14px">
    <div class="field" style="margin-top:0"><label for="pl-name">Or create a new playlist</label><input type="text" id="pl-name" maxlength="120" placeholder="Playlist name"></div>
    <p id="pl-error" style="color:var(--danger);font-size:13px"></p>
    <div style="margin-top:14px"><button class="pill pill-accent btn-sm" type="submit">Create and Add</button></div></form>`;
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
  hue.addEventListener("input", () => { huePrev.innerHTML = coverSVG({ hue: Number(hue.value), title: "Your cover", id: 4242 }); });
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
      prev.innerHTML = `<strong>${esc(f.name)}</strong> <span class="muted small">(${(f.size / 1024 / 1024).toFixed(2)} MB)</span>
        <div style="margin-top:8px"><audio controls preload="metadata" src="${dataUrl}" style="width:100%"></audio></div>`;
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
    toast(t && t.reposted ? "Reposted." : "Repost removed.");
    render(false);
  } catch (e) { toast(e.message, true); }
}
async function toggleFollow(id) {
  try {
    const d = await api("/api/artists/" + id + "/follow", { method: "POST", body: "{}" });
    const a = artistById(id);
    if (a && d.artist) { a.following = d.artist.following; a.followers = d.artist.followers; }
    toast(d.artist && d.artist.following ? "Following — new songs will surface here." : "Unfollowed.");
    render(false);
  } catch (e) { toast(e.message, true); }
}

document.addEventListener("click", (e) => {
  const actEl = e.target.closest("[data-action]");
  const navEl = e.target.closest("[data-nav]");
  if (actEl) {
    const a = actEl.dataset.action, id = actEl.dataset.id;
    if (a === "play") { playContext((actEl.dataset.list || "").split(",").filter(Boolean), id); return; }
    if (a === "shuffle-play") { const ids = (actEl.dataset.list || "").split(",").filter(Boolean); playContext(ids, ids[Math.floor(Math.random() * ids.length)]); return; }
    if (a === "play-any") { const s = state.tracks.slice().sort(() => Math.random() - 0.5); playContext(s.map((t) => t.id), s[0] && s[0].id); return; }
    if (a === "play-genre") {
      const ids = state.tracks.filter((t) => t.genre === actEl.dataset.genre).sort(() => Math.random() - 0.5).map((t) => t.id);
      playContext(ids, ids[0]);
      return;
    }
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
    if (a === "lib-go") { state.libTab = actEl.dataset.tab; navigate("library", {}); return; }
    if (a === "lib-tab") { state.libTab = actEl.dataset.tab; render(false); return; }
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
    if (a === "genre") { state.genre = actEl.dataset.genre; if (state.view !== "home") navigate("home", {}); else render(false); return; }
    if (a === "seek-to") { audio.currentTime = Number(actEl.dataset.sec || 0); playAudio().catch(() => {}); return; }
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
  if (navEl) {
    if (navEl.tagName === "A") e.preventDefault();
    navigate(navEl.dataset.nav, {});
    return;
  }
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
      toast(tid ? "Playlist created and song added." : "Playlist created.");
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
      toast("Published — your song is live on this instance.");
      navigate("track", { id: d.track.id });
    } catch (err) {
      errEl.textContent = err.message;
      btn.disabled = false; btn.textContent = "Publish";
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
  toast(state.repeat === 0 ? "Repeat off" : state.repeat === 1 ? "Repeat all" : "Repeat this song");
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
$("#queue-close").addEventListener("click", () => { $("#queue-drawer").hidden = true; $("#queue-btn").classList.remove("is-on"); });
$("#queue-clear").addEventListener("click", () => {
  state.queue = state.currentId ? [state.currentId] : [];
  state.qIndex = state.currentId ? 0 : -1;
  renderQueue();
});
$("#airplay-btn").addEventListener("click", () => toast("AirPlay needs a paired speaker — downloads work on every device."));
$("#lyrics-btn").addEventListener("click", (e) => {
  const p = $("#lyrics-panel");
  p.hidden = !p.hidden;
  e.currentTarget.setAttribute("aria-pressed", String(!p.hidden));
  e.currentTarget.classList.toggle("is-on", !p.hidden);
  if (!p.hidden) updateLyrics();
});
$("#lyrics-close").addEventListener("click", () => { $("#lyrics-panel").hidden = true; $("#lyrics-btn").classList.remove("is-on"); });
const seek = $("#seek");
seek.addEventListener("input", () => { state.scrubbing = true; paintRange(seek); });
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
  if (!state.scrubbing && audio.duration) {
    seek.value = Math.floor((audio.currentTime / audio.duration) * seek.max);
    paintRange(seek);
    $("#time-cur").textContent = fmtTime(audio.currentTime);
  }
  highlightLyrics();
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
$("#back-btn").addEventListener("click", () => window.history.back());
$("#fwd-btn").addEventListener("click", () => window.history.forward());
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
