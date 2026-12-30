# Quest 3 test checklist

Everything here needs checking on the real headset. **Nothing in this project
has been tested on a Quest yet.** Desktop and emulator results don't count.

Tick an item only after trying it in the headset, and note the date and result.

## Connect
- [ ] Developer mode is on, and `adb devices` lists the headset as `device`
- [ ] After `adb reverse tcp:5173 tcp:5173`, http://localhost:5173 opens in the Quest browser
- [ ] "ENTER VR" appears and starts VR
- [ ] Leaving VR and entering again works

## Frame rate
Read these from the panel on the left controller. It turns red below 72 FPS or
over a limit.
- [ ] Holds 72+ FPS standing still at the start: ____ FPS
- [ ] Holds 72+ FPS while turning your head quickly: ____ FPS
- [ ] Holds 72+ FPS while aiming a teleport: ____ FPS
- [ ] "Slowest" stays near 14 ms or less (one frame at 72 FPS): ____ ms
- [ ] Still holds after 10 minutes, once the headset is warm: ____ FPS
- [ ] The campus loads in a reasonable time: ____ seconds
- [ ] Holds 72+ FPS in the southeast, near Arden Road, looking northwest (most triangles): ____ FPS
- [ ] Holds 72+ FPS standing under trees near the ponds: ____ FPS
- [ ] No hitch right after a teleport, when nearby trees are updated
- [ ] Still works after the headset sleeps and wakes up
- [ ] Triangles under 1,000,000 and draw calls under 200 (both eyes)

## Scale
- [ ] The floor is at your real floor's height, standing and seated
- [ ] The sign's bottom edge is 0.8 m from the ground, and looks it
- [ ] Beckman Auditorium and Caltech Hall feel the right size if you know them
- [ ] Beckman Auditorium: you can walk and teleport all the way around under the canopy
- [ ] Beckman Auditorium: the diamond wall pattern and lamp cords don't shimmer
- [ ] Beckman Auditorium: the front steps look right as you go up them (you walk on a smooth slope)
- [ ] Covered openings (3 m high) feel like walkways, not tunnels or garages

## Landmarks
- [ ] Caltech Hall: feels as tall as the real one from its base, and the window grid doesn't shimmer
- [ ] Caltech Hall: you can teleport under the tower and across the pond bridge
- [ ] Athenaeum: you can go through the arcade into the court
- [ ] Beckman Institute: you can go through both arched passages and the court
- [ ] Fleming House: the colonnade is wide and tall enough to feel comfortable
- [ ] Fleming, Dabney, Blacker and Ricketts: you can teleport through the passage into each court
- [ ] Those passages (about 2.6 m wide) don't feel cramped
- [ ] House gates: they swing open as you come near, and none sweeps through you, walking or teleporting
- [ ] House gates and railings: the thin black bars don't shimmer from across a lawn
- [ ] Arches between Fleming and Ricketts: the columns and curves look smooth up close
- [ ] Lloyd, Page and Venerable: you can go into each court, and the tall glass walls don't flicker
- [ ] Avery: you can go through the south arcade into the courts
- [ ] House windows and Blacker's balcony railing don't shimmer from across a lawn
- [ ] Holds 72+ FPS between the North and South Houses, looking at Ricketts: ____ FPS
- [ ] Kerckhoff: you can go down the whole arcade, and the ceiling beams don't flicker
- [ ] Kerckhoff: you can stand under the turquoise dome
- [ ] Turtle Pond: both bridges look like they are at your feet, not above or below them
- [ ] Lily ponds by Baxter Hall: the rim feels like the right height, and the leaves look raised, not painted
- [ ] Lily ponds: the leaves don't shimmer when you look along the pond
- [ ] Red Door: the entrance looks the right size, and "R|D" is readable
- [ ] Red Door: you can teleport into the red entrance, between the patio tables, and through the open passage
- [ ] Doors on ordinary buildings look about the right height standing next to them
- [ ] Door edges and handles don't flicker from across a lawn
- [ ] Cahill: the overhang on the east side feels the right height
- [ ] Lettering on Caltech Hall, Beckman Institute and Kerckhoff is readable up close
- [ ] Brick and tile floors don't flicker against the ground
- [ ] Holds 72+ FPS beside the Caltech Hall pond, looking at the tower: ____ FPS
- [ ] Holds 72+ FPS at Turtle Pond (the most detailed model): ____ FPS

## Fine detail
This was all added at once, and it makes every pixel more work, so check speed first.
- [ ] Holds 72+ FPS at the start point: ____ FPS
- [ ] Holds 72+ FPS with your face close to a brick floor, a wall and a tree: ____ FPS
- [ ] The page still loads in a reasonable time: ____ seconds
- [ ] Roof tiles, bricks, siding and grass don't shimmer or crawl as you move your head
- [ ] Reflections in windows look comfortable with both eyes
- [ ] Lines between path slabs, curbs and crosswalks look clean at your feet
- [ ] Benches, bicycles, lamps and shrubs look the right size
- [ ] Benches and shrubs appearing as you get closer isn't distracting

## Controls
- [ ] Left stick forward shows the arc, and letting go teleports
- [ ] Left trigger does the same
- [ ] The arc points where the controller feels like it points
- [ ] You land on the marker, even after walking around your room
- [ ] The arc turns red, and nothing happens, on buildings, water and the sky
- [ ] The teleport distance (about 16 m) feels right for crossing campus
- [ ] After teleporting up or down a slope, your feet are at ground level
- [ ] Right stick turns 30 degrees per push, without repeating while held
- [ ] Turning keeps you on the same spot
- [ ] X hides and shows the stats panel
- [ ] Controllers appear in the right place and in the correct hands

## Comfort
- [ ] Teleporting instantly is comfortable (if not, we can add a short fade)
- [ ] 30 degrees is a comfortable turn (45 is the usual alternative)
- [ ] No tilting, drifting or movement you didn't ask for
- [ ] The view doesn't jump when controllers disconnect or the Quest menu opens
- [ ] No discomfort after 10 minutes

## Text and picture
- [ ] The sign is readable from the starting point
- [ ] The stats panel is readable at a natural arm position
- [ ] Path edges look crisp at your feet, in both eyes
- [ ] Water ripples look the same in both eyes, and aren't distracting
- [ ] Trees switching to the simpler shape at 70 m isn't distracting
- [ ] Windows don't shimmer badly in the distance
- [ ] Distant building edges and paths don't shimmer or flicker badly
- [ ] Nothing pops in or out at the edge of either eye
