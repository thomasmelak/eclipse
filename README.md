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
ORIGIN=https://your-domain BOOKING_SECRET=some-long-random-string node build
```

`ORIGIN` is required for form posts to pass SvelteKit's CSRF check. `BOOKING_SECRET` signs the cookie that remembers which bookings a browser has unlocked; without it a random one is made on each start, which signs everyone out on restart.

## Where things live

- `src/lib/types.ts`: the shared data model. Every feature hangs off the `Attendee` record.
- `src/lib/server/db.ts`: a small JSON-file store (`data/db.json`, created and seeded on first run). Set `ECLIPSE_DATA_FILE` to move it. Swap this module for a real database later.
- `src/lib/config/edition.ts`: the current edition and the road trip stops.
- `src/lib/3d/`: the journey scene and the reusable `CamperVan` mascot.
- `src/lib/config/nav.ts`: top navigation; add a link here for each new section.

## Booking management (rooms and tents)

- `/bookings`: look up a booking with its reference and the email it was made with. The match unlocks that booking in a signed, http-only cookie, so a reference alone can't open someone else's booking.
- `/bookings/[ref]`: see the stay, switch between rooms and tents, change dates and guests (with live availability and the price difference), or cancel with the refund shown up front.
- Rules live in `src/lib/config/policy.ts` (changes close 3 days before check-in; 100% refund 14+ days out, 50% from 3 days, nothing after). These are starting values to confirm.
- Demo bookings in dev: `ECL-LAKE1` / `selam@example.com` and `ECL-TENT2` / `dawit@example.com`.

## Shuttle and bus tracker

- `/shuttle`: the pickup at Atmosphere (Bole), the one shared departure time, and seat sign-up. Everyone leaves together; if the crew adds a second bus at the same time, riders are placed on the first bus with room. Seats link to the attendee with the same email.
- `/shuttle/[code]`: the rider's bus pass, with cancel.
- `/bus`: live bus tracker. The 3D camper van drives the shared journey scene, with a road strip (lunch break in Ziway) and a map of the real Addis to Langano road. Refreshes every 15 seconds from `/api/bus`.
- `/admin/shuttle`: the shuttle desk for organizers. One-tap status updates on the road, buses, pickup points, rider lists and the lunch stop. Set `ADMIN_PASSWORD` to turn it on.

```sh
ADMIN_PASSWORD=choose-something npm run dev
```

Shuttle code lives in `src/lib/shuttle/` (types, map geography, components) and `src/lib/server/shuttle.ts`. Organizer login is in `src/lib/server/admin.ts` and can guard other organizer pages.

## Loading

The page comes first and the 3D road after it. `journey.js`, with three.js, is a separate file that is fetched once the page is on screen and the browser is idle. The land is then built in steps of a few milliseconds, and shaders are compiled in the background, so scrolling and tapping work throughout. The detailed van follows last. On a computer without a graphics card the road is drawn only when it moves.

Unbounded and Inter Tight are served from `static/fonts` (SIL Open Font License, included there).
