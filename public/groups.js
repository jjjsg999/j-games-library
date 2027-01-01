// The owner's page: every group, its link, and who is in it. It opens with a private link, /groups#my.<key>, and this device then remembers it,
// so that the library shows "My groups" at the foot of its page.
const $ = (id) => document.getElementById(id);
const make = (tag, className, text) => { const el = document.createElement(tag); if (className) el.className = className; if (text) el.textContent = text; return el; };
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem("jgl-" + k)); } catch { return null; } },
  set(k, v) { try { v === null ? localStorage.removeItem("jgl-" + k) : localStorage.setItem("jgl-" + k, JSON.stringify(v)); } catch {} },
};
const COLORS = ["#8a1a27", "#17507d", "#2c5a24", "#4b2a5e", "#0e4351", "#7a3d0c", "#5b1f4a"]; // the same colours as on the library's page
const WRONG = {
  title: "Give the group a name.", names: "Type at least one name.", name: "That name can’t be added. A group has room for 30 names.",
  full: "You have 20 groups, which is the most there can be.", none: "That group could not be found.", cards: "The e-cards did not take that. Their list may be full, or they did not answer. Nothing was changed.",
};
const wrong = (e) => WRONG[e?.message] ?? "That didn’t go through. Please try again.";

let admin = null, groups = [], changing = "", fresh = "", sure = "", unsure = 0, noted = {};

async function api(body) {
  const r = await fetch("/api/groups", { method: body ? "POST" : "GET", cache: "no-store", headers: { "X-Admin": admin }, ...(body && { body: JSON.stringify(body) }) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(d.error), { status: r.status });
  groups = d.groups;
  const mine = store.get("mine"); // this device's own groups are called the same on the library's page
  if (mine) { for (const g of groups) if (mine[g.key]) mine[g.key].title = g.name; store.set("mine", mine); }
  return d;
}

// "Everyone types their own name" or "Only the names you list"
let radios = 0;
function whoCanJoin(open, changed) {
  const box = make("fieldset"), name = "who" + ++radios;
  box.append(make("legend", "", "Who can join"));
  for (const [value, label, more] of [[true, "Everyone types their own name", "For friends. You send the link, they do the rest."], [false, "Only the names you list", "For family. Nobody can add a name."]]) {
    const row = make("label", "opt"), input = make("input"), text = make("span", "", label);
    input.type = "radio"; input.name = name; input.checked = value === open;
    input.addEventListener("change", () => changed(value));
    row.append(input, text, make("small", "", more));
    box.append(row);
  }
  return box;
}

function draw() {
  $("list").replaceChildren(...groups.map(drawGroup));
  $("list").hidden = !groups.length;
  const here = [store.get("group"), ...Object.keys(store.get("mine") ?? {})].find((k) => typeof k === "string" && !groups.some((g) => g.key === k));
  $("found").hidden = !here;
  $("found").dataset.key = here ?? "";
}
function drawGroup(g) {
  const box = make("section", g.key === fresh ? "new" : ""), says = make("p", "says"), link = `${location.origin}/#g.${g.key}`;
  says.setAttribute("role", "status");
  const run = async (body) => { try { await api({ key: g.key, ...body }); draw(); } catch (e) { says.textContent = wrong(e); } };
  box.append(make("h2", "", g.name || "Group"), make("p", "mode", g.closed ? "Closed. Its link does not work." : g.open ? "Everyone types their own name" : "Only the names you list"));
  if (g.people.length) {
    const chips = make("ul", "chips");
    for (const p of g.people) {
      const li = make("li", "", p.name), id = g.key + p.id, x = make("button", sure === id ? "sure" : "", sure === id ? "Remove" : "×");
      li.style.setProperty("--who", COLORS[(p.id - 1) % COLORS.length]);
      x.setAttribute("aria-label", sure === id ? `Yes, remove ${p.name}` : `Remove ${p.name}`);
      x.addEventListener("click", () => { // twice, so that a slip of the thumb removes nobody
        clearTimeout(unsure);
        if (sure === id) { sure = ""; return run({ do: "remove", id: p.id }); }
        sure = id; unsure = setTimeout(() => { sure = ""; draw(); }, 4000); draw();
      });
      li.append(x);
      chips.append(li);
    }
    box.append(chips);
  } else box.append(make("p", "empty", "Nobody yet. Send them the link."));

  const row = make("div", "row"), copy = make("button", "go", "Copy link"), change = make("button", "plain", changing === g.key ? "Done" : "Change");
  copy.hidden = g.closed;
  copy.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(link); copy.textContent = "Link copied"; setTimeout(() => { copy.textContent = "Copy link"; }, 1800); }
    catch { says.textContent = link; }
  });
  change.setAttribute("aria-expanded", String(changing === g.key));
  change.addEventListener("click", () => { changing = changing === g.key ? "" : g.key; draw(); });
  row.append(copy, change);
  box.append(row);
  if (changing === g.key) box.append(drawPanel(g, run));
  box.append(says);
  return box;
}
function drawPanel(g, run) {
  const panel = make("div", "panel");
  const line = (label, button, max, value, done) => {
    const form = make("form"), id = "f" + ++radios, l = make("label", "head", label), input = make("input"), go = make("button", "go", button), both = make("div", "line");
    l.htmlFor = input.id = id; input.maxLength = max; input.value = value; input.autocomplete = "off";
    both.append(input, go); form.append(l, both);
    form.addEventListener("submit", (e) => { e.preventDefault(); done(input.value.trim()); });
    return form;
  };
  panel.append(
    line("Add a name", "Add", 12, "", (person) => person && run({ do: "add", person })),
    whoCanJoin(g.open, (open) => run({ do: "change", open })),
    line("Name of the group", "Save", 24, g.name, (name) => run({ do: "change", name })),
  );
  if (g.people.length) { // who opens E-cards from this library without a private link, and under which name
    const box = make("div", "cardnames");
    box.append(make("h3", "", "E-cards 製作賀卡"), make("p", "", "Give a person the name that stands on their cards, and E-cards opens as that person from this library, with no private link. Anyone with this group’s link can choose any of these names."));
    for (const p of g.people) {
      const id = g.key + p.id, form = line(p.name, "Save", 40, g.cards?.[p.id] ?? "", async (name) => {
        if (name === (g.cards?.[p.id] ?? "")) return;
        try { const d = await api({ do: "card", key: g.key, id: p.id, name }); noted = { [id]: !d.card.name ? "Taken away. Their private link, if they have one, still works." : d.card.known ? `Saved. ${d.card.name} was already on your card makers list.` : `Saved. ${d.card.name} is new on your card makers list. If they were already there under another name, type that name here instead.` }; draw(); }
        catch (e) { form.querySelector(".says").textContent = wrong(e); }
      }), says = make("p", "says", noted[id]);
      says.setAttribute("role", "status"); form.querySelector("input").placeholder = "No name yet"; form.append(says); box.append(form);
    }
    panel.append(box);
  }
  const shut = make("button", "plain", g.closed ? "Open this group again" : "Close this group");
  let asked = false;
  shut.addEventListener("click", () => {
    if (!g.closed && !asked) { asked = true; shut.textContent = "Close it? Its link stops working until you open it again. Tap again to close."; shut.style.textAlign = "left"; return; }
    run({ do: "change", closed: !g.closed });
  });
  panel.append(shut);
  return panel;
}

