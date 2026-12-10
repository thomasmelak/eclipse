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

## Shuttle and bus tracker

- `/shuttle`: the pickup at Atmosphere (Bole), the one shared departure time, and seat sign-up. Everyone leaves together; if the crew adds a second bus at the same time, riders are placed on the first bus with room. Seats link to the attendee with the same email.
- `/shuttle/[code]`: the rider's bus pass, with cancel.
- `/bus`: live bus tracker. The 3D camper van drives the shared journey scene, with a road strip (lunch break in Ziway) and a map of the real Addis to Langano road. Refreshes every 15 seconds from `/api/bus`.
- `/admin/shuttle`: the shuttle desk for organizers. One-tap status updates on the road, buses, pickup points, rider lists and the lunch stop. Set `ADMIN_PASSWORD` to turn it on.

```sh
ADMIN_PASSWORD=choose-something npm run dev
```

Shuttle code lives in `src/lib/shuttle/` (types, map geography, components) and `src/lib/server/shuttle.ts`. Organizer login is in `src/lib/server/admin.ts` and can guard other organizer pages.
