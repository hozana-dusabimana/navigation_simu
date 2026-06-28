import { useEffect, useRef } from 'react'
import { useMap } from 'react-leaflet'
import L from 'leaflet'

// Pixel basis the affine matrix maps FROM. Any consistent value works since the
// transform is affine; using the SVG's natural size keeps numbers intuitive.
const BASE_W = 1000
const BASE_H = 700

/**
 * A floor-plan image anchored to three real-world corners (top-left, top-right,
 * bottom-left), so it can be rotated/skewed to match a building that isn't
 * aligned to north. Leaflet's built-in ImageOverlay only does axis-aligned
 * rectangles; this maps the image with a CSS matrix recomputed on every move.
 */
export default function RotatedImageOverlay({ url, corners, opacity = 0.95 }) {
  const map = useMap()
  const imgRef = useRef(null)

  // Create / tear down the <img> inside the overlay pane (same pane the path
  // and markers live in, so everything stays pixel-aligned).
  useEffect(() => {
    const pane = map.getPane('overlayPane')
    const img = L.DomUtil.create('img', 'rotated-overlay', pane)
    img.src = url
    img.alt = 'floor plan'
    img.style.position = 'absolute'
    img.style.transformOrigin = '0 0'
    img.style.width = `${BASE_W}px`
    img.style.height = `${BASE_H}px`
    img.style.pointerEvents = 'none'
    img.style.opacity = String(opacity)
    imgRef.current = img
    return () => {
      L.DomUtil.remove(img)
      imgRef.current = null
    }
  }, [map, url])

  useEffect(() => {
    const img = imgRef.current
    if (img) img.style.opacity = String(opacity)
  }, [opacity])

  // Reproject the image whenever the map moves or zooms.
  useEffect(() => {
    function reset() {
      const img = imgRef.current
      if (!img) return
      const tl = map.latLngToLayerPoint(corners.tl)
      const tr = map.latLngToLayerPoint(corners.tr)
      const bl = map.latLngToLayerPoint(corners.bl)
      // Affine map: (0,0)->tl, (BASE_W,0)->tr, (0,BASE_H)->bl
      const a = (tr.x - tl.x) / BASE_W
      const b = (tr.y - tl.y) / BASE_W
      const c = (bl.x - tl.x) / BASE_H
      const d = (bl.y - tl.y) / BASE_H
      img.style.transform = `matrix(${a},${b},${c},${d},${tl.x},${tl.y})`
    }
    reset()
    map.on('move zoom viewreset zoomend moveend', reset)
    return () => map.off('move zoom viewreset zoomend moveend', reset)
  }, [map, corners])

  return null
}
