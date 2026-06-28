import { useEffect, useMemo, useRef, useState } from 'react'
import {
  MapContainer,
  TileLayer,
  Polyline,
  CircleMarker,
  Circle,
  Tooltip,
  useMap,
} from 'react-leaflet'
import { usePositionTracker } from './usePositionTracker'
import RotatedImageOverlay from './RotatedImageOverlay'
import { ROOMS } from './rooms'
import {
  adaptiveDecimals,
  formatCoord,
  bearing,
  haversine,
  placeLocal,
  floorplanCorners,
} from './geo'

// Starting point — change to your building's center. (Kigali as a default.)
const START = [-1.94407, 30.06147]

// Floor-plan overlay: image in /public + real-world building size in meters.
const FLOORPLAN = {
  url: '/floorplan.svg',
  widthMeters: 50,
  heightMeters: 35,
}

// Keeps the map centered on you, like Google Maps navigation.
function FollowCamera({ position, follow }) {
  const map = useMap()
  useEffect(() => {
    if (follow) map.panTo(position, { animate: true, duration: 0.4 })
  }, [position, follow, map])
  return null
}

// Colors the path so the newest segments are brightest — you can see where you
// just walked. Older segments fade toward a cooler color.
function GradientPath({ path }) {
  const segments = useMemo(() => {
    const segs = []
    for (let i = 1; i < path.length; i++) {
      const t = i / Math.max(path.length - 1, 1) // 0 = oldest, 1 = newest
      segs.push({ pts: [path[i - 1], path[i]], t })
    }
    return segs
  }, [path])

  return segments.map((s, i) => {
    const hue = 200 - 70 * s.t // blue (old) -> green (recent)
    return (
      <Polyline
        key={i}
        positions={s.pts}
        pathOptions={{
          color: `hsl(${hue}, 85%, ${45 + 10 * s.t}%)`,
          weight: 5 + 2 * s.t,
          opacity: 0.5 + 0.5 * s.t,
          lineCap: 'round',
        }}
      />
    )
  })
}

