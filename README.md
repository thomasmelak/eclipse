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

## Visualiser

`/visualiser` listens to a microphone or audio interface and draws six scenes in time with the music. It opens a second window for the projector; the controls stay on the first screen.

- `src/lib/visualiser/listener.js`: loudness per band, every new sound (`hit`), kicks and hats, and tempo. Each band is measured between its own recent quietest and loudest moments, so a laptop microphone and a limited booth feed both fill the range. Browser voice processing is switched off.
- `src/lib/visualiser/structure.js`: whether music is playing at all, and where in the track it is: groove, breakdown, riser or drop. It learns how much bass this record's kick has, so bass notes and single hits in a breakdown are not taken for the drop, and it finds build-ups from 6 beats to several phrases long by how full the quiet moments between the hits become. A knock on the table or a change of volume does not stop the picture.
- `src/lib/visualiser/story.js`: turns that into the numbers the scenes move by. All movement runs on the music's own clock, never on real time, so a scene stands still when the music stops. In a breakdown the moon leaves the sun, a riser slides it back, and it reaches totality on the drop.
- `src/lib/visualiser/scenes.js`: the scenes (plain WebGL2, no dependencies). The primary text belongs to each one: it stands in the lake, is cut from the valley's contour lines, is woven into the cloth, or is made of sparks. A breakdown takes it apart and the drop brings it back.
- `src/lib/visualiser/mandelbrot.js` and `dive.js`: the fifth scene, an endless fall into the Mandelbrot set and nothing else. `dive.js` picks a small copy of the set at random, falls to its edge, and carries on from there as if the copy were the whole set, which it is a likeness of, so no two dives are the same and none ever ends. The open valleys are strung with contour lines, each plucked by its own part of the sound; the finer branches and spirals are lit like a relief. A drop only speeds up the camera. The fractal is kept as rings round the centre at several resolutions, and a frame only works out the few rings that are new (about 1% of the picture), so going deeper costs no more.
- `src/lib/visualiser/mandelbulb.js` and `plunge.js`: the sixth scene, a Mandelbulb, the same idea in three dimensions, drawn without any polygons: the formula says how far each ray may go before it can touch the surface. One ray scouts ahead for every small block, a frame sends rays for a quarter of the pixels at most, and the frames before it fill in the rest, which also smooths the edges. `plunge.js` steers the camera: it falls into the shape without end, circling a little, towards an edge or an area it chooses anew at every fifth of the size, so no two falls are the same. The point it falls to is followed through the formula in double precision, and the shader starts at the round where the picture has grown large enough, so a frame costs the same at any depth. A breakdown draws the camera back, a riser brings it in again, and a drop throws it forward. The folds glow with the sound, the deepest with the bass.
- `src/lib/visualiser/fonts.js` and `font-picker.js`: typefaces for the text, including fonts installed on the computer (Chrome and Edge) and font files.
- `src/lib/visualiser/palettes.js`: four ready moods, and Custom with three colours of your own (lines, light and haze). Colours that are too dark to see are brightened without changing their hue, and the background is worked out from them.
- `src/lib/visualiser/logos.js`, `texts.js`, `logo-layer.js` and `handles.js`: sponsor logos and extra lines of text. Vector files stay vectors and are drawn over the picture at the screen's own resolution, in their original colours, white, black or the scene's colour. They can be dragged, resized, aligned and evenly spaced on the preview, and reach the projector when Update is clicked.
- `src/lib/visualiser/stage.js`: draws at the screen's pace. A slow machine draws the scenes with fewer pixels and scales them up smoothly. While no music plays and nothing is being changed, nothing is drawn at all.
- `src/lib/visualiser/desk.js` and `screen.js`: the controls and the projector window. The projector window reads the controls window directly, so there is no server and nothing leaves the laptop.
- "Play demo track" runs through a groove, a breakdown, a riser and a drop, for trying it without a DJ.
- Keys, in either window: `1` to `6` scenes, `Space` drop (hold it to stay there), `B` blackout, `T` tap tempo, `F` full screen.
- `prototype/` builds the same source into `/visualiser/` on GitHub Pages. `prototype/tools/van-points.mjs` regenerates the van made of sparks. `prototype/tools/scene-stills.mjs` redraws the small scene pictures on the controls; run it when a scene changes.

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

Unbounded and Inter Tight are served from `static/fonts` (SIL Open Font License, included there). The visualiser's extra typefaces still come from Google Fonts, after its page has loaded.
