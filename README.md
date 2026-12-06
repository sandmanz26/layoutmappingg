# LayoutMap

Plan any event (wedding, conference, gala, expo, classroom, cocktail party) on a 2D floor plan, check that it actually works, then walk through it in 3D.

Front-end only. No backend, no build step, no account. three.js is copied into `vendor/`, so the app also works offline.

## Run it

Any static file server works:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000. It also works on GitHub Pages as-is.

## What it does

- **Plan:** 30 real-world objects with real default sizes: round, rectangle, banquet, head and sweetheart tables, chair-row blocks, stage, dance floor, bar, buffet, DJ, screens, booths, doors, pillars, zones and labels. It also has snapping, smart alignment guides, align and distribute, repeat-as-grid, measure, lock, and copy and paste.
- **Check:** footprints include chairs and service clearances. Clashes and items outside the room show in red. While you drag, live aisle gaps turn red below your minimum aisle width. You get seat count, space per seat, and a check against your expected headcount.
- **Seat:** paste a guest list, auto-seat it with groups kept together, or drag names onto tables. Search for a guest to jump to their table. Export a CSV or print a seating chart.
- **See it in 3D:** orbit with walls cut away automatically, top view, or walk mode at eye height. **View from here** sits you in the hardest seat at a table to check the sightline.
- **Keep and share:** autosave with multiple layouts in local storage, share links that carry the layout itself (nothing is uploaded), JSON import/export, PNG, print/PDF and `.glb`.

See **[ROAST.md](ROAST.md)** for the design critique and the UX problems each feature answers.

## Code map

| File | Role |
|---|---|
| `js/catalog.js` | Every object type: defaults, seats, footprint, 2D drawing and 3D build |
| `js/state.js` | Document store, undo/redo, multi-layout autosave, clash analysis |
| `js/editor2d.js` | Canvas plan editor: pan/zoom/pinch, select, move, rotate, resize, guides, gap readouts |
| `js/view3d.js` | three.js scene, loaded the first time you open 3D. Instanced chairs, cutaway walls, walk mode |
| `js/guests.js` | Guest list, auto-seating, CSV and seating chart |
| `js/templates.js` | Starter layouts |
| `js/main.js` | App shell: panels, inspector, menus, keyboard, share/export |
