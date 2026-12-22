import { useEffect, useState } from 'react'

export function read<T>(key: string, fallback: T, valid: (value: unknown) => boolean): T {
  try {
    const raw = localStorage.getItem(`desk.${key}`)
    if (raw !== null) {
      const value = JSON.parse(raw)
      if (valid(value)) return value
    }
  } catch {
    /* Private browsing or a damaged entry. */
  }
  return fallback
}
export function save(key: string, value: unknown) {
  try {
    localStorage.setItem(`desk.${key}`, JSON.stringify(value))
  } catch {
    /* Session only. */
  }
}
export function usePreference<T extends string | boolean | null>(
  key: string,
  initial: T,
  allowed: readonly T[],
) {
  const [value, setValue] = useState<T>(() =>
    read(key, initial, (v) => allowed.some((item) => item === v)),
  )
  useEffect(() => save(key, value), [key, value])
  return [value, setValue] as const
}
export const switches = [null, true, false] as const

export function useVisit(ready: boolean) {
  const [previous] = useState(() =>
    read(
      'visit',
      { count: 0, time: 0 },
      (v) =>
        !!v &&
        typeof v === 'object' &&
        'count' in v &&
        Number.isSafeInteger(v.count) &&
        'time' in v &&
        Number.isFinite(v.time),
    ),
  )
  useEffect(() => {
    if (ready) save('visit', { count: previous.count + 1, time: Date.now() })
  }, [previous, ready])
  const days = Math.floor((Date.now() - previous.time) / 86400000)
  return {
    count: previous.count + 1,
    days: previous.count ? days : 0,
    greeting: !previous.count
      ? ''
      : days > 1
        ? `It's been ${days} days. Coffee?`
        : 'Hey, you’re back!',
  }
}

export function useMonitorSleep(enabled: boolean) {
  const [sleep, setSleep] = useState(false)
  useEffect(() => {
    setSleep(false)
    if (!enabled) return
    const timeout = 90000
    let last = Date.now()
    let timer = window.setTimeout(check, timeout)
    function check() {
      const left = last + timeout - Date.now()
      if (left > 0) timer = window.setTimeout(check, left)
      else {
        timer = 0
        setSleep(true)
      }
    }
    function wake() {
      last = Date.now()
      if (timer) return
      setSleep(false)
      timer = window.setTimeout(check, timeout)
    }
    const events = ['pointermove', 'pointerdown', 'keydown', 'wheel', 'visibilitychange']
    for (const name of events)
      document.addEventListener(name, wake, { capture: true, passive: true })
    return () => {
      clearTimeout(timer)
      for (const name of events) document.removeEventListener(name, wake, true)
    }
  }, [enabled])
  return enabled && sleep
}
