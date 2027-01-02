// Draws the cards. With a group's private link (#g.key) it also asks who you are, shows who is at each group table, and sends you
// straight to it. A computer or television can say that it is the big screen instead: it has no name, and shows only the games that have one.
// Without a group's link it is the plain public page and never talks to the server.
import { markOf, roomOf } from "./room.js";
{
  const $ = (id) => document.getElementById(id);
  const make = (tag, className, text) => {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text) el.textContent = text;
    return el;
  };
  const chinese = (text) => /[\u3400-\u9fff]/.test(text);
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem("jgl-" + k)); } catch { return null; } },
    set(k, v) { try { v === null ? localStorage.removeItem("jgl-" + k) : localStorage.setItem("jgl-" + k, JSON.stringify(v)); } catch {} },
  };
  const COLORS = ["#8a1a27", "#17507d", "#2c5a24", "#4b2a5e", "#0e4351", "#7a3d0c", "#5b1f4a"];
  const colorOf = (id) => COLORS[(id - 1) % COLORS.length];
  // 大明 and 大文 differ in the last character, Ann and Ben in the first
  const initial = (name) => { const c = [...name]; return chinese(name) ? c.at(-1) : (c[0] || "?").toUpperCase(); };
  const dot = (person) => { const el = make("span", "dot", initial(person.name)); el.style.setProperty("--who", colorOf(person.id)); el.setAttribute("aria-hidden", "true"); return el; };

  /* ---- the cards ---- */
  const cards = new Map(); // game -> the parts that change
  const all = GAMES.map((game) => {
    const item = make("li"), card = make("article", "card"), body = make("div", "body");
    card.style.setProperty("--color", game.color);
    card.style.setProperty("--button", game.button);
    const cover = make("img");
    cover.src = game.cover; cover.alt = game.alt; cover.width = 1200; cover.height = 750;
    const title = make("h2"), link = make("a", "", game.name);
    link.href = game.link;
    if (chinese(game.name)) title.lang = "zh-HK";
    title.append(link);
    const foot = make("div", "foot"), there = make("p", "there"), play = make("span", "play", "Play");
    there.hidden = true;
    play.setAttribute("aria-hidden", "true"); // the whole card is the link
    const players = make("p", "players", game.players); foot.append(players, play);
    if (game.pass) link.addEventListener("click", (e) => { if (!key || !me || me.screen || (reached && !makers.includes(me.id)) || e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); goIn(game); });
    body.append(title, ...(game.also ? [make("p", "also", game.also)] : []), make("p", "pitch", game.pitch), there, foot);
    card.append(cover, body);
    if (game.note) card.append(make("p", "note", game.note));
    item.append(card);
    cards.set(game, { item, link, there, play, players, shown: "" });
    return item;
  });
  const row = () => $("games").replaceChildren(...all.filter((item, i) => !GAMES[i].onlyFor || (mark && GAMES[i].onlyFor.includes(mark)))); // a card for certain groups is not on the page anywhere else

  /* ---- the group ---- */
  const TAGLINE = $("tagline").textContent;
  const SCREEN = { id: 0, name: "", screen: true };
  // Every group this device has been in, and who it is there: { key: { title, id, name, screen } }
  const mine = () => { const all = store.get("mine"); return all && typeof all === "object" ? all : {}; };
  const KEY = /^#g\.([a-z0-9]{12})$/;
  const phone = matchMedia("(hover: none) and (pointer: coarse)").matches;
  // me: { id, name }, or SCREEN for a big screen, which is nobody: no person has the number 0
  let key = null, title = "", open = true, me = null, makers = [], people = [], tables = {}, rooms = {}, mark = "", choosing = false, timer = 0, reached = false, failed = 0, touched = Date.now();
  // How often to ask who is there. All the games share one daily allowance at Cloudflare, so a page that is only lying open, or that gets no answer, asks less and less.
  const wait = () => failed ? Math.min(4000 * 2 ** (failed - 1), 120000) : Date.now() - touched > 300000 ? 60000 : 10000;
  const groupLink = () => `${location.origin}${location.pathname}#g.${key}`;

  function api(path, options = {}) {
    return fetch("/api/" + path, { cache: "no-store", ...options, headers: { "X-Group": key } });
  }
  function draw() {
    const asking = !!key && reached && (!me || choosing), screen = !!me?.screen;
    // a television may show its address bar to the whole room, so the key goes once this device remembers it
    if (screen && location.hash && store.get("group") === key) history.replaceState(null, "", location.pathname);
    $("who").hidden = !asking;
    $("games").hidden = asking || (!!key && !me && !$("says").textContent);
    document.body.classList.toggle("big", screen && !asking);
    const others = Object.entries(mine()).filter(([k]) => k !== key), several = others.length > 0 && !screen;
    const whose = !!key && !!title && !several; // someone new sees whose page this is
    $("tagline").textContent = whose ? title : TAGLINE;
    $("tagline").classList.toggle("whose", whose);
    $("tagline").hidden = !!me && !(asking && whose);
    drawGroups(several || (screen && asking && others.length) ? others : []);
    $("how").hidden = !screen || asking;
    $("me").hidden = !me || asking;
    $("toScreen").hidden = !me || asking || screen;
    document.body.classList.toggle("in", !!me && !asking);
    $("share").hidden = !me || asking || screen;
    $("whose").textContent = title || "your group";
    $("admin").hidden = !store.get("admin") || screen;
    if (screen) $("me").replaceChildren($("isScreen").querySelector("svg").cloneNode(true), make("span", "", "Big screen 大螢幕"), make("small", "", "Change"));
    else if (me) $("me").replaceChildren(dot(me), make("span", "", me.name), make("small", "", "Not you?"));
    if (asking) drawPeople();
    for (const [game, parts] of cards) drawCard(game, parts);
  }
  // Only for somebody who is in more than one group
  let drawn = "";
  function drawGroups(others) {
    const all = others.length ? [...(key ? [[key, { title }]] : []), ...others].sort(([a], [b]) => a < b ? -1 : 1) : [], now = JSON.stringify([key, all]);
    $("groups").hidden = !all.length;
    if (drawn === now) return;
    drawn = now;
    $("groups").replaceChildren(...all.map(([k, g]) => {
      const b = make("button", "", g.title || "Your group");
      if (k === key) b.setAttribute("aria-current", "true");
      b.addEventListener("click", () => { if (k === key) return; history.replaceState(null, "", `${location.pathname}#g.${k}`); enter(k); });
      return b;
    }));
  }
  function drawPeople() {
    $("people").replaceChildren(...people.map((p) => {
      const b = make("button", "", p.name);
      b.style.setProperty("--who", colorOf(p.id));
      b.addEventListener("click", () => choose(p));
      return b;
    }));
    $("typed").hidden = !open;
    $("listed").hidden = open;
    $("nameLabel").textContent = people.length ? "Not on the list? Type your name" : "Type your name";
    $("leave").hidden = !me;
  }
  function drawCard(game, { item, link, there: line, play, players, shown }) {
    const room = game.ownRoom ? rooms[game.table] : key, mine = me && game.table && room, big = !!me?.screen;
    const asMe = mine && !big ? game.groupLink(room, me, phone) : game.onlyFor && me && !big ? game.groupLink(key, me, phone) : null, asScreen = mine && game.screenLink ? game.screenLink(room) : null;
    item.hidden = big && !game.screenLink;
    link.href = asMe ?? asScreen ?? game.link;
    const now = mine ? tables[game.table] : null, there = now?.people ?? [], playing = now?.phase === "play";
    const back = !big && playing && now.seated.includes(me?.id); // a match with a seat of mine in it
    const screen = now?.screen; // only for a game that is played on a big screen: whether it is open
    const join = big && !game.table && game.join; // no group room there: say how the phones get in
    const ready = !!game.ready && !!key && !!me && !big && makers.includes(me.id);
    const state = JSON.stringify([!!mine, big, there, playing, back, screen, ready]);
    if (shown === state) return;
    cards.get(game).shown = state;
    const names = there.map((p) => !big && p.m === me.id ? "you" : p.name || "a friend").join(", ");
    line.textContent = join || [screen && game.words.screen, names && `${playing ? game.words.playing : screen === false ? game.words.noScreen : game.words.here}: ${names}`, back && !there.some((p) => p.m === me.id) && game.words.kept].filter(Boolean).join(". ");
    line.hidden = !line.textContent;
    players.textContent = ready ? game.ready : game.players;
    play.textContent = game.go ?? (big ? "Open" : back ? "Return" : !there.length && !screen ? "Play" : there.length < game.seats && (phone || screen === undefined) ? "Join" : screen === false ? "Play" : "Open");
  }
  // E-cards open as the person chosen here. The pass is fetched at the tap, because it works once and only for a few minutes. Without one, it is the plain link.
  let going = false;
  async function goIn(game) {
    if (going) return; going = true; const { play } = cards.get(game), label = play.textContent; play.textContent = "Opening…"; let to = game.link;
    try { const r = await api("card", { method: "POST", body: JSON.stringify({ id: me.id }), signal: AbortSignal.timeout(6000) }), d = r.ok ? await r.json() : null; if (d?.pass) to = game.pass(d.pass); } catch {}
    going = false; play.textContent = label; location.assign(to);
  }
  function choose(person) {
    me = person.screen ? SCREEN : { id: person.id, name: person.name }; choosing = false;
    store.set("me", { key, ...me }); // kept beside the list below for older versions of this page
    store.set("mine", { ...mine(), [key]: { title, ...me } });
    $("whoSays").textContent = ""; $("name").value = "";
    draw(); scrollTo(0, 0); refresh();
  }
  function leave(message = "") {
    const left = mine(); delete left[key];
    store.set("group", null); store.set("me", null); store.set("mine", Object.keys(left).length ? left : null);
    key = me = null; title = ""; open = true; people = []; makers = []; tables = {}; rooms = {}; mark = ""; choosing = reached = false; row();
    if (location.hash) history.replaceState(null, "", location.pathname);
    $("says").textContent = message; $("says").hidden = !message;
    clearTimeout(timer); draw();
  }
  // Names once, then only who is at the tables. It rests while the page is out of sight.
  async function refresh() {
    clearTimeout(timer);
    if (!key || document.hidden) return;
    const asked = key;
    try {
      const r = await api(reached && me ? "tables" : "group");
      if (key !== asked) return;
      if (r.status === 404) return leave("This group link no longer works. Ask your friends for a new one. You can still play the games below.");
      if (!r.ok) throw r.status;
      const d = await r.json();
      if (d.people) { people = d.people; makers = d.makers ?? []; reached = true; title = d.name ?? ""; open = d.open !== false; store.set("group", key); const p = me && people.find((q) => q.id === me.id); if (me && !p && !me.screen) { me = null; const left = mine(); delete left[key]; store.set("mine", left); } else if (p) me = { id: p.id, name: p.name }; if (me) store.set("mine", { ...mine(), [key]: { title, ...me } }); }
      tables = d.tables; failed = 0;
      $("says").textContent = ""; $("says").hidden = true;
    } catch {
      if (key !== asked) return;
      failed++;
      if (!me) { $("says").textContent = "Your group could not be reached. Trying again…"; $("says").hidden = false; }
      tables = {};
    }
    draw();
    if (me || !reached) timer = setTimeout(refresh, wait());
  }
  function arrive() {
    const from = location.hash.match(KEY)?.[1] ?? store.get("group");
    if (from && from !== key) enter(from); else if (!from) draw();
  }
  function enter(to) {
    const before = store.get("me"), saved = mine()[to] ?? (before?.key === to ? before : null);
    key = to; title = saved?.title ?? ""; open = true; people = []; makers = []; tables = {}; rooms = {}; mark = ""; reached = false; choosing = false; failed = 0; row();
    $("whoSays").textContent = $("says").textContent = ""; $("says").hidden = true;
    for (const game of GAMES) if (game.ownRoom) roomOf(game.table, to).then((room) => { if (key === to) { rooms[game.table] = room; draw(); } }, () => {}); // without it, the card is the ordinary link
    if (GAMES.some((game) => game.onlyFor)) markOf(to).then((m) => { if (key === to) { mark = m; row(); draw(); } }, () => {});
    me = !saved ? null : saved.screen ? SCREEN : { id: saved.id, name: saved.name };
    draw(); refresh();
  }
  async function share(button, link, text) {
    const label = button.textContent;
    try {
      if (text && navigator.share && matchMedia("(pointer: coarse)").matches) return await navigator.share({ title: "J Games Library", text, url: link });
      await navigator.clipboard.writeText(link);
      button.textContent = "Link copied";
    } catch (e) {
      if (e?.name === "AbortError") return;
      button.textContent = link;
      return;
    }
    setTimeout(() => { button.textContent = label; }, 1800);
  }

  $("me").addEventListener("click", () => { choosing = true; reached = true; draw(); api("group").then((r) => r.ok ? r.json() : null).then((d) => { if (d) { people = d.people; draw(); } }).catch(() => {}); scrollTo(0, 0); });
  for (const id of ["isScreen", "toScreen"]) $(id).addEventListener("click", () => choose(SCREEN)); // on the name page, and beside the name afterwards
  $("leave").addEventListener("click", () => leave());
  $("typed").addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = $("name").value.trim();
    if (!name) { $("whoSays").textContent = "Type a name first."; return $("name").focus(); }
    $("whoSays").textContent = "Joining…";
    try {
      const r = await api("group", { method: "POST", body: JSON.stringify({ name }) }), d = await r.json();
      if (!r.ok) throw r.status;
      people = d.people; choose(d.person);
    } catch (e) { $("whoSays").textContent = e === 400 ? "That name can’t be added. Try another, or pick one from the list." : "That didn’t go through. Please try again."; }
  });
  $("shareGroup").addEventListener("click", (e) => share(e.currentTarget, groupLink(), "一齊玩！Tap to play together."));
  $("sharePublic").addEventListener("click", (e) => share(e.currentTarget, `${location.origin}${location.pathname}`));
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { touched = Date.now(); refresh(); } });
  for (const what of ["pointerdown", "keydown", "scroll"]) addEventListener(what, () => { const rested = Date.now() - touched > 300000; touched = Date.now(); if (rested) refresh(); }, { passive: true });
  addEventListener("pageshow", (e) => { if (e.persisted) refresh(); });
  addEventListener("hashchange", arrive);
  row(); arrive();
}
