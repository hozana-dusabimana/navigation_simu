import { useCallback, useEffect, useRef, useState } from 'react'

// Relative timeline (ms from start). Uses recorded timestamps when they're
// usable (present, same length, strictly increasing); otherwise falls back to a
// constant 600 ms per segment so imported paths without timing still replay.
function relativeTimes(points, times) {
  if (times && times.length === points.length) {
    const t0 = times[0]
    const rel = times.map((t) => t - t0)
    let ok = rel[rel.length - 1] > 0
    for (let i = 1; i < rel.length && ok; i++) if (rel[i] <= rel[i - 1]) ok = false
    if (ok) return rel
  }
  return points.map((_, i) => i * 600)
}

// Interpolate the position along the path at playhead time `ms`.
function posAt(points, rel, ms) {
  const total = rel[rel.length - 1]
  if (ms <= 0) return points[0]
  if (ms >= total) return points[points.length - 1]
  let i = 1
  while (i < rel.length && rel[i] < ms) i++
  const f = (ms - rel[i - 1]) / (rel[i] - rel[i - 1] || 1)
  const [a0, a1] = points[i - 1]
  const [b0, b1] = points[i]
  return [a0 + (b0 - a0) * f, a1 + (b1 - a1) * f]
}

/**
 * Drives replay of a saved trip: load it, then play/pause/stop. Exposes the
 * animated marker position and progress (0..1) for rendering.
 */
export function useReplay() {
  const [trip, setTrip] = useState(null) // { points, rel, name }
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(1)
  const [marker, setMarker] = useState(null)
  const [progress, setProgress] = useState(0)

  const playheadRef = useRef(0)
  const lastFrameRef = useRef(0)
  const rafRef = useRef(0)

  const load = useCallback((t) => {
    if (!t || t.points.length < 2) return
    const rel = relativeTimes(t.points, t.times)
    setTrip({ points: t.points, rel, name: t.name })
    setMarker(t.points[0])
    setProgress(0)
    setPlaying(false)
    playheadRef.current = 0
  }, [])

  const clear = useCallback(() => {
    setPlaying(false)
    setTrip(null)
    setMarker(null)
    setProgress(0)
    playheadRef.current = 0
  }, [])

  const play = useCallback(() => {
    if (!trip) return
    if (progress >= 1) playheadRef.current = 0 // restart from the top
    setPlaying(true)
  }, [trip, progress])

  const pause = useCallback(() => setPlaying(false), [])

  const stop = useCallback(() => {
    setPlaying(false)
    playheadRef.current = 0
    setProgress(0)
    if (trip) setMarker(trip.points[0])
  }, [trip])

  useEffect(() => {
    if (!playing || !trip) return
    const total = trip.rel[trip.rel.length - 1]
    lastFrameRef.current = performance.now()
    const tick = (now) => {
      playheadRef.current += (now - lastFrameRef.current) * speed
      lastFrameRef.current = now
      if (playheadRef.current >= total) {
        setMarker(trip.points[trip.points.length - 1])
        setProgress(1)
        setPlaying(false)
        return
      }
      setMarker(posAt(trip.points, trip.rel, playheadRef.current))
      setProgress(playheadRef.current / total)
      rafRef.current = requestAnimationFrame(tick)
    }
    rafRef.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafRef.current)
  }, [playing, trip, speed])

  return { trip, marker, progress, playing, speed, setSpeed, load, clear, play, pause, stop }
}
