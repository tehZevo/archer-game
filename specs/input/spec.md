# Input

Ten actions are bindable, all from the keyboard and mirrored on touch controls:

| action | default key | |
|---|---|---|
| Main Attack | Z | the Z slot's active skill |
| Rush Toss | Q | |
| Rising Arrows | W | |
| Crystal Tide | E | |
| Trefoil Tempest | R | |
| Glide | D | Feather Step |
| Jump | C | |
| Pick Up | X | |
| HP Potion | A | |
| MP Potion | S | |

**Six skill keys (Z, Q, W, E, R, D) is the fixed budget for the whole run.** A key holds one active skill at a time — its deepest learned upgrade, so Z fires Quick Shot, then Double Shot, then Bolt Flurry as upgrades are bought. A new skill that shares a key is an alternate on that slot, not a seventh key; a skill with no key (a passive) needs none.

Each action is named by the skill it drives (the skill table's slug: `z` is Double Shot's slot, `q` is Rush Toss's), and its listed key is what it answers to out of the box.

## Menus and windows

Every window — the Esc menu and its pages, the shop, the trainer, the pet keeper, the chair merchant, the quest board, the stylist and the settings — drives on the same five keys:

| key | |
|---|---|
| Up / Down | move the cursor, and climb between a window's rows and its tabs |
| Left / Right | change the row the cursor is on (a setting's value, a look), or switch tabs when that row has no value of its own |
| Z | confirm (Enter and Space do the same) |
| X | the window's one secondary action (sell, drop, throw) |
| Esc | open and close |

A window's controls stack bottom-up: its list, then its own tab row (the skills page's job tiers), then the Esc menu's page strip. Up climbs a layer, Down descends. Left / Right act on the layer the cursor is in — the row's own value where it has one, otherwise the nearest tab row above, which on a plain list is the page strip. The tab in view wears an underline; the tab the cursor is on wears a box.

**Five keys is the budget.** A window should not ask for a sixth — prefer a tab, a toggle, or a second press of the same key over a new binding, and get the human's approval before adding one.

## Rebinding

Opened from the settings' KEYS row. A binding is stored per action id in localStorage and survives a reload; defaults restore the table above. A key that has been bound away from its default does nothing on its own, unless another action was moved onto it.

Any single letter or digit, space, and a few marks (`, . / ; ' - =`) can be bound. The arrow keys, Enter, Esc and the dev keys are not bindable.
