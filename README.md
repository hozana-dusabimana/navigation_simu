# navigation_simu

A Google-Maps-style page for **indoor navigation UI**: walk around a map, watch
your path get drawn and colored as you move, and read your live coordinates with
adaptive precision. Built with **React + Vite + Leaflet**.

## Run

```bash
npm install
npm run dev
```

Open http://localhost:5173. The dev server is also exposed on your LAN, so you
can open the printed network URL on your **phone** to test real GPS while
walking.

## Features

- **Live path tracking** — every step appends to a polyline; newest segments are
  brightest green, fading to blue behind you ([GradientPath](src/App.jsx)).
- **Adaptive coordinate readout** — the smaller your last step, the more decimals
  shown (down to ~1 mm), so each footstep visibly changes the numbers
  ([adaptiveDecimals](src/geo.js)).
- **Two position sources** ([usePositionTracker.js](src/usePositionTracker.js)):
  - **Simulate** — walk with the arrow keys (Shift = bigger stride) or the
    on-screen D-pad. Works at your desk.
  - **Real GPS** — the browser Geolocation API, with an accuracy halo and
    jitter filtering.
- **Floor-plan overlay** — pin an indoor map onto real-world coordinates; toggle
  Streets / Floor plan / Both.
- **Rotation support** — the plan and all rooms can be rotated to match a
  building that isn't aligned to north ([RotatedImageOverlay.jsx](src/RotatedImageOverlay.jsx)).
- **Clickable rooms** — tap a room marker to see its name, coordinates, and
  distance from you ([rooms.js](src/rooms.js)).
- **Record / replay** — save a walked path, replay it as a timed animation
  (1×/2×/4×), and export/import trips as GeoJSON. Trips persist in localStorage
  ([useReplay.js](src/useReplay.js), [trips.js](src/trips.js)).

## Make it your building

1. Drop your floor plan into `public/` and point `FLOORPLAN.url` at it
   ([App.jsx](src/App.jsx)).
2. Set `FLOORPLAN.widthMeters` / `heightMeters` to the building's real size.
3. Set `START` to the GPS coordinate of the building's **center**.
4. Edit room positions in [rooms.js](src/rooms.js) (meters east/north from
   center), and use the **Rotate plan** slider to align it to north.

## A note on indoor accuracy

Real browser GPS is accurate to ~5–50 m outdoors and **drifts tens of meters
indoors** (walls block satellites) — that's physics, not a bug. More decimals
show precision, not accuracy. For true 1–3 m indoor positioning you need
hardware: BLE beacons or UWB. The **Simulate** mode exists so the UI demos
cleanly indoors regardless.
