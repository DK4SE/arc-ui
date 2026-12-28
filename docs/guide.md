<img src="../assets/strip.webp" alt="" width="100%">

<p align="center"><a href="../README.md">Home</a> · <b>Guide</b> · <a href="development.md">How it is made</a> · <a href="https://github.com/DK4SE/arc-core/tree/main/docs">Documents of ARC – CORE</a></p>

# Guide to ARC – UI

**On this page:** [The action bar](#the-action-bar) · [Keys](#keys) · [Rolls that somebody asks for](#rolls-that-somebody-asks-for) · [On the map](#on-the-map) · [Party and turn order](#party-and-turn-order) · [Settings](#settings) · [For other modules](#for-other-modules)

<picture><source media="(prefers-color-scheme: dark)" srcset="../assets/screen-dark.svg"><img src="../assets/screen-light.svg" alt="The parts of the screen, numbered" width="100%"></picture>

## The action bar

|                                    |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Common**                         | Fills itself: what everyone can do, then weapons, features and spells, then items                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| The two red bars                   | Drag one to give more room to one side. The arrow keys move it too. Double-click: by itself. The wheel moves along a part with more than fits                                                                                                                                                                                                                                                                                                                                                                          |
| **Class**, **Items**, **Passives** | Everything of the creature, by kind. The first has the name of its class. A click on a passive feature opens it                                                                                                                                                                                                                                                                                                                                                                                                        |
| **Custom**                         | Your own bar. Drag buttons onto its tab, items from the sheet, or macros. Drag one off to remove it. Each creature keeps its own, and so does each form of a druid                                                                                                                                                                                                                                                                                                                                                     |
| Click a spell                      | A drawer with every level, what is left of each, and which Concentration would end. It offers the ritual outside combat                                                                                                                                                                                                                                                                                                                                                                                                |
| The marks on a spell               | **C**: it needs Concentration. **+**: a higher slot will do too, and you have one. **I** to **IX**: the lowest slot that pays for it. The shape in the corner is what it costs: Action, Bonus Action or Reaction                                                                                                                                                                                                                                                                                                       |
| Right-click a button               | Choose the level, use dnd5e's window, use it without automation, add to or take off the bar, open the item. The GM also opens ARC's rules for it                                                                                                                                                                                                                                                                                                                                                                       |
| Weapon sets                        | Two at first, and up to six: **+** in their panel, or the settings. What is in hand is large, the others are small above it: click one, or the round arrows, to change. Click a weapon in hand to attack with it: at the creature you have targeted, or at the one you click next. A weapon for two hands fills both places, with **2H**. Drop a weapon or a shield in a set to hold it. One that leaves the sheet has its place again when it comes back. The small gear, or a right-click, opens them all to arrange |
| Knock out                          | The fist on the portrait. While it is on, your melee attacks leave a creature Unconscious instead of killing it                                                                                                                                                                                                                                                                                                                                                                                                        |
| Common actions                     | Dash, Disengage, Dodge, Ready, Hide, Search, Help, Unarmed Strike, Improvised Weapon, Escape and Climb. What is no use now is dim. Monsters have them too, unless the settings say otherwise. Ready can watch a doorway with a bow. Help and the two attacks ask for their target on the map; the same button again puts them away                                                                                                                                                                                     |
| Torches and lamps                  | Among the items, with how many are left. Click to light one: a torch or a candle comes out of the inventory. It gets an orange edge and a flame, and the mouse says how long it burns. Again puts it out. Hitting somebody with it is in the right-click menu, while Shift is held                                                                                                                                                                                                                                     |
| Summoned weapons                   | What a spell puts in your hand, such as Flame Blade, is a set of its own with a violet edge. It goes when the spell ends                                                                                                                                                                                                                                                                                                                                                                                               |
| Hide                               | With the mouse on it, and while you hide, the map shows where the enemies you see can look. Red: sees you where you stand. Yellow: does not. Walls count, light does not                                                                                                                                                                                                                                                                                                                                               |
| Ammunition                         | The number on a bow is what is left. Click it to shoot something else, or drop the ammunition on the weapon                                                                                                                                                                                                                                                                                                                                                                                                            |
| The mouse on a button              | Name, cost, range, duration, damage, what enchants it, and why it cannot be used now, such as no free hand. Hold Alt for the whole card, T or middle click to pin it. Above the bar, what it would spend lights up                                                                                                                                                                                                                                                                                                     |
| Action, Bonus Action, Reaction     | What is left this turn. Click one to show only what costs it                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Above the bar                      | Click a spell level to show its spells, again for all of them. The book shows the spells that are not prepared. The resources of the class are beside them                                                                                                                                                                                                                                                                                                                                                             |
| The glass                          | Looks in every tab                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Portrait                           | Sheet, Heroic Inspiration, death saves. Click the hit points to damage or heal: type -7 or +5 and press Enter. The gear has the conditions, the settings, and copies of the Custom tab by name                                                                                                                                                                                                                                                                                                                         |
| Icons above the bar                | Effects, Concentration first. Right-click ends one                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| d20                                | Checks, saves, skills, Concentration and Initiative, with the spell save DC and the passive values. The GM also asks the players for a roll here                                                                                                                                                                                                                                                                                                                                                                       |
| End Turn                           | The ring and the number are the movement left. Out of a fight it is **Rest**                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Beside the bar                     | Lock the buttons, more or fewer rows. The red button before the tabs folds the bar away                                                                                                                                                                                                                                                                                                                                                                                                                                |

The bar fades a little while the mouse is away, and comes back under it. It stays solid on the creature's turn, while you aim, and when a death save is due. How much it fades is in the settings; 100% switches it off.

## Keys

| Shift and  |                                                                       |
| ---------- | --------------------------------------------------------------------- |
| 1 to 0     | The first ten buttons                                                 |
| R, G, O, Y | Dash, Disengage, Dodge, Ready                                         |
| I, L, H    | Hide, Search, Help                                                    |
| U, J, K    | Unarmed Strike, Improvised Weapon, Escape                             |
| X, Z       | The next weapon set, the one before                                   |
| P          | Light a torch, or put it out                                          |
| V          | Show or hide the bar. The other keys go on working while it is hidden |

End Turn, raising your hand and the first twelve places of the Custom tab have no key at first. Change them all in **Configure Controls**.

## Rolls that somebody asks for

When the GM asks for a save, a skill or an ability check, each player gets a window with a large die: the bonus of the sheet, the Difficulty Class when the table shows it, Advantage or Disadvantage, and room for a bonus such as 1d4. The GM asks with the **d20** on the bar, or with dnd5e's own request cards. dnd5e does the rolling, and its card stays in the chat. The same window opens for the saves of ARC when its settings let the players roll. It can be switched off.

For a **skill**, outside a fight, the window can **ask for help**: from an ally on the map who is proficient in it (Advantage), or who knows Guidance and is not concentrating (+1d4). The helper's player says yes or no. The Concentration of Guidance is not started; the table keeps track of it.

When a check fails and you may see the goal, **Bardic Inspiration** and the like are offered, as in the rest of ARC.

## On the map

<p align="center"><img src="../assets/words.jpg" alt="Words above creatures: Advantage, Sneak Attack, a critical hit, a failed save, a spent slot" width="100%"></p>
<p align="center"><sub>Words above whoever they are about. The way and the menu belong to ARC – CORE</sub></p>

<p align="center"><img src="../assets/cursors.jpg" alt="The cursors: walk, melee, ranged, spell, aim, out of range, not possible, arrow and hand" width="100%"></p>

Under each creature a word says what just happened to it: `27 Critical!`, `Half cover +2`, `8 Failed save`, `17 Athletics: success`, `Exhaustion 2`, `−1 level 3 slot`. Green is good for that creature, red is bad. Hit points and conditions are written by Foundry and dnd5e, so they are not said twice. What a creature spends is only shown to whoever may see its sheet. The numbers for Hit Points need Foundry's own setting for scrolling text; the words do not.

The cursor is an arrow and a hand of its own everywhere. Over the map it shows what a click would do: walk, a melee attack, a ranged one, a spell, out of range, or not possible.

While another player has to answer, a line at the top says whom the table waits for, and an hourglass is on their portrait.

**Initiative** stands above each token for a few seconds as the fight begins. The settings can keep it there for the whole fight, with whoever acts now in yellow, or leave it out. A monster's is only shown to players who may see it in the turn order.

In the settings, off at first: whoever acts now is selected, and tokens set off and arrive gently.

## Party and turn order

Click a portrait to select the token and look at it. While a spell waits for a target, a click on a portrait chooses that creature. The wheel moves along the turn order.

- **Party**: Armor Class, a **C** for Concentration, and the rest in the tooltip. Summoned creatures and companions stand below their owner. Right-click opens a menu: target, look, ping, sheet, raise your hand. For the GM also Heroic Inspiration. Shift and right-click targets at once. The GM drags the portraits into order and decides who belongs. The small button above folds them away.
- **Turn order**: right-click opens a menu: target, look, ping, sheet, Initiative. For the GM also: give the turn, change or roll the Initiative again, hide, defeated, remove. The GM drags a portrait to change its Initiative, and goes back or on by a turn or a round. The number of the round opens Foundry's tracker. Shift and right-click targets at once.
- **Colours of the sides**: a line around each portrait and a foot below it. Green for allies, yellow for neutral, red for enemies; or each character in the colour of its player; or none. The tooltip says the side too.
- **The view** goes to whoever acts now, if you can see them: every turn, only your creatures, or never.

Players see the health of the party. What they see of a monster is the GM's choice: nothing, only when it is Bloodied, words (Unhurt, Hurt, Bloodied, Critical), a bar, or a bar with the numbers. A portrait lights up red or green when its creature is hurt or healed.

## Settings

The gear on the bar, or **Game Settings → ARC – UI**.

<p align="center"><img src="../assets/settings.jpg" alt="The settings: pages at the side, a search, and a mark on what was changed" width="80%"></p>

A change is seen and kept at once. With the mouse on a setting, the panel it is about lights up on the screen.

- **Search** looks through every page. **Only what I changed** shows what is not as it came; an orange dot marks those pages, and the round arrow takes one setting back.
- **Look:** black or white, the style, the icons, the sizes, and how much the panels fade.
- **Action bar:** what it shows, how many weapon sets, and its shape.
- **Party** and **Turn order:** who and what is shown, the colours of the sides, and what happens when a turn begins. The view that follows the turn goes only to your own creatures at first.
- **Words:** what the words on the map tell, each kind with a switch, how large they are, how long they stay, and whether they go down or up.
- **Rolls and map:** the window for rolls, the Initiative on the creatures, the cursors. Where the enemies can look while you hide is off at first.
- **Pictures:** what each common action and each cursor looks like now, and your own picture instead, from Foundry's folders.
- **Arrangements** keep the style, sizes, rows and red bars by name. They can be saved as a file, and the GM can give one to every player.
- With the **lock**, the GM decides for the whole table: the colours, the window for rolls, the spell level on the bar, the number of weapon sets, and whether buttons can be moved.

## For other modules

Buttons on the bar and marks on the portraits, without touching this module:

```js
Hooks.once("ready", () => {
  game.modules.get("arc-ui")?.api.register("my-module", {
    buttons: ({ actor, token }) => [
      { id: "wave", name: "Wave", img: "icons/svg/sun.svg", cost: "bonus", run: () => console.log(actor.name) }
    ],
    marks: ({ actor }) => (actor.flags["my-module"]?.tired ? [{ img: "icons/svg/sleep.svg", label: "Tired" }] : [])
  });
});
```

`tab` can be `features` (the first tab, and the default), `spells`, `items` or `passives`; `cost` `action`, `bonus` or `reaction`. `hint`, `badge` and `off` are optional. `api.refresh()` draws again, `api.unregister(id)` takes everything of it away. Such a button can be dragged to Custom like any other.
