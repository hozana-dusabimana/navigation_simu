// Rooms described in the building's LOCAL frame: meters east (+x) and north
// (+y) from the building center. These are derived from floorplan.svg, whose
// 1000×700 px canvas maps to 50×35 m (20 px per meter), origin at the center.
//   east  = px / 20 - 25
//   north = 17.5 - py / 20
// Because they're local, they rotate together with the plan automatically.
export const ROOMS = [
  { id: 'a', name: 'Room A', east: -18.5, north: 8.5 },
  { id: 'b', name: 'Room B', east: -7.5, north: 8.5 },
  { id: 'lobby', name: 'Lobby', east: 5.5, north: 8.5 },
  { id: 'c', name: 'Room C', east: 18.5, north: 8.5 },
  { id: 'o1', name: 'Office 1', east: -16.5, north: -10 },
  { id: 'o2', name: 'Office 2', east: -4, north: -10 },
  { id: 'o3', name: 'Office 3', east: 6, north: -10 },
  { id: 'kitchen', name: 'Kitchen', east: 17.5, north: -10 },
]
