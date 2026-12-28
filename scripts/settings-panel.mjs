/** The window for what is shown, how large, and in which colours. A change is seen at once. It is dressed like ARC's own. */
import { ID, setting, esc, icon } from "./shared.mjs";
import { SETTINGS, TABS } from "./settings.mjs";
import * as arrangements from "./arrangements.mjs";
import { DEEDS } from "./deeds.mjs";
import { page as pictures, packNow, changed, browse } from "./own-pictures.mjs";

const tableNow = () => setting("table") ?? {},
  isHeld = key => tableNow()[key] !== undefined,
  mine = () => Object.entries(SETTINGS).filter(([, s]) => !s.world || game.user.isGM);

const plain = text =>
  String(text)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f'’]/g, "");
/** The panels whose size and depth are set under Look. */
const SIZED = {
  restOpacity: "arc-bar",
  barSize: "arc-bar",
  partySize: "arc-party",
  stripSize: "arc-strip",
  look: "arc-bar"
};
/** Few and short: all of them side by side. */
const SHORT = 34;
function control(key, id, { type, choices, range }) {
  const attrs = `data-key="${key}"`;
  if (type === Boolean) return `<input type="checkbox" class="arc-switch" role="switch" id="${id}" ${attrs}>`;
  if (range)
    return `<span class="arc-range"><input type="range" id="${id}" ${attrs} min="${range[0]}" max="${range[1]}" step="${range[2]}"><output></output></span>`;
  const all = Object.entries(choices);
  if (all.length < 4 && Object.values(choices).join("").length <= SHORT)
    return `<span class="arc-pick" role="radiogroup" aria-labelledby="${id}-name">${all
      .map(([v, l]) => `<label><input type="radio" name="${id}" value="${v}" ${attrs}><span>${esc(l)}</span></label>`)
      .join("")}</span>`;
  return `<select id="${id}" ${attrs}>${all.map(([v, l]) => `<option value="${v}">${esc(l)}</option>`).join("")}</select>`;
}

const Base = foundry.applications.api.ApplicationV2;
export class SettingsPanel extends Base {
  static DEFAULT_OPTIONS = {
    id: "arc-bar-settings",
    classes: ["arc-bar-settings"],
    window: { title: "ARC – UI settings", icon: "fa-solid fa-sliders", resizable: true },
    position: { width: 860, height: 700 }
  };
  static open() {
    const now = foundry.applications.instances?.get("arc-bar-settings");
    if (!now) return new SettingsPanel().render(true);
    now.bringToFront();
    return now;
  }
  static redraw() {
    foundry.applications.instances?.get("arc-bar-settings")?.render();
  }
  /** A setting changed, here or on the bar. */
  static sync() {
    foundry.applications.instances?.get("arc-bar-settings")?.sync();
  }
  tab = "look";
  query = "";
  onlyChanged = false;

  async _renderHTML() {
    const root = document.createElement("div");
    root.className = "arc-panel arc-sided";
    root.innerHTML = `<header>
        <label class="arc-find">${icon("magnifying-glass")}<input type="search" data-find placeholder="Search every setting" aria-label="Search" value="${esc(this.query)}"></label>
        <label class="arc-only"><input type="checkbox" data-only ${this.onlyChanged ? "checked" : ""}> Only what I changed</label>
      </header>
      <nav role="tablist">${Object.entries(TABS)
        .map(
          ([id, [name, i]]) =>
            `<button type="button" role="tab" data-tab="${id}" title="${name}">${icon(i)}<span>${name}</span><b></b></button>`
        )
        .join("")}</nav>
      <main>${Object.keys(TABS)
        .map(id => this.page(id))
        .join("")}<p class="arc-none" hidden>Nothing found.</p></main>
      <footer><button type="button" data-do="rules" title="Automation, rules, movement and the mouse">${icon("scale-balanced")} Rules and automation</button><button type="button" data-do="bug" title="Tell the author what went wrong, on GitHub">${icon("bug")} Report a bug</button><span class="arc-pending">Changes are kept at once</span><button type="button" data-do="defaults">${icon("rotate-left")} Everything as it came</button></footer>`;
    root.addEventListener("click", e => this.click(e));
    root.addEventListener("input", e => this.input(e));
    root.addEventListener("change", e => this.change(e));
    root.addEventListener("pointerover", e => this.point(e.target.closest("[data-shows]")?.dataset.shows));
    root.addEventListener("pointerleave", () => this.point());
    this.root = root;
    this.sync();
    this.filter();
    return root;
  }
  _replaceHTML(result, content) {
    const { scrollTop = 0 } = content.querySelector("main") ?? {};
    content.replaceChildren(result);
    result.querySelector("main").scrollTop = scrollTop;
  }
  _onClose(options) {
    super._onClose?.(options);
    this.point();
  }
  /** The panel that a setting is about lights up on the screen. */
  point(id) {
    if (id === this.pointed) return;
    document.getElementById(this.pointed)?.classList.remove("arc-shown");
    document.getElementById(id)?.classList.add("arc-shown");
    this.pointed = id;
  }

