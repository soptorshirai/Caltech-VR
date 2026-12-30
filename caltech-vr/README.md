# Caltech Campus VR

Walk around the Caltech campus in Pasadena at full scale, in your browser or a VR headset. There is
nothing to install for visitors: it is a web page.

![The virtual campus from above, with Caltech Hall in the middle](docs/images/campus.jpg)

> An independent project, not affiliated with or endorsed by Caltech.

## What's in it

- **The real campus layout.** Hundreds of buildings, plus paths, roads and water, from
  OpenStreetMap. Building heights, roof shapes, the ground and the trees come from USGS lidar.
- **Detailed landmarks**, including Beckman Auditorium, Caltech Hall, the Athenaeum, Kerckhoff, Cahill,
  Turtle Pond and the Red Door.
- **All eight undergraduate Houses**, with courtyards you can walk into through gates that open as you
  come near.
- **Built for VR comfort.** You move by teleporting and turn in steps, so the view never slides by itself.

| | |
|---|---|
| ![Beckman Auditorium](docs/images/beckman.jpg) | ![The arches between Fleming and Ricketts Houses](docs/images/arches.jpg) |
| ![The lily pond by Baxter Hall](docs/images/lilies.jpg) | ![The gate of Blacker House](docs/images/blacker.jpg) |

## Status

Works in Chrome on a desktop computer and in an emulated Meta Quest 3. **It has not been tried on a
real headset yet**, so comfort and frame rate there are unknown.

This is not yet a perfect 1:1 copy of every aspect of the campus, but rather a walking tour of the outside of each building.

**Coming next:** I will be working on interiors for some of the buildings. I will also be testing on a real Quest 3.

## Run it

You need [Node.js](https://nodejs.org) (LTS). In the project folder:

```
npm install
npm run dev
```

Then open http://localhost:5173 in Chrome. The campus data is included, so there is nothing else to
download.

To try it on a Quest over USB, turn on developer mode, install `adb`, and run
`adb reverse tcp:5173 tcp:5173`. Then open the same address in the headset's browser.

## Controls

| | Desktop | VR |
|---|---|---|
| Move | WASD or up/down arrows, Shift to go faster | Left stick forward or left trigger to aim, let go to teleport |
| Turn | Click and use the mouse, or left/right arrows | Right stick |
| Performance stats | F | X button |
| Help / back to start | H / R | Sign near the start |

## How it works

It is plain JavaScript with [three.js](https://threejs.org), WebXR and [Vite](https://vite.dev). The
app reads two local data files and never contacts a map server.

| Folder | What's there |
|---|---|
| `src/` | The app: ground, buildings, trees, controls |
| `src/landmarks/` | The detailed buildings and ponds |
| `scripts/` | Turns map and lidar data into the campus files (`npm run data`) |
| `public/data/` | The finished campus data |

More reading:

- [Details](docs/DETAILS.md): data sources, accuracy, landmarks and photo credits
- [Building heights](HEIGHTS.md) and [doors](DOORS.md): the full lists
- [Headset checklist](QUEST_TESTS.md): what still has to be tested on a real Quest

## Credits and licenses

- **Built with AI:** the code and 3D models were made with [Claude](https://claude.com/claude-code), Anthropic's AI
  assistant.
- **Map data:** © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), under the
  [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/). `public/data/campus.json` is
  adapted from it, and is available under the same license.
- **Elevation and lidar:** USGS 3D Elevation Program, public domain.
- **Reference photos:** only looked at while modeling, and not part of the app. They are credited in
  [docs/DETAILS.md](docs/DETAILS.md#reference-photos).
