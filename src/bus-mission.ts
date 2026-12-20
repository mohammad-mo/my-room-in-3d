import { useSyncExternalStore } from 'react'

export const starGoal = 20
const storageKey = 'desk.missing-bus.v1'
type Stage = 'parked' | 'missing' | 'searching' | 'following' | 'rescued'
type Progress = { stage: Stage; stars: number }

function load(): Progress {
  try {
    const saved = localStorage.getItem(storageKey)
    if (saved) {
      const { stage, stars } = JSON.parse(saved)
      if (['missing', 'searching', 'following', 'rescued'].includes(stage))
        return { stage, stars: starGoal }
      if (Number.isInteger(stars) && stars >= 0 && stars < starGoal)
        return { stage: 'parked', stars }
    }
  } catch {}
  return { stage: 'parked', stars: 0 }
}

// Both canvases unmount during navigation. Keep progress in memory too so
// the round trip works even when the browser blocks storage.
let progress = load()
const listeners = new Set<() => void>()
function save(stage: Stage, stars = starGoal) {
  progress = { stage, stars }
  try {
    localStorage.setItem(storageKey, JSON.stringify(progress))
  } catch {}
  for (const listener of listeners) listener()
}
function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
export const busProgress = () => progress
export const useBusStage = () => useSyncExternalStore(subscribe, () => progress.stage)

export function collectStar() {
  if (progress.stage !== 'parked') return false
  const stars = progress.stars + 1
  save(stars === starGoal ? 'missing' : 'parked', stars)
  return stars === starGoal
}

export function turnRoomKey() {
  if (progress.stage === 'missing') save('searching')
  location.hash = '#room'
}

export function findBus() {
  if (progress.stage === 'searching') save('following')
}

let homecoming = false
export function bringBusHome() {
  if (progress.stage !== 'following') return
  homecoming = true
  save('rescued')
  location.hash = '#desk'
}
export function takeHomecoming() {
  const pending = homecoming
  homecoming = false
  return pending
}
