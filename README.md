# Eclipse

Website for Eclipse, the travel and music festival by Venture Addis. Built with SvelteKit, with a 3D road trip from Addis Ababa to Lake Langano (Threlte + Three.js).

## Run it

```sh
npm install
npm run dev
```

Production build (Node server):

```sh
npm run build
node build
```

## Where things live

- `src/lib/types.ts`: the shared data model. Every feature hangs off the `Attendee` record.
- `src/lib/server/db.ts`: a small JSON-file store (`data/db.json`, created and seeded on first run). Set `ECLIPSE_DATA_FILE` to move it. Swap this module for a real database later.
- `src/lib/config/edition.ts`: the current edition and the road trip stops.
- `src/lib/3d/`: the journey scene and the reusable `CamperVan` mascot.
- `src/lib/config/nav.ts`: top navigation; add a link here for each new section.
