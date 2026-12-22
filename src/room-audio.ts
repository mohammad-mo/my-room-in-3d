import { useEffect, useState } from 'react'
import { media, source } from './desk/preload'

export function track(src: string, volume: number, loop = false) {
  const audio = new Audio()
  audio.preload = 'none'
  audio.dataset.path = src
  audio.volume = volume
  audio.loop = loop
  return audio
}

function prepare(clip: HTMLAudioElement) {
  const path = clip.dataset.path
  if (!path) return
  const url = source(path)
  if (!clip.src || clip.error || (!clip.currentTime && clip.getAttribute('src') !== url))
    clip.src = url
}

export function playOnce(clip: HTMLAudioElement) {
  // paused is already false while the first play() is buffering.
  if (!clip.paused && !clip.ended) return
  prepare(clip)
  if (clip.currentTime) clip.currentTime = 0
  void clip.play().catch(() => {})
}

// Keep separate elements per mounted scene. An HTML audio element can
// only be bound to a Web Audio source once, even after disconnecting it.
export function useRoomAudio() {
  const [ambient] = useState(() => track(media.ambient, 0.45, true))
  const [keyboard] = useState(() => track(media.keyboard, 0.7))
  const [voice] = useState(() => track(media.voice, 1))
  const [isPlaying, setPlaying] = useState(false)
  useEffect(() => {
    function sync() {
      setPlaying(!ambient.paused)
    }
    const events = ['playing', 'pause', 'ended', 'error']
    for (const event of events) ambient.addEventListener(event, sync)
    return () => {
      for (const event of events) ambient.removeEventListener(event, sync)
      for (const audio of [ambient, keyboard, voice]) audio.pause()
    }
  }, [ambient, keyboard, voice])

  function toggleAmbient() {
    if (!ambient.paused) return ambient.pause()
    prepare(ambient)
    void ambient.play().catch(() => setPlaying(false))
  }
  return {
    ambient,
    keyboard,
    voice,
    isPlaying,
    toggleAmbient,
    playKeyboard: () => playOnce(keyboard),
    playGreeting: () => playOnce(voice),
  }
}