  page(tab) {
    const [name, , about] = TABS[tab],
      own = { kept: () => this.arrangements(), pictures: () => this.pictures() }[tab];
    return `<section role="tabpanel" data-page="${tab}" ${own ? `data-text="${esc(plain(`${name} ${about}`))}"` : ""}><h2>${name}</h2><p class="hint">${about}</p>${own ? `<div class="arc-group">${own()}</div>` : this.groups(tab)}</section>`;
  }
  groups(tab) {
    const list = mine().filter(([, s]) => s.tab === tab);
    return [...new Set(list.map(([, s]) => s.group))]
      .map(
        g =>
          `<div class="arc-group"><h3>${g}</h3>${list
            .filter(([, s]) => s.group === g)
            .map(([k, s]) => this.row(k, s))
            .join("")}</div>`
      )
      .join("");
  }
  pictures() {
    const held = isHeld("pack"),
      gm = game.user.isGM;
    return pictures({
      deeds: DEEDS,
      off: held && !gm,
      lock: gm
        ? `<button type="button" class="arc-lock" data-hold="pack" aria-pressed="${held}">${icon(held ? "lock" : "lock-open")} The same for the whole table</button>`
        : held
          ? "<em>Decided by the GM</em>"
          : ""
    });
  }
  arrangements() {
    const gm = game.user.isGM;
    const names = Object.keys(arrangements.arrangements());
    return `<p>Keeps the style, sizes, rows, weapon sets and red bars as they are now, on this computer.</p>
      <div class="arc-arranged">${
        names
          .map(
            name =>
              `<div><button type="button" data-arrange="${esc(name)}">${icon("table-columns")} ${esc(name)}</button>${gm ? `<button type="button" data-everyone="${esc(name)}" title="Every player gets it once" aria-label="Give ${esc(name)} to every player">${icon("users")}</button>` : ""}<button type="button" data-file="${esc(name)}" title="Save as a file" aria-label="Save ${esc(name)} as a file">${icon("file-export")}</button><button type="button" data-forget="${esc(name)}" aria-label="Delete ${esc(name)}">${icon("trash")}</button></div>`
          )
          .join("") || "<p>None yet.</p>"
      }<div><input type="text" maxlength="40" placeholder="Name" aria-label="Name for this arrangement"><button type="button" data-do="keep">${icon("floppy-disk")} Keep</button></div>
      <label class="arc-from-file">${icon("file-import")} From a file <input type="file" accept=".json,application/json" data-import></label></div>`;
  }
  row(key, { name, hint = "", tab, group, table, world, needs, type, choices, range }) {
    const id = `arc-bar-${key}`,
      shows = SIZED[key] ?? TABS[tab][3],
      lock =
        table && game.user.isGM
          ? `<button type="button" class="arc-lock" data-hold="${key}" aria-label="The same for the whole table"></button>`
          : "<span></span>";
    return `<div class="arc-row ${needs ? "under" : ""}" data-row="${key}" ${shows ? `data-shows="${shows}"` : ""} data-text="${esc(plain(`${name} ${hint} ${group} ${TABS[tab][0]} ${Object.values(choices ?? {}).join(" ")}`))}">
      <label for="${id}" id="${id}-name"><strong>${esc(name)}<em data-whose="${world ? "" : key}">${world ? "For the whole table" : ""}</em></strong>${hint ? `<small>${esc(hint)}</small>` : ""}</label>
      <button type="button" class="arc-undo" data-reset="${key}" aria-label="${esc(name)}: as it came" title="As it came">${icon("rotate-left")}</button>${lock}${control(key, id, { type, choices, range })}</div>`;
  }

