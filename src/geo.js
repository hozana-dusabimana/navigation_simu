// Geo math helpers.

const R = 6371000 // Earth radius in meters
const toRad = (d) => (d * Math.PI) / 180
const toDeg = (r) => (r * 180) / Math.PI

// Great-circle distance between two [lat, lng] points, in meters.
export function haversine([lat1, lng1], [lat2, lng2]) {
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(a))
}

// Initial bearing (degrees, 0 = north) from point A to point B.
export function bearing([lat1, lng1], [lat2, lng2]) {
  const y = Math.sin(toRad(lng2 - lng1)) * Math.cos(toRad(lat2))
  const x =
    Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
    Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(toRad(lng2 - lng1))
  return (toDeg(Math.atan2(y, x)) + 360) % 360
}

// Move `meters` from a [lat, lng] point along `bearingDeg`. Returns a new point.
// Used by the simulator to take a "step".
export function destination([lat, lng], bearingDeg, meters) {
  const d = meters / R
  const br = toRad(bearingDeg)
  const lat1 = toRad(lat)
  const lng1 = toRad(lng)
  const lat2 = Math.asin(
    Math.sin(lat1) * Math.cos(d) + Math.cos(lat1) * Math.sin(d) * Math.cos(br)
  )
  const lng2 =
    lng1 +
    Math.atan2(
      Math.sin(br) * Math.sin(d) * Math.cos(lat1),
      Math.cos(d) - Math.sin(lat1) * Math.sin(lat2)
    )
  return [toDeg(lat2), toDeg(lng2)]
}

// Adaptive coordinate formatting: the smaller your recent movement, the more
// decimals we show — so each footstep visibly changes the displayed number.
// ~ decimals -> ground resolution:  5=1.1m  6=11cm  7=11mm  8=1.1mm
export function adaptiveDecimals(lastStepMeters) {
  if (lastStepMeters == null) return 6
  if (lastStepMeters < 0.5) return 8
  if (lastStepMeters < 2) return 7
  if (lastStepMeters < 10) return 6
  return 5
}

export function formatCoord(value, decimals) {
  return value.toFixed(decimals)
}

// Build a Leaflet LatLngBounds ([[south, west],[north, east]]) for a rectangle
// of the given real-world size (meters), centered on `center`. Used to pin a
// floor-plan image onto real coordinates.
export function boundsFromCenter([lat, lng], widthMeters, heightMeters) {
  const dLat = (heightMeters / 2 / R) * (180 / Math.PI)
  const dLng =
    (widthMeters / 2 / (R * Math.cos(toRad(lat)))) * (180 / Math.PI)
  return [
    [lat - dLat, lng - dLng], // south-west
    [lat + dLat, lng + dLng], // north-east
  ]
}

// --- Building-local coordinate frame ---------------------------------------
// We describe rooms and the floor-plan corners in meters within the building's
// own frame (x = east, y = north, origin at the building center), then rotate
// by `rotationDeg` (clockwise, 0 = building aligned to true north) and project
// onto real lat/lng. This makes rooms AND the plan image rotate together.

// Rotate a (east, north) vector clockwise by `deg`.
export function rotateVec(east, north, deg) {
  const t = toRad(deg)
  return {
    east: east * Math.cos(t) + north * Math.sin(t),
    north: -east * Math.sin(t) + north * Math.cos(t),
  }
}

// Convert a local meter offset (already rotated) to lat/lng around `center`.
export function localToLatLng([lat, lng], eastM, northM) {
  const dLat = (northM / R) * (180 / Math.PI)
  const dLng = (eastM / (R * Math.cos(toRad(lat)))) * (180 / Math.PI)
  return [lat + dLat, lng + dLng]
}

// Place a point given in building-local meters (pre-rotation) onto lat/lng.
export function placeLocal(center, eastM, northM, rotationDeg) {
  const r = rotateVec(eastM, northM, rotationDeg)
  return localToLatLng(center, r.east, r.north)
}

// The three corners (top-left, top-right, bottom-left) of a W×H building,
// rotated, as lat/lng — what a rotated image overlay needs to anchor itself.
export function floorplanCorners(center, widthM, heightM, rotationDeg) {
  const w = widthM / 2
  const h = heightM / 2
  return {
    tl: placeLocal(center, -w, h, rotationDeg),
    tr: placeLocal(center, w, h, rotationDeg),
    bl: placeLocal(center, -w, -h, rotationDeg),
  }
}
