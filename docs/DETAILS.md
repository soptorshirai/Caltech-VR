# Campus VR: details

Everything about how the campus was built: what is measured, what is guessed, and photo credits.
For an introduction, see the [README](../README.md).

A walkable, browser-based VR version of the Caltech campus in Pasadena.
Independent project, not affiliated with Caltech.

**Status: Stage 3 done, with detailed landmarks, all eight undergraduate Houses, and fine detail across the whole campus.** The real campus layout at
1:1 scale, with trees, water, windows and shaped roofs. Tested on desktop and in an
emulated headset, but not yet on a real one.

## Run it

Needs [Node.js](https://nodejs.org) (LTS). In this folder:

```
npm install
npm run dev
```

Open http://localhost:5173 in Chrome. Press `Ctrl+C` in the terminal to stop.
If PowerShell blocks `npm`, type `npm.cmd` instead.

## Controls

| | Desktop | VR |
|---|---|---|
| Move | WASD or up/down arrows, Shift to go faster | Left stick forward or left trigger: aim, let go to teleport |
| Turn | Click the scene and use the mouse, or drag, or left/right arrows | Right stick, 30 degrees per push |
| Stats | F | X button (left controller) |
| Help / reset | H / R | The sign near the start |

## Test on a Quest 3 over USB

Turn on developer mode, install `adb`, connect the cable, then with the dev
server running:

```
adb reverse tcp:5173 tcp:5173
```

Open http://localhost:5173 in the Quest browser and go through
[QUEST_TESTS.md](../QUEST_TESTS.md).

## Performance limits

At least 72 FPS, under 1 million triangles and under 200 draw calls per frame.
Both counts include both eyes. The desktop readout doubles its single view to match.

## Campus data

The app only reads two local files, `public/data/campus.json` and
`public/data/terrain.bin`. It never contacts map servers. To rebuild them:

```
npm run data                 # uses earlier downloads in data-cache/
npm run data -- --refresh    # downloads everything again (about 80 MB)
```

- Position (0, 0) is 34.1377, -118.1253. 1 unit is 1 meter, x is east, z is south.
- Building heights come from USGS lidar. [HEIGHTS.md](../HEIGHTS.md) lists every
  height, the ones that are guesses, and roofs that are simplified.
- Trees come from the same lidar: position, height and crown size are measured. Their
  species is not. Tall, thin ones are drawn as palms, which is a guess.
- Pitched roofs are the ones lidar shows sloping. Windows and colors are generic.
- Path and road widths are estimates by type, because OpenStreetMap has none here.
- Doors: OpenStreetMap marks only a few. The rest are where a path ends at a wall, or guesses.
  [DOORS.md](../DOORS.md) says which is which. Doors don't open.
- Openings through buildings follow paths marked as covered, or as below building level, in OpenStreetMap. Their
  size (3 m x 3 m) is an estimate.

## Fine detail

Most of it is in the coloring instead of the shapes, so it adds few triangles.

- **From OpenStreetMap:** where lamps, bicycle racks, stop signs, traffic lights, bollards and
  crosswalks are. Signs are moved from the middle of the road to its right side, and a rack moves
  over if a tree trunk is in its way.
- **Guesses:** every bench and shrub, the bicycles in the racks, and which roads have a center line.
  The look of lamps, signs and furniture is generic.
- **Also guesses:** window styles, wall trim and wall and roof materials on buildings without their
  own model. They are picked by building type.
- **Shadows** on the ground are painted once when the page loads, for a sun in the southwest. They
  don't fall on walls, trees or furniture. They leave out the sloping part of roofs, so those are a
  little short.
- **Glass** reflects the sky's colors, not the real surroundings.

The code is in `surface.js` (walls, roofs, bricks, glass), `wall-images.js` (windows),
`ground-material.js`, `sun.js`, `leaves.js` and `street.js`. `scripts/street.mjs` decides where things go.

## Landmarks

Seventeen places have their own model in `src/landmarks/`: Beckman Auditorium, Caltech Hall
and its pond, the Athenaeum, Beckman Institute and the Gene Pool, Fleming House,
Kerckhoff, Turtle Pond, the lily ponds by Baxter Hall, the Cahill Center, the Hameetman Center with the Red Door, and the
other seven undergraduate Houses: Avery, Blacker, Dabney, Lloyd, Page, Ricketts and
Venerable (called Ruddock in older photos).

- **Measured from lidar:** overall size, position, roof heights and roof shapes.
- **Estimated from photos:** arch and window counts, colors, ornament, lamps and columns.
- **Simplified:** carvings are plain panels, and the pond sculpture is three flat wings.
- **Invented:** where each rock, plant and turtle sits at Turtle Pond, the two short streams
  under its bridges, the pattern in the Gene Pool, and Cahill's exact panel layout.
- **Not seen in a current photo:** the Athenaeum's north, south and east sides, and most
  of Fleming's outer walls. Those windows and doors are guesses.
- **Red Door:** the red entrance, glass corner, outdoor stair and patio follow photos. The width
  of the open passage, the upstairs windows and where each table stands are estimates.
- Lidar shows a shallow cover over the Athenaeum's court. It is drawn as a white tent,
  which is a guess.
- **Houses:** you can walk into every courtyard, but not inside the buildings. No way into the
  courts of Fleming, Dabney, Blacker or Ricketts is mapped, so where those passages are is a guess.
- **Houses, estimated from photos:** arches, columns, colors and the "BLACKER HOUSE" doorway. Several
  of the photos are from 1932 to 1969. Window positions, most doors and the chimneys are guesses.
- Lidar shows a range on arches between Fleming and Ricketts that OpenStreetMap doesn't have. It is
  modeled as part of Ricketts.
- **House gates:** black iron gates stand at every way into the House courtyards, and swing open when
  you come within 6 m. Caltech's notices confirm the courtyards are gated, but the exact places, the
  design, and the railings between Page, Lloyd and Venerable are guesses. They are in `gates.js`.
- **Lily ponds south of Baxter Hall:** outlines from OpenStreetMap; the concrete rim, crowded lily pads and
  standing stone follow a photo of the pond nearest Baxter. Heights, the stone's exact spot, and the
  western pond looking the same are guesses. They are in `lily-ponds.js`.

The seven Houses share one builder, `house.js`, and their measurements are in `houses.js`.

To add one: put its solid shapes in `plans.js`, write a builder using `kit.js`, list it in
`index.js`, then run `npm run data`.

## Data and licenses

- **Buildings, paths, water:** © OpenStreetMap contributors, under the
  [Open Database License](https://www.openstreetmap.org/copyright). It has
  share-alike terms: `campus.json` is adapted from OpenStreetMap, so if you publish
  it you must credit OpenStreetMap and offer the file under the same license.
- **Elevation and lidar:** USGS 3D Elevation Program, survey CA_LosAngeles_B23, public domain.
- No map data from Caltech or Google is used.

### Reference photos

Used only to look at while modeling. None of them are in the app.

Beckman Auditorium, from Wikimedia Commons:

- [Beckman auditorium, Caltech](https://commons.wikimedia.org/wiki/File:Beckman_auditorium,_Caltech.jpg) by Geographer, CC BY 1.0
- [Beckman Auditorium](https://commons.wikimedia.org/wiki/File:Beckman_Auditorium_(17521897582).jpg) by Yisong Yue, CC BY-SA 2.0
- [Caltech Beckman Auditorium](https://commons.wikimedia.org/wiki/File:Caltech_Beckman_Auditorium.jpg) by BorderlineRebel, CC BY-SA 4.0
- USGS aerial imagery, public domain

Caltech Hall and its pond:

- [Caltech Hall 2022a](https://commons.wikimedia.org/wiki/File:Caltech_Hall_2022a.jpg) by Antony-22, CC BY-SA 4.0
- [Caltech Hall 2022b](https://commons.wikimedia.org/wiki/File:Caltech_Hall_2022b.jpg) by Antony-22, CC BY-SA 4.0
- [Millikan Library](https://commons.wikimedia.org/wiki/File:Millikan_Library.jpg) by Dicklyon, CC BY-SA 4.0
- [Robert A. Millikan Memorial Library at Caltech](https://commons.wikimedia.org/wiki/File:Robert_A._Millikan_Memorial_Library_at_Caltech.jpg) by Canon.vs.nikon, CC BY-SA 3.0
- [The Millikan Library](https://commons.wikimedia.org/wiki/File:The_Millikan_Library.jpg) by Canon.vs.nikon, CC BY-SA 3.0

The Athenaeum:

- [Caltech Athenaeum Exterior](https://commons.wikimedia.org/wiki/File:Caltech_Athenaeum_Exterior.jpg) by Nick Webb, CC BY 2.0

Beckman Institute and the Gene Pool:

- [Beckman Institute Caltech 2017](https://commons.wikimedia.org/wiki/File:Beckman_Institute_Caltech_2017.jpg) by Antony-22, CC BY-SA 4.0
- [Beckman Institute with reflecting pool](https://commons.wikimedia.org/wiki/File:Beckman_Institute_with_reflecting_pool.jpg) by Dicklyon, CC BY-SA 4.0
- [Caltech Beckman Institute](https://commons.wikimedia.org/wiki/File:Caltech_Beckman_Institute.jpg) by BorderlineRebel, CC BY-SA 4.0

Fleming House:

- [Fleming courtyard](https://commons.wikimedia.org/wiki/File:Fleming_courtyard.jpg) by Antony-22, CC BY-SA 3.0
- [Fleming House 1933](https://commons.wikimedia.org/wiki/File:Fleming_House_1933.png) by unknown author, public domain
- [Fleming House 1950](https://commons.wikimedia.org/wiki/File:Fleming_House_1950.png) by unknown author, public domain
- [South Houses Caltech 1932](https://commons.wikimedia.org/wiki/File:South_Houses_Caltech_1932.png) by unknown author, public domain
- [South Houses colonnade 1931](https://commons.wikimedia.org/wiki/File:South_Houses_colonnade_1931.png) by unknown author, public domain
- [Ricketts House exterior 2004](https://commons.wikimedia.org/wiki/File:Ricketts_House_exterior_2004.JPG) by Antony-22, CC BY-SA 3.0

Blacker, Dabney and Ricketts Houses:

- [Blacker House 1932](https://commons.wikimedia.org/wiki/File:Blacker_House_1932.png) by unknown author, public domain
- [Blacker House 1952](https://commons.wikimedia.org/wiki/File:Blacker_House_1952.png) by unknown author, public domain
- [Blacker courtyard](https://commons.wikimedia.org/wiki/File:Blacker_courtyard.jpg) by Antony-22, CC BY-SA 3.0
- [Dabney House 1933](https://commons.wikimedia.org/wiki/File:Dabney_House_1933.png) by unknown author, public domain
- [Dabney House 1948](https://commons.wikimedia.org/wiki/File:Dabney_House_1948.png) by unknown author, public domain
- [Dabney courtyard](https://commons.wikimedia.org/wiki/File:Dabney_courtyard.jpg) by Antony-22, CC BY-SA 3.0
- [Ricketts House 1932](https://commons.wikimedia.org/wiki/File:Ricketts_House_1932.png) by unknown author, public domain
- [Ricketts House 1933](https://commons.wikimedia.org/wiki/File:Ricketts_House_1933.png) by unknown author, public domain
- [Ricketts courtyard](https://commons.wikimedia.org/wiki/File:Ricketts_courtyard.jpg) by Antony-22, CC BY-SA 3.0
- [South Houses 1942](https://commons.wikimedia.org/wiki/File:South_Houses_1942.png) by unknown author, public domain
- [South Houses 1953](https://commons.wikimedia.org/wiki/File:South_Houses_1953.png) by unknown author, public domain
- [South Houses 1956](https://commons.wikimedia.org/wiki/File:South_Houses_1956.png) by unknown author, public domain

Lloyd, Page and Venerable Houses:

- [Lloyd courtyard](https://commons.wikimedia.org/wiki/File:Lloyd_courtyard.jpg) by Antony-22, CC BY-SA 3.0
- [North Houses 1961](https://commons.wikimedia.org/wiki/File:North_Houses_1961.png) by unknown author, public domain
- [North Houses 1962a](https://commons.wikimedia.org/wiki/File:North_Houses_1962a.png) by unknown author, public domain
- [North Houses 1963](https://commons.wikimedia.org/wiki/File:North_Houses_1963.png) by unknown author, public domain
- [North Houses 1969](https://commons.wikimedia.org/wiki/File:North_Houses_1969.png) by unknown author, public domain
- [Page House Caltech 2009](https://commons.wikimedia.org/wiki/File:Page_House_Caltech_2009.jpg) by Antony-22, CC BY-SA 3.0
- [Ruddock courtyard](https://commons.wikimedia.org/wiki/File:Ruddock_courtyard.jpg) by Antony-22, CC BY-SA 3.0

Avery House:

- [Avery House Caltech 2010](https://commons.wikimedia.org/wiki/File:Avery_House_Caltech_2010.jpg) by Antony-22, CC BY-SA 3.0

Kerckhoff:

- [Kerckhoff Laboratory Caltech 2017](https://commons.wikimedia.org/wiki/File:Kerckhoff_Laboratory_Caltech_2017.jpg) by Antony-22, CC BY-SA 4.0
- [Kerckhoff Laboratory of the Biological Sciences](https://commons.wikimedia.org/wiki/File:Kerckhoff_Laboratory_of_the_Biological_Sciences.jpg) by Canon.vs.nikon, CC BY-SA 3.0
- [Laboratories of the Biological Sciences, Caltech 2](https://commons.wikimedia.org/wiki/File:Laboratories_of_the_Biological_Sciences,_Caltech_2.jpg) by Kevin Stanchfield, CC BY 2.0
- [Crellin-Gates Arcade Caltech 2022](https://commons.wikimedia.org/wiki/File:Crellin-Gates_Arcade_Caltech_2022.jpg) by Antony-22, CC BY-SA 4.0

Turtle Pond:

- [Pond at Caltech](https://commons.wikimedia.org/wiki/File:Pond_at_Caltech.jpg) by AmeteurAngeleno, CC0
- [Caltech Pond](https://commons.wikimedia.org/wiki/File:Caltech_Pond.jpg) by Boothsift, CC BY-SA 3.0
- [Caltech turtles](https://commons.wikimedia.org/wiki/File:Caltech_turtles.jpg) by Keenan Pepper, CC BY-SA 2.0
- [Throop Memorial Pond](https://commons.wikimedia.org/wiki/File:Throop_Memorial_Pond.jpg) by Canon.vs.nikon, CC BY-SA 3.0
- [Turtles at Caltech](https://commons.wikimedia.org/wiki/File:Turtles_at_Caltech.jpg) by Boothsift, CC BY-SA 4.0

Cahill Center:

- [Cahill Center Caltech 2017](https://commons.wikimedia.org/wiki/File:Cahill_Center_Caltech_2017.jpg) by Antony-22, CC BY-SA 4.0
- [Cahill Center for Astronomy and Astrophysics (Caltech)](https://commons.wikimedia.org/wiki/File:Cahill_Center_for_Astronomy_and_Astrophysics_(_Caltech).jpg) by Dhilung, CC BY 3.0

Hameetman Center and the Red Door:

- [Hameetman Center Caltech 2019a](https://commons.wikimedia.org/wiki/File:Hameetman_Center_Caltech_2019a.jpg) from Wikimedia Commons, CC BY-SA 4.0
- [Hameetman Center Caltech 2019b](https://commons.wikimedia.org/wiki/File:Hameetman_Center_Caltech_2019b.jpg) from Wikimedia Commons, CC BY-SA 4.0
- Photos in [Foodservice Equipment Reports](https://www.fermag.com/articles/9373-inside-caltechs-ventless-red-door-marketplace/)
  and [Caltech Magazine](https://magazine.caltech.edu/post/new-on-campus-the-hameetman-center) (copyrighted, only looked at)

USGS aerial imagery, public domain, was used for all except the Hameetman Center.