  /** What the window shows is what counts now. Nothing is drawn again: the place and the focus stay. */
  sync() {
    if (!this.root) return;
    const gm = game.user.isGM,
      apart = new Set();
    for (const el of this.root.querySelectorAll("[data-key]")) {
      const { key } = el.dataset,
        { needs, tab, unit = "", default: comes } = SETTINGS[key],
        value = setting(key),
        shut = (isHeld(key) && !gm) || (!!needs && [false, "never"].includes(setting(needs)));
      if (el.type === "checkbox") el.checked = value;
      else if (el.type === "radio") el.checked = el.value === value;
      else el.value = value;
      if (el.type === "range") el.nextElementSibling.textContent = `${value}${unit}`;
      el.disabled = shut;
      const row = el.closest(".arc-row");
      row.classList.toggle("shut", shut);
      row.classList.toggle("changed", value !== comes);
      if (value !== comes) apart.add(tab);
    }
    for (const el of this.root.querySelectorAll('[data-whose]:not([data-whose=""])'))
      el.textContent = isHeld(el.dataset.whose) ? (gm ? "For the whole table" : "Decided by the GM") : "";
    for (const b of this.root.querySelectorAll("[data-hold]:not([data-hold=pack])")) {
      const held = isHeld(b.dataset.hold);
      b.setAttribute("aria-pressed", String(held));
      b.title = held ? "Let each person choose again" : "The same for the whole table: nobody else can change it";
      b.innerHTML = icon(held ? "lock" : "lock-open");
    }
    for (const b of this.root.querySelectorAll("[data-tab]")) {
      b.classList.toggle("has-changes", apart.has(b.dataset.tab));
      b.title = `${TABS[b.dataset.tab][0]}${apart.has(b.dataset.tab) ? ": you changed something here" : ""}`;
    }
  }
  /** Searching looks through every tab at once. */
  filter() {
    const words = plain(this.query).split(/\s+/).filter(Boolean),
      looking = words.length > 0 || this.onlyChanged,
      fits = el => words.every(w => el.dataset.text.includes(w));
    let any = false;
    for (const page of this.root.querySelectorAll("[data-page]")) {
      const tab = page.dataset.page,
        rows = [...page.querySelectorAll(".arc-row")];
      for (const row of rows) row.hidden = !fits(row) || (this.onlyChanged && !row.classList.contains("changed"));
      const found =
        rows.filter(row => !row.hidden).length || Number(!!page.dataset.text && !this.onlyChanged && fits(page));
      if (rows.length)
        for (const group of page.querySelectorAll(".arc-group"))
          group.hidden = !group.querySelector(".arc-row:not([hidden])");
      page.hidden = looking ? !found : tab !== this.tab;
      any ||= !page.hidden;
      const b = this.root.querySelector(`[data-tab="${tab}"]`),
        active = !looking && tab === this.tab;
      b.classList.toggle("active", active);
      b.setAttribute("aria-selected", String(active));
      b.querySelector("b").textContent = looking ? found || "" : "";
    }
    this.root.classList.toggle("looking", looking);
    this.root.querySelector(".arc-none").hidden = any;
  }

