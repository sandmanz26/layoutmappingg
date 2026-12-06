# LayoutMap: the roast and what we fixed

Two rounds. Round 1 roasts the brief and the tools people use today, before any code. Round 2 roasts the v1 build from real screenshots taken in a headless browser on desktop and iPhone. Each roast item ends with what changed.

---

## Round 1: roasting the idea (before writing code)

**"A layout tool for anything" is how you end up with a layout tool for nothing.**
A generic canvas with rectangles is just a worse Figma. A wedding planner, a conference producer and an expo manager have different nouns (rounds of 10, theatre rows, 3×3 booths), different numbers (guests, seats, booths) and different worries.
→ **One engine, many vocabularies.** There are 30 real objects with real default sizes: a 1.8 m round seats 10, chairs sit on a 0.55 m pitch with 0.95 m between rows, a booth is 3×3 m. Eight templates cover the main event types, and you can also start from your own room size. Each object knows its seats, its footprint and which way it faces.

**Most floor-plan tools draw furniture. They don't check it.**
The questions planners actually ask: *Does it fit? Can a wheelchair or a server with a tray get through? Are the doors blocked? How many seats do I have?* Tools leave you to eyeball the answers.
→ **Footprints include chairs and clearances.** A round table's footprint includes its chairs. Bars and buffets include space for the queue and for staff. Doors include their swing. Clashes and "outside the room" problems turn red, and you can step through them one by one. While you drag, live gap measurements show to the nearest neighbour and wall, and turn red below your minimum aisle width (1.2 m by default).

**"Convert to 3D" is usually a gimmick: a spinning dollhouse you look at once.**
→ **3D has to answer a question the plan can't**, which is "what does a guest actually see?". So:
- **Walk mode** puts you at eye height, starting at the entrance.
- **"View from here"** (or double-click in 3D) sits you in the *worst* seat at that table, looking at the stage, arch or screen.
- Walls on the camera side are cut away automatically, so the orbit view is never blocked.

**Desktop CAD habits make casual users fail.** Mode-heavy tools and hidden right-click menus lose people.
→ Click a library item to add it (it finds a free spot by itself), or drag it to a spot. A floating toolbar on the selection gives the four common actions. Every destructive action gets an Undo toast. There's a shortcut sheet behind `?`.

**"No backend" usually means "no sharing, no saving".**
→ Autosave to the browser. **Share links carry the whole layout in the URL** (compressed), so nothing is uploaded. JSON export/import, PNG, print/PDF, and a `.glb` 3D model.

---

## Round 2: roasting v1 (the build, from screenshots)

| # | Roast | Severity | Fix in v2 |
|---|---|---|---|
| 1 | **Templates and Share buttons were broken.** They rendered at the top-left, on top of the logo. The drag-ghost CSS class `.ghost` collided with the `.btn.ghost` button style. | Bug | Renamed to `.drag-ghost`. |
| 2 | **The sweetheart table showed 4 chairs for 2 seats.** The one-sided seating maths counted the seats twice. | Bug | Fixed `rectSeats` for head and sweetheart tables. |
| 3 | **It's a drawing tool, not a planning tool.** A wedding planner's main job is *who sits where*, and v1 had no guest list at all. | Missing core job | **Guests tab**: paste a list (`Name, Group`), **auto-seat that keeps families and groups together**, drag names onto tables, a per-table "8/10" count on the plan, filled chairs turn green, find a guest → jump to their table, CSV export, and a printable "find your seat" and table list. Deleting a table or shrinking its seat count unseats the overflow guests, so nobody ends up in a seat that no longer exists. |
| 4 | **The app shows seats, but never tells you if that's enough.** "202 seats" means nothing without the headcount. | UX | **Expected guests** field. The stats show "✓ 202 seats for 180 guests · 22 spare" or "⚠ 18 seats short". |
| 5 | **Picking a template silently replaced your only layout.** Undo history dies on reload, so one wrong click could wipe out a whole wedding plan. | Data loss | **Multiple saved layouts.** Starting new never overwrites. The *Layouts* screen lists, opens, duplicates and deletes them (delete has Undo). Pending saves are flushed before switching. |
| 6 | **No undo on mobile.** Undo and redo were hidden below 820 px, on the device where fat-finger mistakes are most likely. | UX | Undo and redo are always visible. A `⋯` menu holds Layouts, Guests, Share and Help on phones. |
| 7 | **"2D plan" wrapped onto two lines on iPhone.** The top bar overflowed. | Visual | Labels don't wrap, padding is tighter, and Share moved into the `⋯` menu on phones. |
| 8 | **Walk mode spawned inside the bar** with a giant "Bar" label filling the screen. 3D labels scaled with distance: too big up close, too small from afar. | UX | Walk starts **just inside the main entrance, facing the stage or arch**. Labels keep a constant screen size and hide within 2 m in walk mode. |
| 9 | **The best 3D feature (sit at a table) was undiscoverable.** It was only behind a double-click. | Discoverability | One-time hint chip in 3D, plus a "3D" button on the selection toolbar and "View from here" in the panel. |
| 10 | **The portrait 3D camera was cropped.** The default orbit framing assumed a landscape screen. | Mobile | The camera backs off based on screen aspect ratio. Labels are 35% smaller on portrait screens. |
| 11 | **Labels overflowed small items** ("Gifts & cards" spilling off a 1.8 m table). | Visual | Labels shrink to fit and are skipped if they still don't fit. Table numbers and seating counts are on two lines. |
| 12 | **Clash messages were generic.** "Too close to something" doesn't tell you what to do. | UX copy | Messages depend on context: *"Blocks a doorway. Keep about 1.5 m clear"* and *"Crowds the bar. Leave room for the queue or the staff behind it."* |
| 13 | **"Repeat…" quietly created copies outside the room.** | UX | The toast reports "· 2 outside the room · 3 clashing", offers Undo and zooms to fit. |
| 14 | **Doors floated in mid-air in 3D** once their wall was cut away. | Visual | Doors and their labels hide along with their wall. |
| 15 | **The canvas was unusable without a mouse.** | Accessibility | The canvas is focusable. `Tab` steps through items, arrow keys move them, and a live region reads out the item, seats, position and any warning. Focus isn't trapped: `Tab` past the last item leaves the canvas. |
| 16 | **"Tables: 0" on a ceremony or theatre layout** is a useless stat. | Copy | Shows an item count when there are no tables. |
| 17 | Deprecated three.js APIs (`Clock`, `PCFSoftShadowMap`) logged warnings. | Hygiene | Replaced. |

### Roasts we accepted (on purpose)

- **No real-time collaboration.** That needs a backend, which the brief rules out. Share links and file export cover hand-offs.
- **Rectangular rooms only.** L-shaped and irregular rooms can be faked with walls, partitions and pillars. Drawing polygon rooms is the next big feature.
- **The density label ("Snug / Comfortable / Roomy") is a rule of thumb**, not a fire code. Venue capacity is always the venue's and the local authority's call.