/* ---- a new group ---- */
let open = true;
$("newWho").append(whoCanJoin(true, (value) => { open = value; $("newNames").hidden = open; }));
$("create").addEventListener("submit", async (e) => {
  e.preventDefault();
  const says = e.currentTarget.querySelector(".says"), go = e.currentTarget.querySelector(".go");
  says.textContent = ""; go.disabled = true;
  try {
    const d = await api({ do: "create", name: $("newName").value, open, names: open ? [] : $("names").value.split(/[,，、;；\n]/) });
    fresh = d.key; $("newName").value = $("names").value = ""; draw();
    document.querySelector("section.new")?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  } catch (e) { says.textContent = wrong(e); }
  go.disabled = false;
});
$("adopt").addEventListener("submit", async (e) => {
  e.preventDefault();
  const says = e.currentTarget.querySelector(".says");
  try { const d = await api({ do: "adopt", key: $("found").dataset.key, name: $("foundName").value }); fresh = d.key; says.textContent = $("foundName").value = ""; draw(); }
  catch (e) { says.textContent = wrong(e); }
});
$("forget").addEventListener("click", () => { store.set("admin", null); location.replace("./"); });

async function start() {
  admin = location.hash.match(/^#my\.([a-z0-9]{26})$/)?.[1] ?? store.get("admin");
  if (!admin) { $("top").textContent = ""; $("wrong").textContent = "This page opens with its owner’s private link."; return; }
  try {
    await api();
    store.set("admin", admin);
    $("wrong").textContent = ""; $("all").hidden = $("forget").hidden = false;
    draw();
  } catch (e) {
    $("all").hidden = true;
    if (e.status === 403) { if (store.get("admin") === admin) store.set("admin", null); $("top").textContent = ""; $("wrong").textContent = "This link does not open My groups. Check that all of it was copied."; }
    else { $("wrong").textContent = "Your groups could not be reached. Trying again…"; setTimeout(start, 4000); }
  }
}
addEventListener("hashchange", start);
start();