  /** While a size moves. */
  input({ target }) {
    const { key } = target.dataset;
    if ("find" in target.dataset) {
      this.query = target.value;
      return this.filter();
    }
    if (key && target.type === "range")
      target.nextElementSibling.textContent = `${target.value}${SETTINGS[key].unit ?? ""}`;
  }
  /** A choice of this person, or the whole table's when the GM made it that. Nobody's own choice is written over. */
  async write(key, value) {
    if (!isHeld(key)) await game.settings.set(ID, key, value);
    else if (game.user.isGM) await game.settings.set(ID, "table", { ...tableNow(), [key]: value });
  }
  async draw({ pack, spot }, value) {
    const [group, id, axis] = pack ? pack.split(".") : ["cursors", ...spot.split(".")],
      next = changed(
        packNow(),
        group,
        id,
        group === "deeds" ? value : axis ? { [axis]: Number(value) } : { image: value }
      );
    if (value && !axis && !(group === "deeds" ? next.deeds[id] : next.cursors[id]))
      return void ui.notifications.warn("Only a picture from Foundry's own folders: png, webp, svg, jpg, gif or avif.");
    await this.write("pack", next);
    this.render();
  }
  async import(file) {
    const found = arrangements.fromText(await file.text());
    if (!found) return void ui.notifications.warn("This file holds no arrangement of the bar.");
    await arrangements.keep(found.name, found.data);
    this.render();
  }
  async change({ target }) {
    const { key, pack, spot } = target.dataset;
    if ("only" in target.dataset) {
      this.onlyChanged = target.checked;
      return this.filter();
    }
    if (pack || spot) return this.draw(target.dataset, target.value);
    if (target.files?.[0]) return this.import(target.files[0]);
    if (!key) return;
    const s = SETTINGS[key],
      value = s.type === Boolean ? target.checked : s.range ? Number(target.value) : target.value;
    await this.write(key, value);
    this.sync();
  }
  async click(event) {
    const b = event.target.closest("button");
    if (!b) return;
    const { tab, arrange, forget, hold, file, everyone, reset, browse: from } = b.dataset;
    if (tab) return this.go(tab);
    if (reset) {
      await this.write(reset, SETTINGS[reset].default);
      return this.sync();
    }
    if (hold) return this.hold(hold);
    if (from) {
      const field = this.root.querySelector(`[data-pack="${from}"]`);
      return void browse(field.value, path => this.draw({ pack: from }, path));
    }
    if (file) return foundry.utils.saveDataToFile(arrangements.toText(file), "application/json", `${file}.json`);
    if (arrange) await arrangements.apply(arrange);
    else if (forget) await arrangements.drop(forget);
    else if (everyone) {
      await arrangements.forEveryone(everyone);
      ui.notifications.info(`Every player gets "${everyone}": who is here now, and the others when they join.`);
    } else await this[b.dataset.do]?.();
    this.render();
  }
  /** Another page, and the search is over. */
  go(tab) {
    Object.assign(this, { tab, query: "", onlyChanged: false });
    this.root.querySelector("[data-find]").value = "";
    this.root.querySelector("[data-only]").checked = false;
    this.root.querySelector("main").scrollTop = 0;
    this.filter();
  }
  rules = () => game.modules.get("arc-core")?.api?.settings?.();
  bug = () => game.modules.get("arc-core")?.api?.bugReport?.();
  /** The value shown becomes everyone's, or each has their own again. The window is drawn again by the setting. */
  async hold(key) {
    const { [key]: held, ...rest } = tableNow();
    await game.settings.set(ID, "table", held === undefined ? { ...rest, [key]: setting(key) } : rest);
  }
  async keep() {
    const name = this.root.querySelector(".arc-arranged input").value.trim();
    if (!name) return void ui.notifications.warn("Give this arrangement a name first.");
    await arrangements.keep(name);
  }
  /** What this person can change. The red bars too; arrangements that were kept stay. */
  async defaults() {
    const sure = await foundry.applications.api.DialogV2.confirm({
      window: { title: "Everything as it came" },
      content: "<p>Every setting in this window goes back to how it came. Your arrangements and your pictures stay.</p>"
    });
    if (!sure) return;
    for (const [key, s] of mine().filter(([k]) => !isHeld(k)))
      if (game.settings.get(ID, key) !== s.default) await game.settings.set(ID, key, s.default);
    await game.settings.set(ID, "split", {});
  }
}
