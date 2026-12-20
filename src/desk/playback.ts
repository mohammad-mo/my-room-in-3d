import { useCallback, useEffect, useState } from 'react'
import * as T from 'three'
import { useRoomAudio } from '../room-audio'
import { coaster, coffeeHeight } from './coffee'
import { speakerX } from './shelf'

// Created on the first user gesture. Mix once, then send the left and right
// channels to separate emitters. Explicit stereo also upmixes mono clips.
function soundStage(media: HTMLMediaElement[], voice: HTMLAudioElement) {
  const listener = new T.AudioListener()
  const ctx = listener.context
  const mix = ctx.createGain()
  mix.channelCount = 2
  mix.channelCountMode = 'explicit'
  const sources = media.map((element) => ctx.createMediaElementSource(element))
  for (const source of sources) source.connect(mix)
  const split = ctx.createChannelSplitter(2)
  mix.connect(split)
  const speakers = speakerX.map((x, channel) => {
    const input = ctx.createGain()
    split.connect(input, channel)
    const speaker = new T.PositionalAudio(listener)
    speaker.position.set(x, 29, -26)
    speaker.setRefDistance(105).setRolloffFactor(0.34).setVolume(0.76)
    speaker.setNodeSource(input)
    return speaker
  })
  // The console's little piezo beep originates at the console itself.
  const buzzer = new T.PositionalAudio(listener)
  buzzer.position.set(-69, 19, -10)
  // A first click can arrive before the first rendered audio frame.
  buzzer.panner.panningModel = 'equalpower'
  const envelope = ctx.createGain()
  buzzer.setRefDistance(160).setRolloffFactor(0.22).setNodeSource(envelope)
  buzzer.updateMatrixWorld(true)
  function beep() {
    const t = ctx.currentTime + 0.02
    const tone = ctx.createOscillator()
    tone.frequency.value = 2200
    tone.connect(envelope)
    envelope.gain.cancelScheduledValues(t)
    envelope.gain.setValueAtTime(0, t)
    envelope.gain.linearRampToValueAtTime(0.092, t + 0.004)
    envelope.gain.setValueAtTime(0.092, t + 0.125)
    envelope.gain.exponentialRampToValueAtTime(0.0001, t + 0.163)
    tone.start(t)
    tone.stop(t + 0.17)
    tone.onended = () => tone.disconnect()
  }
  const mug = new T.PositionalAudio(listener)
  mug.position.set(coaster[0], coaster[1] + coffeeHeight, coaster[2])
  mug.setRefDistance(175).setRolloffFactor(0.27).setMediaElementSource(voice)
  mug.updateMatrixWorld(true)
  const emitters = [...speakers, buzzer, mug]
  function dispose() {
    for (const node of [...sources, mix, split, listener.gain]) node.disconnect()
    for (const sound of emitters) {
      sound.disconnect()
      sound.gain.disconnect()
    }
  }
  return { listener, emitters, beep, dispose }
}

// Leave the power indicators in view briefly before moving toward the panel.
export const powerDelay = 240

type Phase = 'off' | 'starting' | 'playing' | 'paused' | 'error'

export function usePlayback() {
  const music = useRoomAudio()
  const [voice] = useState(() => new Audio('/sound/joey.mp3'))
  const [video] = useState(() => {
    const element = document.createElement('video')
    element.playsInline = true
    element.preload = 'none'
    element.volume = 0.8
    return element
  })
  const [muted, setMuted] = useState(false)
  const [phase, setPhase] = useState<Phase>('off')
  const [stage, setStage] = useState<ReturnType<typeof soundStage>>()
  function enableAudio(withBeep = false) {
    const rig = stage ?? soundStage([music.ambient, music.keyboard, video], voice)
    if (!stage) setStage(rig)
    void rig.listener.context.resume().then(() => {
      if (withBeep) rig.beep()
    })
  }

  const stop = useCallback(() => {
    video.pause()
    setPhase('off')
  }, [video])
  useEffect(() => {
    video.onended = stop
    video.onerror = () => {
      setPhase('error')
    }
    video.onpause = () => setPhase((p) => (p === 'playing' ? 'paused' : p))
    video.onplaying = () => {
      if (!video.paused) setPhase('playing')
    }
    return () => {
      video.onended = video.onerror = video.onpause = video.onplaying = null
      video.pause()
      video.removeAttribute('src')
      video.load()
    }
  }, [video, stop])
  useEffect(() => () => stage?.dispose(), [stage])
  useEffect(
    () => () => {
      voice.pause()
    },
    [voice],
  )
  function greet() {
    if (phase !== 'off') return
    enableAudio()
    voice.currentTime = 0
    void voice.play().catch(() => {})
  }

  function play() {
    void video.play().catch((e: DOMException) => {
      if (e.name !== 'AbortError')
        setPhase(e.name === 'NotAllowedError' ? 'paused' : 'error')
    })
  }
  function power() {
    if (phase !== 'off' && phase !== 'error') return
    voice.pause()
    music.ambient.pause()
    music.keyboard.pause()
    enableAudio(true)
    setPhase('starting')
    video.muted = false
    setMuted(false)
    // Start once, in the user's gesture. A delayed second play after a
    // synchronous pause can be rejected or race the previous decode.
    if (!video.src || video.error) video.src = '/video/arthur-morgan.mp4'
    else video.currentTime = 0
    play()
  }
  function toggleVideo() {
    if (phase === 'error') return power()
    if (phase === 'paused') {
      enableAudio()
      play()
    } else if (phase === 'playing') video.pause()
  }
  function toggleSound() {
    if (phase !== 'off') {
      video.muted = !video.muted
      setMuted(video.muted)
    } else {
      enableAudio()
      music.toggleAmbient()
    }
  }
  function sample() {
    if (phase !== 'off') return
    enableAudio()
    music.playKeyboard()
  }
  return {
    video,
    stage,
    phase,
    muted,
    stop,
    power,
    greet,
    toggleVideo,
    toggleSound,
    sample,
    playing: music.isPlaying,
    notes: music.isPlaying || music.sampling,
  }
}

export type Playback = ReturnType<typeof usePlayback>
