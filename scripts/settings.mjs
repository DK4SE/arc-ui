/** Every setting, as data. The window in settings-panel.mjs is drawn from this list. */
import { ID } from "./shared.mjs";
import { THEMES, applyTheme } from "./themes.mjs";

const WHEN = { always: "Always", combat: "In combat", never: "Never" };
/** `world`: the GM's. The rest is each person's own; with `table`, the GM can decide it for everyone. `needs`: nothing without that one. */
export const SETTINGS = {
  theme: {
    tab: "look",
    group: "Colours and style",
    table: true,
    name: "Colours",
    hint: "Of the bar, and of ARC's labels on the map.",
    choices: Object.fromEntries(Object.entries(THEMES).map(([id, { name }]) => [id, name])),
    default: "black"
  },
  look: {
    tab: "look",
    group: "Colours and style",
    name: "Style",
    hint: "Carved: what is left this turn, movement and spell slots stand above the bar. Plain: one simple panel.",
    choices: { carved: "Carved", plain: "Plain" },
    default: "carved"
  },
  icons: {
    tab: "look",
    group: "Colours and style",
    name: "Icons of the common actions",
    choices: { simple: "Simple", painted: "Painted" },
    default: "simple"
  },
  faces: {
    tab: "look",
    group: "Colours and style",
    name: "Pictures of the creatures",
    hint: "On the bar, in the party and in the turn order.",
    choices: { actor: "Their portraits", token: "Their tokens" },
    default: "actor"
  },
  flash: {
    tab: "look",
    group: "Colours and style",
    name: "Portraits light up with damage and healing",
    hint: "Red and green, for a moment. Never for a creature whose health you do not see.",
    type: Boolean,
    default: true
  },
  restOpacity: {
    tab: "look",
    group: "While the mouse is away",
    name: "How solid the bar is while the mouse is away",
    hint: "It is always solid on the creature's turn, while you aim, and when a death save is due. 100%: it never fades.",
    range: [20, 100, 5],
    unit: "%",
    default: 60
  },
  restOthers: {
    tab: "look",
    group: "While the mouse is away",
    name: "How solid the party and the turn order are while the mouse is away",
    range: [20, 100, 5],
    unit: "%",
    default: 100
  },
  autoSize: {
    tab: "look",
    group: "Size",
    name: "Follow the size of the window",
    hint: "Larger on a large screen, smaller on a small one. The sizes below still count.",
    type: Boolean,
    default: false
  },
  barSize: {
    tab: "look",
    group: "Size",
    name: "Action bar",
    range: [60, 150, 5],
    unit: "%",
    default: 100
  },
  partySize: {
    tab: "look",
    group: "Size",
    name: "Party",
    range: [60, 150, 5],
    unit: "%",
    default: 100
  },
  stripSize: {
    tab: "look",
    group: "Size",
    name: "Turn order",
    range: [60, 150, 5],
    unit: "%",
    default: 100
  },
  show: {
    tab: "bar",
    group: "What it shows",
    name: "Action bar",
    type: Boolean,
    default: true
  },
  quickCast: {
    tab: "bar",
    group: "What it shows",
    table: true,
    name: "Choose the spell level on the bar",
    hint: "Casts without dnd5e's window. Off: the window opens for every spell.",
    type: Boolean,
    default: true
  },
  npcDeeds: {
    tab: "bar",
    group: "What it shows",
    name: "Common actions for monsters and other NPCs",
    hint: "Dodge, Ready, Hide, Help and the rest, as characters have them. Off: more room for their own actions. The keys still work.",
    type: Boolean,
    default: true
  },
  unprepared: {
    tab: "bar",
    group: "What it shows",
    name: "Spells that are not prepared",
    hint: "In the tab of the class, without colour. The book beside the spell slots does the same.",
    type: Boolean,
    default: false
  },
  wholeTips: {
    tab: "bar",
    group: "What it shows",
    name: "The whole description under the mouse",
    hint: "Off: a few words, and the rest with Alt.",
    type: Boolean,
    default: false
  },
  setCount: {
    tab: "bar",
    group: "Weapons",
    table: true,
    name: "Weapon sets",
    hint: "How many each creature has on its bar. With fewer, the ones left out are kept, and come back with a larger number.",
    range: [2, 6, 1],
    default: 2
  },
  columns: {
    tab: "bar",
    group: "Its shape",
    name: "Buttons in a row",
    range: [8, 24, 1],
    default: 15
  },
  rows: {
    tab: "bar",
    group: "Its shape",
    name: "Rows",
    range: [1, 4, 1],
    default: 2
  },
  locked: {
    tab: "bar",
    group: "Its shape",
    table: true,
    name: "Lock the buttons in their places",
    hint: "The lock beside the bar does the same.",
    type: Boolean,
    default: false
  },
  hideHotbar: {
    tab: "bar",
    group: "Its shape",
    name: "Hide Foundry's macro bar while the bar shows",
    hint: "Off: both, one above the other.",
    type: Boolean,
    default: true
  },
  party: {
    tab: "party",
    group: "The portraits",
    name: "Party portraits",
    hint: "Click selects, right-click opens a menu, Shift and right-click targets. While you aim a spell, a click chooses that creature.",
    choices: { ...WHEN, peace: "Outside combat" },
    default: "always"
  },
  partySide: {
    tab: "party",
    group: "The portraits",
    needs: "party",
    name: "Side of the screen",
    choices: { left: "Left", right: "Right" },
    default: "left"
  },
  partyMore: {
    tab: "party",
    group: "The portraits",
    needs: "party",
    name: "Armor Class and Concentration on the party portraits",
    hint: "The rest is in the tooltip: passive Perception, Speed and conditions.",
    type: Boolean,
    default: true
  },
  deathSaves: {
    tab: "party",
    group: "The portraits",
    needs: "party",
    world: true,
    name: "Players see each other's death saves",
    hint: "On the portraits. The rolls in the chat follow Foundry's own choice.",
    type: Boolean,
    default: true
  },
  partyWho: {
    tab: "party",
    group: "Who is there",
    needs: "party",
    world: true,
    name: "Who belongs to it",
    hint: "The GM drags the portraits into order.",
    choices: {
      auto: "The primary party, and players' characters on the scene",
      assigned: "The character each player chose",
      primary: "Only dnd5e's primary party",
      owned: "Everything on the scene that a player owns"
    },
    default: "auto"
  },
  partyHere: {
    tab: "party",
    group: "Who is there",
    needs: "party",
    name: "Only the characters of players who are here now",
    type: Boolean,
    default: false
  },
  companions: {
    tab: "party",
    group: "Who is there",
    needs: "party",
    name: "Summoned creatures and companions under their owner",
    type: Boolean,
    default: true
  },
  strip: {
    tab: "turns",
    group: "The row at the top",
    name: "Turn order at the top",
    hint: "Click selects and looks, right-click opens a menu, Shift and right-click targets. The GM drags a portrait to change its Initiative.",
    choices: { combat: "In combat", never: "Never" },
    default: "combat"
  },
  sides: {
    tab: "turns",
    group: "The row at the top",
    needs: "strip",
    name: "Colours of the sides",
    hint: "By player: each character in the colour of whoever plays it. The rest by side: green for allies, yellow for neutral, red for enemies.",
    choices: { none: "None", sides: "By side", players: "By player" },
    default: "sides"
  },
  foeInitiative: {
    tab: "turns",
    group: "The row at the top",
    needs: "strip",
    world: true,
    name: "Players see the Initiative of monsters",
    type: Boolean,
    default: true
  },
  stripBefore: {
    tab: "turns",
    group: "The row at the top",
    needs: "strip",
    world: true,
    name: "Players see the turn order before the fight begins",
    type: Boolean,
    default: false
  },
  stripDead: {
    tab: "turns",
    group: "The row at the top",
    needs: "strip",
    world: true,
    name: "The defeated in the turn order",
    choices: {
      show: "Stay, crossed out",
      gm: "Only the GM sees them",
      hide: "Leave it",
      out: "Monsters leave the combat"
    },
    default: "show"
  },
  camera: {
    tab: "turns",
    group: "When a turn begins",
    name: "The view goes to whoever acts now",
    hint: "Never to a creature you do not see.",
    choices: { all: "Every turn", mine: "Only my creatures", never: "Never" },
    default: "mine"
  },
  autoSelect: {
    tab: "turns",
    group: "When a turn begins",
    name: "Select whoever acts now",
    hint: "A player only ever selects their own creatures.",
    choices: { never: "Never", mine: "My creatures", npcs: "GM: the monsters", all: "GM: everyone" },
    default: "never"
  },
  rollWindow: {
    tab: "play",
    group: "Rolls",
    table: true,
    name: "A window of its own for the rolls that are asked for",
    hint: "A large die for the saves and checks that the GM asks for. Off: dnd5e's card and window, as always.",
    type: Boolean,
    default: true
  },
  initiative: {
    tab: "play",
    group: "On the creatures",
    name: "Initiative above the tokens",
    hint: "A number above each creature in the fight. Players see a monster's only when they may see it in the turn order.",
    choices: { never: "Never", start: "As the fight begins", fight: "The whole fight" },
    default: "start"
  },
  words: {
    tab: "words",
    group: "How they look",
    name: "Words under the creatures",
    hint: "What was rolled and what came of it: hits and misses, saves, checks, Initiative, Reactions, who follows whom. The numbers for Hit Points are Foundry's own, and have a setting there.",
    type: Boolean,
    default: true
  },
  wordSize: {
    tab: "words",
    group: "How they look",
    needs: "words",
    name: "Size",
    range: [60, 160, 10],
    unit: "%",
    default: 100
  },
  wordTime: {
    tab: "words",
    group: "How they look",
    needs: "words",
    name: "How long each one stays",
    range: [1, 6, 0.5],
    unit: " s",
    default: 2.5
  },
  wordWay: {
    tab: "words",
    group: "How they look",
    needs: "words",
    name: "Where they go",
    hint: "Foundry's own numbers for damage rise from the middle. Below the feet they do not meet.",
    choices: { down: "Down from the feet", up: "Up from the head" },
    default: "down"
  },
  wordDice: {
    tab: "words",
    group: "How they look",
    needs: "words",
    name: "The die and its total",
    hint: "Off: only the outcome. A plain hit then has no word, the damage says it.",
    type: Boolean,
    default: true
  },
  wordAttacks: {
    tab: "words",
    group: "What they tell",
    needs: "words",
    name: "Attacks",
    hint: "The total, a miss, a critical hit, Advantage and Disadvantage.",
    type: Boolean,
    default: true
  },
  wordSaves: {
    tab: "words",
    group: "What they tell",
    needs: "words",
    name: "Saving throws",
    hint: "Theirs against a spell, death saves and Concentration.",
    type: Boolean,
    default: true
  },
  wordChecks: {
    tab: "words",
    group: "What they tell",
    needs: "words",
    name: "Checks",
    hint: "Skills, tools and abilities, hiding and searching. With the outcome for whoever may know the DC.",
    type: Boolean,
    default: true
  },
  wordInitiative: {
    tab: "words",
    group: "What they tell",
    needs: "words",
    name: "Initiative",
    type: Boolean,
    default: true
  },
  wordDefence: {
    tab: "words",
    group: "What they tell",
    needs: "words",
    name: "Cover and resistance",
    type: Boolean,
    default: true
  },
  wordReactions: {
    tab: "words",
    group: "What they tell",
    needs: "words",
    name: "Reactions",
    hint: "The name of what was used: Shield, Counterspell.",
    type: Boolean,
    default: true
  },
  wordDamage: {
    tab: "words",
    group: "What they tell",
    needs: "words",
    name: "Extra damage",
    hint: "What a rule adds, such as Sneak Attack.",
    type: Boolean,
    default: true
  },
  wordEffects: {
    tab: "words",
    group: "What they tell",
    needs: "words",
    name: "Effects",
    hint: "What begins and ends, who is freed, moved or not affected.",
    type: Boolean,
    default: true
  },
  wordSupplies: {
    tab: "words",
    group: "What they tell",
    needs: "words",
    name: "What is spent and regained",
    hint: "Uses, spell slots, Heroic Inspiration, levels of Exhaustion. Only on creatures whose sheet you may see.",
    type: Boolean,
    default: true
  },
  wordMoves: {
    tab: "words",
    group: "What they tell",
    needs: "words",
    name: "Moving",
    hint: "Climbing, jumping, following.",
    type: Boolean,
    default: true
  },
  wordRefusals: {
    tab: "words",
    group: "What they tell",
    needs: "words",
    name: "What cannot be done, and why",
    hint: "Out of range, no way there. The notice at the top stays.",
    type: Boolean,
    default: true
  },
  enemyHealth: {
    tab: "play",
    group: "On the creatures",
    world: true,
    name: "What players see of a monster's health",
    choices: {
      none: "Nothing",
      state: "Only when it is Bloodied",
      tiers: "In words: Unhurt, Hurt, Bloodied, Critical",
      bar: "A health bar",
      numbers: "A health bar with the numbers"
    },
    default: "state"
  },
  plate: {
    tab: "play",
    group: "On the creatures",
    name: "Name plate of the creature under the mouse",
    hint: "Its name, health and conditions at the top. Players see only what they may know.",
    type: Boolean,
    default: false
  },
  cameraWalk: {
    tab: "play",
    group: "Moving and hiding",
    name: "The view goes along with the token you move",
    type: Boolean,
    default: false
  },
  smooth: {
    tab: "play",
    group: "Moving and hiding",
    name: "Tokens set off and arrive gently",
    hint: "Faster over the first half square and slower over the last. Only on your screen.",
    type: Boolean,
    default: false
  },
  watchers: {
    tab: "play",
    group: "Moving and hiding",
    name: "Show where the enemies can look while you hide",
    hint: "And with the mouse on Hide. Red: sees you where you stand. Yellow: does not. Only enemies you see; walls count, light does not.",
    type: Boolean,
    default: false
  },
  cursors: {
    tab: "play",
    group: "The screen",
    name: "Drawn cursors",
    hint: "An arrow and a hand everywhere, and over the map one for walking, a melee attack, a ranged one, a spell, out of range, and what is not possible.",
    type: Boolean,
    default: true
  },
  hideCalendar: {
    tab: "play",
    group: "The screen",
    name: "Hide the calendar in combat",
    hint: "dnd5e's, Calendaria and Simple Timekeeping. It comes back when the fight ends.",
    type: Boolean,
    default: false
  }
};
/** Name, icon, what it is about, and the panel on the screen that it changes. */
export const TABS = {
  look: ["Look", "palette", "Colours, style and sizes. You see each change at once."],
  bar: ["Action bar", "table-cells", "The bar at the bottom, and what stands on it.", "arc-bar"],
  party: ["Party", "users", "The portraits at the side of the screen.", "arc-party"],
  turns: ["Turn order", "list-ol", "The row at the top while a fight goes on.", "arc-strip"],
  play: ["Rolls and map", "map", "What you see on the map, and the window for rolls."],
  words: ["Words", "comment-dots", "Short words on the map, beside the creature they are about."],
  pictures: ["Pictures", "image", "Your own pictures for the common actions and the cursors."],
  kept: ["Arrangements", "table-columns", "Several looks of the bar, kept by name."]
};
/** Kept, but not in the list: they have their own controls. */
const HIDDEN = {
  /** What the GM decided for everyone: { key: value }. */
  table: { type: Object, default: {}, world: true },
  /** By name: arrangements.mjs. */
  arrangements: { type: Object, default: {} },
  folded: { type: Boolean, default: false },
  partyFolded: { type: Boolean, default: false },
  /** The ids of the party, as the GM dragged them. */
  partyOrder: { type: Array, default: [], world: true },
  /** Pictures and cursors of one's own: own-pictures.mjs. */
  pack: { type: Object, default: {} },
  /** The arrangement a player starts with, { stamp, data }, and the last one this computer took. */
  start: { type: Object, default: {}, world: true },
  started: { type: String, default: "" },
  /** Columns of the common actions and of the items: rods.mjs. */
  split: { type: Object, default: {} },
  /** The tab each creature was left on: bar.mjs. */
  tabs: { type: Object, default: {} }
};
const typeOf = s => s.type ?? (s.range ? Number : String);

export function registerSettings(changed, Panel) {
  const onChange = () => {
    applyTheme();
    changed();
    Panel.sync();
  };
  for (const [key, s] of Object.entries({ ...SETTINGS, ...HIDDEN }))
    game.settings.register(ID, key, {
      name: s.name ?? key,
      scope: s.world ? "world" : "client",
      config: false,
      type: typeOf(s),
      default: s.default,
      ...(s.choices ? { choices: s.choices } : {}),
      onChange: key === "table" ? () => (onChange(), Panel.redraw()) : onChange
    });
  game.settings.registerMenu(ID, "panel", {
    name: "Settings",
    label: "Open settings",
    hint: "The bar, the party, the turn order and the map: what is shown, and how.",
    icon: "fa-solid fa-sliders",
    type: Panel,
    restricted: false
  });
}
