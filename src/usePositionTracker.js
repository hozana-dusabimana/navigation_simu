import { useCallback, useEffect, useRef, useState } from 'react'
import { haversine, destination } from './geo'

// Discard GPS fixes that barely moved AND have huge error — that's jitter, not
// a step. Without this your dot dances around indoors while you stand still.
const MIN_STEP_METERS = 0.4

/**
 * Tracks position from one of two sources:
 *   - 'gps': the real browser Geolocation API (accurate outdoors, jittery indoors)
 *   - 'sim': a simulated walker you drive with the arrow keys / on-screen pad
 *
 * Returns { position, path, accuracy, lastStep, totalDistance, source,
 *           setSource, error, step, reset }
 */
export function usePositionTracker(initialCenter) {
  const [source, setSource] = useState('sim')
  const [position, setPosition] = useState(initialCenter)
  const [accuracy, setAccuracy] = useState(null) // meters, GPS only
  const [path, setPath] = useState([initialCenter])
  const [times, setTimes] = useState(() => [Date.now()]) // ms per path point
  const [lastStep, setLastStep] = useState(null) // meters since previous fix
  const [totalDistance, setTotalDistance] = useState(0)
  const [error, setError] = useState(null)

  const positionRef = useRef(initialCenter)

  // Commit a new position if it represents real movement.
  const commit = useCallback((next, acc = null) => {
    const prev = positionRef.current
    const moved = haversine(prev, next)
    if (acc != null) setAccuracy(acc)
    // For GPS, ignore sub-step jitter unless accuracy is good.
    if (moved < MIN_STEP_METERS && acc != null && acc > 8) return
    positionRef.current = next
    setPosition(next)
    setLastStep(moved)
    setTotalDistance((d) => d + moved)
    setPath((p) => [...p, next])
    setTimes((t) => [...t, Date.now()])
  }, [])

  // --- Real GPS source ---
  useEffect(() => {
    if (source !== 'gps') return
    if (!('geolocation' in navigator)) {
      setError('Geolocation is not supported by this browser.')
      return
    }
    setError(null)
    const id = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude, longitude, accuracy: acc } = pos.coords
        commit([latitude, longitude], acc)
      },
      (err) => setError(err.message),
      { enableHighAccuracy: true, maximumAge: 0, timeout: 10000 }
    )
    return () => navigator.geolocation.clearWatch(id)
  }, [source, commit])

  // --- Simulator: take a step of `meters` toward `bearingDeg` ---
  const step = useCallback(
    (bearingDeg, meters = 0.75) => {
      const next = destination(positionRef.current, bearingDeg, meters)
      commit(next, null)
    },
    [commit]
  )

  const reset = useCallback(() => {
    positionRef.current = initialCenter
    setPosition(initialCenter)
    setPath([initialCenter])
    setTimes([Date.now()])
    setLastStep(null)
    setTotalDistance(0)
    setAccuracy(null)
  }, [initialCenter])

  return {
    position,
    path,
    times,
    accuracy,
    lastStep,
    totalDistance,
    source,
    setSource,
    error,
    step,
    reset,
  }
}
