import { useCallback, useEffect, useRef, useState } from 'react'
import { haversine, destination } from './geo'

// GPS indoors reports your position jumping several meters every second even
// while you stand still. To kill that, we only count a fix as real movement if
// you've moved further than the noise floor — which scales with the accuracy
// the chip itself reports (worse accuracy => bigger dead-zone).
const MIN_STEP_METERS = 0.4 // floor used by the simulator
const GPS_NOISE_FACTOR = 0.6 // dead-zone = accuracy * this
const GPS_MAX_GATE = 25 // ...but never freeze movement beyond this many meters
const GPS_SMOOTH = 0.5 // 0..1 blend toward each accepted fix (lower = steadier)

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

  // Append an accepted position. Gating/smoothing already happened upstream.
  const commit = useCallback((next, acc = null) => {
    const prev = positionRef.current
    const moved = haversine(prev, next)
    if (acc != null) setAccuracy(acc)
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
    let primed = false // first fix snaps; later fixes are gated + smoothed
    const id = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude, longitude, accuracy: acc } = pos.coords
        const fix = [latitude, longitude]
        setAccuracy(acc)

        // First real fix: jump straight there and start the trail fresh, so we
        // don't draw a line from the default start point to your real location.
        if (!primed) {
          primed = true
          positionRef.current = fix
          setPosition(fix)
          setPath([fix])
          setTimes([Date.now()])
          setTotalDistance(0)
          setLastStep(null)
          return
        }

        // Noise gate: ignore fixes within the dead-zone — that's jitter, not a
        // step. This is what stops the dot dancing while you sit still.
        const moved = haversine(positionRef.current, fix)
        const gate = Math.min(
          GPS_MAX_GATE,
          Math.max(MIN_STEP_METERS, acc * GPS_NOISE_FACTOR)
        )
        if (moved < gate) return

        // Accepted as real movement — ease toward it to damp the remaining jump.
        const prev = positionRef.current
        const smoothed = [
          prev[0] + (fix[0] - prev[0]) * GPS_SMOOTH,
          prev[1] + (fix[1] - prev[1]) * GPS_SMOOTH,
        ]
        commit(smoothed, acc)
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
