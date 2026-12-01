# World Map

The world is a **graph of towns joined by paths**, not a linear tower. A town is a junction: no path owns it, and any number of paths may start or end there. The shipped map happens to be a tree, but nothing about a town requires exactly two ways up — a town can lead into one area, four, or none.

Growing the graph past a tree is on the table: two or more areas running into the same town, so a run can take a route that is not simply "the branch I did not pick last time", and so a quest or NPC can ask you to backtrack to a town you passed through.

A **path** is a run of combat floors climbed one way, from its start town up to its end town. Each path declares its own:

- **name** — the area name ("Whispering Woods"), which supplies the tileset, the enemies and the area's status effect
- **floors** — how many, from 3 to 9, so areas differ in length
- **level band** — the enemy level on its first and last floor, spread evenly between
- **layout mix** — the weights for the shared floor layouts (stack, zigzag, open); a layout left out never rolls

Paths are grouped into the four job tiers by level band; the map spans Lv.1 to Lv.100 across seven bands.

## Places and travel

Where you are is a **Place**: a town on its own, or a path plus a floor number (from 1). The HUD shows "Whispering Woods 3", or a town's own name.

- A floor is a single screen-wide tower level (see the platforms spec); you climb a path by taking the portal on top of each.
- A path's last floor, right before its end town, is the **boss floor**.
- Every town keeps a **direct way back down** to the start town of each path that ends there, so backtracking is one portal regardless of how deep you are.
- **Towns are the save points.** A save resumes on the latest town at or below your saved floor.

## Stability

Towns and paths have short fixed ids (`woods`, `driftwood`) that room names, floor seeds, saves and portals use, so a place's id never shifts when the map grows. Adding an area means adding a town and a path; it does not renumber anything.

## Reachability

A path is reachable from a town's portals when its area has a backdrop. The backdrop-less maps stay in the list for the dev menu, which warps to towns directly, so they remain testable.