export default function App() {
  const tracker = usePositionTracker(START)
  const {
    position,
    path,
    accuracy,
    lastStep,
    totalDistance,
    source,
    setSource,
    error,
    step,
    reset,
  } = tracker

  const followRef = useRef(true)
  const [layer, setLayer] = useState('both') // 'streets' | 'plan' | 'both'
  const [rotationDeg, setRotationDeg] = useState(0)
  const [selectedId, setSelectedId] = useState(null)
  const showStreets = layer === 'streets' || layer === 'both'
  const showPlan = layer === 'plan' || layer === 'both'

  // Plan corners + room positions, recomputed when the building is rotated.
  const corners = useMemo(
    () =>
      floorplanCorners(
        START,
        FLOORPLAN.widthMeters,
        FLOORPLAN.heightMeters,
        rotationDeg
      ),
    [rotationDeg]
  )
  const roomLatLngs = useMemo(
    () =>
      ROOMS.map((r) => ({
        ...r,
        latlng: placeLocal(START, r.east, r.north, rotationDeg),
      })),
    [rotationDeg]
  )

  const selected = roomLatLngs.find((r) => r.id === selectedId) || null

  // Heading from the last two points.
  const heading = path.length >= 2 ? bearing(path[path.length - 2], position) : 0

  // Arrow-key walking in simulator mode. N=0°, E=90°, S=180°, W=270°.
  useEffect(() => {
    if (source !== 'sim') return
    const onKey = (e) => {
      const dirs = { ArrowUp: 0, ArrowRight: 90, ArrowDown: 180, ArrowLeft: 270 }
      if (e.key in dirs) {
        e.preventDefault()
        step(dirs[e.key], e.shiftKey ? 3 : 0.75) // Shift = bigger stride
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [source, step])

  const decimals = adaptiveDecimals(lastStep)
  const selDecimals = 7

  return (
    <div className="app">
      <MapContainer
        center={START}
        zoom={20}
        maxZoom={22}
        zoomControl={false}
        className="map"
      >
        {showStreets && (
          <TileLayer
            attribution='&copy; OpenStreetMap contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            maxNativeZoom={19}
            maxZoom={22}
            opacity={layer === 'both' ? 0.55 : 1}
          />
        )}

        {showPlan && (
          <RotatedImageOverlay
            url={FLOORPLAN.url}
            corners={corners}
            opacity={0.95}
          />
        )}

        {/* Clickable room markers */}
        {showPlan &&
          roomLatLngs.map((r) => {
            const isSel = r.id === selectedId
            return (
              <CircleMarker
                key={r.id}
                center={r.latlng}
                radius={isSel ? 11 : 7}
                pathOptions={{
                  color: '#fff',
                  weight: 2,
                  fillColor: isSel ? '#f5a623' : '#6b4fff',
                  fillOpacity: 1,
                }}
                eventHandlers={{
                  click: () => setSelectedId((cur) => (cur === r.id ? null : r.id)),
                }}
              >
                <Tooltip direction="top" offset={[0, -6]} opacity={1} permanent>
                  {r.name}
                </Tooltip>
              </CircleMarker>
            )
          })}

        <GradientPath path={path} />

        {/* GPS accuracy halo (only meaningful for the real GPS source) */}
        {source === 'gps' && accuracy != null && (
          <Circle
            center={position}
            radius={accuracy}
            pathOptions={{ color: '#1a73e8', weight: 1, fillOpacity: 0.12 }}
          />
        )}

        {/* The "you are here" blue dot */}
        <CircleMarker
          center={position}
          radius={9}
          pathOptions={{
            color: '#fff',
            weight: 3,
            fillColor: '#1a73e8',
            fillOpacity: 1,
          }}
        />

        <FollowCamera position={position} follow={followRef.current} />
      </MapContainer>

      {/* ---- HUD overlay ---- */}
      <div className="hud">
        <div className="coords">
          <span className="label">LAT</span>
          <span className="value">{formatCoord(position[0], decimals)}</span>
          <span className="label">LNG</span>
          <span className="value">{formatCoord(position[1], decimals)}</span>
        </div>
        <div className="stats">
          <div>
            <span className="k">Heading</span>
            <span className="v">{Math.round(heading)}°</span>
          </div>
          <div>
            <span className="k">Last step</span>
            <span className="v">
              {lastStep == null ? '—' : `${lastStep.toFixed(2)} m`}
            </span>
          </div>
          <div>
            <span className="k">Total</span>
            <span className="v">{totalDistance.toFixed(1)} m</span>
          </div>
          <div>
            <span className="k">Accuracy</span>
            <span className="v">
              {accuracy == null ? 'sim' : `±${accuracy.toFixed(0)} m`}
            </span>
          </div>
        </div>
        {error && <div className="error">⚠ {error}</div>}
      </div>

      {/* ---- Selected room panel ---- */}
      {selected && (
        <div className="room-panel">
          <button className="close" onClick={() => setSelectedId(null)}>
            ✕
          </button>
          <div className="room-name">{selected.name}</div>
          <div className="room-rows">
            <div>
              <span className="k">Lat</span>
              <span className="v">{formatCoord(selected.latlng[0], selDecimals)}</span>
            </div>
            <div>
              <span className="k">Lng</span>
              <span className="v">{formatCoord(selected.latlng[1], selDecimals)}</span>
            </div>
            <div>
              <span className="k">Distance</span>
              <span className="v">
                {haversine(position, selected.latlng).toFixed(1)} m away
              </span>
            </div>
          </div>
        </div>
      )}

      {/* ---- Controls ---- */}
      <div className="controls">
        <div className="seg">
          {[
            ['streets', 'Streets'],
            ['plan', 'Floor plan'],
            ['both', 'Both'],
          ].map(([key, label]) => (
            <button
              key={key}
              className={layer === key ? 'on' : ''}
              onClick={() => setLayer(key)}
            >
              {label}
            </button>
          ))}
        </div>

        {showPlan && (
          <div className="rotate">
            <span className="k">Rotate plan</span>
            <input
              type="range"
              min={-180}
              max={180}
              step={1}
              value={rotationDeg}
              onChange={(e) => setRotationDeg(Number(e.target.value))}
            />
            <span className="v">{rotationDeg}°</span>
          </div>
        )}

        <div className="seg">
          <button
            className={source === 'sim' ? 'on' : ''}
            onClick={() => setSource('sim')}
          >
            Simulate
          </button>
          <button
            className={source === 'gps' ? 'on' : ''}
            onClick={() => setSource('gps')}
          >
            Real GPS
          </button>
        </div>
        <button className="reset" onClick={reset}>
          Reset path
        </button>

        {source === 'sim' && (
          <div className="dpad">
            <button onClick={() => step(0)} style={{ gridArea: 'up' }}>
              ▲
            </button>
            <button onClick={() => step(270)} style={{ gridArea: 'left' }}>
              ◀
            </button>
            <button onClick={() => step(90)} style={{ gridArea: 'right' }}>
              ▶
            </button>
            <button onClick={() => step(180)} style={{ gridArea: 'down' }}>
              ▼
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
