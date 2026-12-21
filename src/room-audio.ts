import { useEffect, useState } from 'react'

function track(src: string, volume: number, loop = false) {
  const audio = new Audio()
  audio.preload = 'none'
  audio.src = src
  audio.volume = volume
  audio.loop = loop
  return audio
}

export function playOnce(clip: HTMLAudioElement) {
  // paused is already false while the first play() is buffering.
  if (!clip.paused && !clip.ended) return
  if (clip.currentTime) clip.currentTime = 0
  void clip.play().catch(() => {})
}

// Keep separate elements per mounted scene. An HTML audio element can
// only be bound to a Web Audio source once, even after disconnecting it.
export function useRoomAudio() {
  const [ambient] = useState(() =>
    track('/sound/Harris%20Heller%20-%20Ambient%20Gold.mp3', 0.45, true),
  )
  const [keyboard] = useState(() => track('/sound/typing.wav', 0.7))
  const [voice] = useState(() => track('/sound/joey.mp3', 1))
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
    if (ambient.paused) void ambient.play().catch(() => setPlaying(false))
    else ambient.pause()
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
