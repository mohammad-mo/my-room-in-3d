import { useEffect, useState } from 'react'
import * as T from 'three'

// Approximate solar elevation for Tehran. Using UTC means the visitor's
// local timezone doesn't affect sunrise and sunset in the room.
function elevationAt(date: Date) {
  const n = (date.getTime() - Date.UTC(date.getUTCFullYear(), 0, 1)) / 86400000
  const rad = Math.PI / 180
  const b = (2 * Math.PI * (n - 80)) / 365.25
  const equation = 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b)
  const angle =
    (date.getUTCHours() * 15 + date.getUTCMinutes() / 4 + 51.39 + equation / 4 - 180) *
    rad
  const latitude = 35.69 * rad,
    declination = 23.44 * rad * Math.sin(b)
  const elevation =
    Math.asin(
      Math.sin(latitude) * Math.sin(declination) +
        Math.cos(latitude) * Math.cos(declination) * Math.cos(angle),
    ) / rad
  return elevation
}
export function sunlight(date: Date) {
  return T.MathUtils.smoothstep(elevationAt(date), -5, 9)
}
const localTime = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Tehran',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})
function sky() {
  const date = new Date()
  const [hours, minutes] = localTime.format(date).split(':').map(Number)
  const hour = hours + minutes / 60
  const elevation = elevationAt(date)
  return {
    summer: date.getUTCMonth() >= 5 && date.getUTCMonth() <= 7,
    golden:
      hour > 12
        ? T.MathUtils.smoothstep(elevation, -4, 2) *
          (1 - T.MathUtils.smoothstep(elevation, 2, 12))
        : 0,
    light: sunlight(date),
    late: hour < 5,
    x: 105 * Math.sin(((12 - hour) * Math.PI) / 12),
  }
}
export function useSun() {
  const [sun, setSun] = useState(sky)
  useEffect(() => {
    const refresh = () => setSun(sky())
    const id = setInterval(refresh, 60000)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])
  return sun
}
