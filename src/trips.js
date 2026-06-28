// Saved walks ("trips"), persisted to localStorage, with GeoJSON import/export.
// A trip is: { id, name, points: [[lat,lng],...], times: [ms,...] | null }

const KEY = 'navsimu.trips'

function newId() {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : String(Date.now()) + Math.round(performance.now())
}

export function loadTrips() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || []
  } catch {
    return []
  }
}

function persist(trips) {
  localStorage.setItem(KEY, JSON.stringify(trips))
  return trips
}

export function addTrip(trip) {
  const t = { ...trip, id: trip.id || newId() }
  return persist([t, ...loadTrips()])
}

export function removeTrip(id) {
  return persist(loadTrips().filter((t) => t.id !== id))
}

// --- GeoJSON ---------------------------------------------------------------
// GeoJSON is [lng, lat] order; our app uses [lat, lng], so we swap on both
// sides. Per-point timestamps ride along in feature.properties.times.
export function tripToGeoJSON(trip) {
  return {
    type: 'Feature',
    properties: { name: trip.name, times: trip.times || null },
    geometry: {
      type: 'LineString',
      coordinates: trip.points.map(([lat, lng]) => [lng, lat]),
    },
  }
}

export function geoJSONToTrip(gj, name) {
  const feat = gj.type === 'FeatureCollection' ? gj.features[0] : gj
  const coords = feat.geometry.coordinates
  return {
    id: newId(),
    name: name || feat.properties?.name || 'Imported trip',
    points: coords.map(([lng, lat]) => [lat, lng]),
    times: feat.properties?.times || null,
  }
}

export function downloadGeoJSON(trip) {
  const blob = new Blob([JSON.stringify(tripToGeoJSON(trip), null, 2)], {
    type: 'application/geo+json',
  })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${(trip.name || 'trip').replace(/\s+/g, '_')}.geojson`
  a.click()
  URL.revokeObjectURL(url)
}
