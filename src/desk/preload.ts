// Keep completed downloads for this page's lifetime. Media elements can seek in
// the local blob even if the network disappears or ignores HTTP range requests.
export const media = {
  objects: '/sound/objects.wav',
  mouse: '/sound/mouse.wav',
  keyboard: '/sound/typing.wav',
  voice: '/sound/joey.mp3',
  rain: '/sound/window.mp3',
  ambient: '/sound/Harris%20Heller%20-%20Ambient%20Gold.mp3',
  video: '/video/arthur-morgan.mp4',
}
const files = new Map<string, string>()
const pending = new Map<string, Promise<string>>()

export function source(path: string) {
  return files.get(path) ?? path
}

export function download(path: string): Promise<string> {
  const cached = files.get(path)
  if (cached) return Promise.resolve(cached)
  const active = pending.get(path)
  if (active) return active
  const task = fetch(path, { signal: AbortSignal.timeout(180000), priority: 'low' })
    .then(async (response) => {
      if (
        response.status !== 200 ||
        response.headers.get('content-type')?.includes('text/html')
      )
        throw Error('Media unavailable')
      const data = await response.blob()
      if (!data.size) throw Error('Empty media')
      const url = URL.createObjectURL(data)
      files.set(path, url)
      return url
    })
    .finally(() => pending.delete(path))
  pending.set(path, task)
  return task
}

export function warmMedia() {
  let disposed = false
  let retry = 0
  async function warm(attempt = 0) {
    if (!navigator.onLine || disposed) return
    const queue = Object.values(media).filter((path) => !files.has(path))
    async function worker() {
      while (queue.length && !disposed && navigator.onLine) {
        const path = queue.shift()
        if (path) await download(path).catch(() => {})
      }
    }
    await Promise.all([worker(), worker()])
    if (!disposed && attempt < 2 && files.size < Object.keys(media).length)
      retry = window.setTimeout(() => warm(attempt + 1), 3000 * (attempt + 1))
  }
  function start() {
    clearTimeout(retry)
    void warm()
  }
  const id = requestAnimationFrame(start)
  window.addEventListener('online', start)
  return () => {
    disposed = true
    cancelAnimationFrame(id)
    clearTimeout(retry)
    window.removeEventListener('online', start)
  }
}
