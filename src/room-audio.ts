import { useEffect, useState } from 'react'

function track(src: string, volume: number, loop = false) {
  const audio = new Audio()
  audio.preload = 'none'
  audio.src = src
  audio.volume = volume
  audio.loop = loop
  return audio
}

// Keep one pair of elements per mounted scene. An HTML audio element can
// only be bound to a Web Audio source once, even after disconnecting it.
export function useRoomAudio() {
  const [ambient] = useState(() =>
    track('/sound/Harris%20Heller%20-%20Ambient%20Gold.mp3', 0.45, true),
  )
  const [keyboard] = useState(() => track('/sound/typing.wav', 0.7))
  const [isPlaying, setPlaying] = useState(false)
  const [sampling, setSampling] = useState(false)
  useEffect(() => {
    function sync() {
      setPlaying(!ambient.paused)
      setSampling(!keyboard.paused)
    }
    const events = ['playing', 'pause', 'ended', 'error']
    for (const audio of [ambient, keyboard])
      for (const event of events) audio.addEventListener(event, sync)
    return () => {
      for (const audio of [ambient, keyboard]) {
        for (const event of events) audio.removeEventListener(event, sync)
        audio.pause()
      }
    }
  }, [ambient, keyboard])

  function toggleAmbient() {
    if (ambient.paused) void ambient.play().catch(() => setPlaying(false))
    else ambient.pause()
  }
  function playKeyboard() {
    keyboard.currentTime = 0
    void keyboard.play().catch(() => setSampling(false))
  }
  return { ambient, keyboard, isPlaying, sampling, toggleAmbient, playKeyboard }
}
