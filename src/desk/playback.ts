import { useCallback, useEffect, useRef, useState } from 'react'
import * as T from 'three'
import { playOnce, track, useRoomAudio } from '../room-audio'
import { coaster, coffeeHeight } from './coffee'
import { read, save } from './memory'
import { busPosition } from './miniatures'
import { doubleClickGap } from './peripherals'
import { download, media, source } from './preload'
import { speakerX } from './shelf'
import {
  bassMeter,
  chime,
  chirp,
  doubleHonk,
  driveSound,
  oneShot,
  shortCircuit,
} from './sounds'
import { lampBase } from './tvarhand'

// Offset and duration in seconds in the same mono recording, then desk position.
const cues = {
  mic: [0, 0.35, -75, 35, 18],
  pad: [0.57, 0.2, -39.7, 3, -4.13],
  on: [0.78, 0.17, ...lampBase],
  off: [0.96, 0.17, ...lampBase],
  phone: [1.14, 0.46, 30, 11, 0],
  drawerOpen: [1.65, 0.78, -58, -14, 51],
  drawerClose: [2.43, 0.99, -58, -14, 51],
} as const
type Cue = keyof typeof cues

// Created on the first user gesture. Mix once, then send the left and right
// channels to separate emitters. Explicit stereo also upmixes mono clips.
function soundStage(
  channels: HTMLMediaElement[],
  voice: HTMLAudioElement,
  keyboard: HTMLAudioElement,
  mouse: HTMLAudioElement,
) {
  const listener = new T.AudioListener()
  const ctx = listener.context
  const mix = ctx.createGain()
  mix.channelCount = 2
  mix.channelCountMode = 'explicit'
  const sources = channels.map((element) => ctx.createMediaElementSource(element))
  for (const source of sources) source.connect(mix)
  const split = ctx.createChannelSplitter(2)
  mix.connect(split)
  const meters: ReturnType<typeof bassMeter>[] = []
  const speakers = speakerX.map((x, channel) => {
    const input = ctx.createGain()
    split.connect(input, channel)
    meters.push(bassMeter(input))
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
  function beep(delay: number) {
    const t = ctx.currentTime + delay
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
    return tone
  }
  const mug = new T.PositionalAudio(listener)
  mug.position.set(coaster[0], coaster[1] + coffeeHeight, coaster[2])
  mug.setRefDistance(175).setRolloffFactor(0.27).setMediaElementSource(voice)
  mug.updateMatrixWorld(true)
  const keys = new T.PositionalAudio(listener)
  keys.position.set(-5, 1.5, 21)
  keys.setRefDistance(175).setRolloffFactor(0.27).setMediaElementSource(keyboard)
  keys.updateMatrixWorld(true)
  const click = new T.PositionalAudio(listener)
  click.position.set(27, 2, 16.3)
  click.setRefDistance(175).setRolloffFactor(0.27).setMediaElementSource(mouse)
  click.updateMatrixWorld(true)
  // Route the second press through the same spatial emitter.
  const secondClick = ctx.createDelay()
  secondClick.delayTime.value = doubleClickGap / 1000
  click.source?.connect(secondClick).connect(click.panner)
  let echoEnds = 0
  function finishClick() {
    echoEnds = ctx.currentTime + secondClick.delayTime.value
  }
  mouse.addEventListener('ended', finishClick)
  const drive = new T.PositionalAudio(listener)
  const rollers = ctx.createGain()
  drive.position.set(-64.5, 9.52, -9)
  drive.setRefDistance(120).setNodeSource(rollers)
  drive.updateMatrixWorld(true)
  const bus = new T.PositionalAudio(listener)
  const horn = ctx.createGain()
  bus.position.set(...busPosition)
  bus.position.y += 2.3
  bus.panner.panningModel = 'equalpower'
  bus.setRefDistance(165).setRolloffFactor(0.35).setNodeSource(horn)
  bus.updateMatrixWorld(true)
  const emitters = [...speakers, buzzer, mug, keys, bus, click, drive]
  let clips: Promise<AudioBuffer | null> | undefined
  function loadClips() {
    clips ??= download(media.objects)
      .then((url) => fetch(url))
      .then((response) => response.arrayBuffer())
      .then((data) => ctx.decodeAudioData(data))
      .catch(() => {
        clips = undefined
        return null
      })
    return clips
  }
  void loadClips()
  let disposed = false
  const effects = new Map<Cue, T.PositionalAudio>()
  for (const name of Object.keys(cues) as Cue[]) {
    const [offset, duration, x, y, z] = cues[name]
    const sound = new T.PositionalAudio(listener)
    sound.position.set(x, y, z)
    sound.panner.panningModel = 'equalpower'
    sound.setRefDistance(150).setRolloffFactor(0.35)
    sound.offset = offset
    sound.duration = duration
    // Three skips idle buffer sources. Position even the first transient
    // before playback starts, including when the canvas is idle.
    sound.panner.positionX.value = x
    sound.panner.positionY.value = y
    sound.panner.positionZ.value = z
    effects.set(name, sound)
    emitters.push(sound)
  }
  async function cue(name: Cue, volume = 1) {
    const sound = effects.get(name)
    const buffer = await loadClips()
    if (!sound || sound.isPlaying || !buffer || disposed || document.hidden) return
    if (name === 'drawerOpen' || name === 'drawerClose') {
      const reverse = effects.get(name === 'drawerOpen' ? 'drawerClose' : 'drawerOpen')
      if (reverse?.isPlaying) return
    }
    sound.setBuffer(buffer).setVolume(volume).play()
  }
  function dispose() {
    disposed = true
    mouse.removeEventListener('ended', finishClick)
    click.source?.disconnect(secondClick)
    secondClick.disconnect()
    for (const meter of meters) meter.dispose()
    for (const node of [...sources, mix, split, listener.gain]) node.disconnect()
    for (const sound of emitters) {
      if (sound.isPlaying) sound.stop()
      sound.disconnect()
      sound.gain.disconnect()
    }
  }
  return {
    listener,
    mix,
    emitters,
    meters,
    bus,
    playMouse() {
      if (ctx.currentTime >= echoEnds) playOnce(mouse)
    },
    buzz: oneShot(() => {
      // Feed the short into both of the existing positional speaker channels.
      const tone = ctx.createOscillator()
      const volume = ctx.createGain()
      const t = ctx.currentTime
      tone.type = 'sawtooth'
      tone.frequency.setValueAtTime(98, t)
      tone.frequency.exponentialRampToValueAtTime(53, t + 0.58)
      volume.gain.setValueAtTime(0, t)
      volume.gain.linearRampToValueAtTime(0.055, t + 0.018)
      volume.gain.exponentialRampToValueAtTime(0.0001, t + 0.64)
      tone.connect(volume).connect(mix)
      tone.onended = () => {
        tone.disconnect()
        volume.disconnect()
      }
      tone.start(t)
      tone.stop(t + 0.65)
      return tone
    }),
    cue,
    beep: oneShot(beep),
    zap: oneShot(() => {
      const lamp = effects.get('off')
      if (lamp) return shortCircuit(ctx, lamp.panner)
    }),
    squeak: oneShot((second: boolean, together: boolean) => {
      chirp(ctx, listener.gain, second)
      return chirp(ctx, listener.gain, !second, together ? 0.05 : 0.31)
    }),
    loadDisc: () => driveSound(ctx, rollers),
    honk: oneShot(() => doubleHonk(ctx, horn)),
    dispose,
  }
}

// Leave the power indicators in view briefly before moving toward the panel.
export const powerDelay = 240

type Phase = 'inserting' | 'off' | 'starting' | 'playing' | 'paused' | 'error'

export function usePlayback() {
  const music = useRoomAudio()
  const [typing, setTyping] = useState<{ point?: T.Vector3; start: number } | null>(null)
  const [mouseTap, setMouseTap] = useState(-Infinity)
  const [mouse] = useState(() => track(media.mouse, 0.42))
  const inserting = useRef(false)
  const [seated, setSeated] = useState(false)
  const { voice } = music
  const [video] = useState(() => {
    const element = document.createElement('video')
    element.playsInline = true
    element.preload = 'none'
    element.volume = 0.8
    return element
  })
  const [volume, setVolume] = useState(() =>
    read('volume', 76, (v) => typeof v === 'number' && v >= 0 && v <= 100),
  )
  const [muted, setMuted] = useState(false)
  const [phase, setPhase] = useState<Phase>('off')
  const [stage, setStage] = useState<ReturnType<typeof soundStage>>()
  useEffect(() => {
    // Preserve the previous loudness at the initial dial position.
    if (stage)
      stage.mix.gain.setTargetAtTime(
        volume / 76,
        stage.listener.context.currentTime,
        0.018,
      )
    const timer = setTimeout(() => save('volume', volume), 200)
    return () => clearTimeout(timer)
  }, [stage, volume])
  // Rapid taps can share a render. Bind each media element only once.
  const audio = useRef<ReturnType<typeof soundStage> | null>(null)
  function enableAudio(beepDelay?: number) {
    if (!audio.current) {
      audio.current = soundStage([music.ambient, video], voice, music.keyboard, mouse)
      setStage(audio.current)
    }
    const rig = audio.current
    void rig.listener.context.resume().then(() => {
      if (beepDelay !== undefined) rig.beep(beepDelay)
    })
    return rig
  }

  const [deadline, setDeadline] = useState<number | null>(null)
  function pomodoro() {
    if (deadline !== null) {
      setDeadline(null)
      return
    }
    enableAudio()
    setDeadline(Date.now() + 25 * 60000)
  }
  useEffect(() => {
    if (!stage || deadline === null) return
    const end = deadline,
      { listener } = stage
    let rang = false
    let timer: number
    function check() {
      const remaining = end - Date.now()
      clearTimeout(timer)
      if (remaining > 0) {
        timer = window.setTimeout(check, remaining)
        return
      }
      // Background tabs can batch timer callbacks a minute apart.
      if (!rang && remaining > -65000) {
        rang = true
        chime(listener.context, listener.gain)
      }
      if (remaining <= -6000) setDeadline(null)
      else timer = window.setTimeout(check, remaining + 6000)
    }
    check()
    document.addEventListener('visibilitychange', check)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', check)
    }
  }, [stage, deadline])

  function squeak(second: boolean, together: boolean) {
    if (phase !== 'off') return
    enableAudio().squeak(second, together)
  }
  function honk() {
    if (phase === 'off') enableAudio().honk()
  }

  function clickMouse() {
    if (phase !== 'off') return
    enableAudio().playMouse()
    setMouseTap(performance.now())
  }
  const stop = useCallback(() => {
    inserting.current = false
    video.pause()
    setPhase('off')
  }, [video])
  useEffect(() => {
    video.onended = stop
    video.onerror = () => {
      inserting.current = false
      setPhase('error')
    }
    video.onpause = () => setPhase((p) => (p === 'playing' ? 'paused' : p))
    video.onplaying = () => {
      if (inserting.current) {
        video.pause()
        video.currentTime = 0
      } else if (!video.paused) setPhase('playing')
    }
    return () => {
      video.onended = video.onerror = video.onpause = video.onplaying = null
      video.pause()
      video.removeAttribute('src')
      video.load()
    }
  }, [video, stop])
  useEffect(() => () => stage?.dispose(), [stage])
  useEffect(() => () => mouse.pause(), [mouse])
  function greet() {
    if (phase !== 'off') return
    enableAudio()
    music.playGreeting()
  }

  function play() {
    void video.play().catch((e: DOMException) => {
      if (!inserting.current && e.name !== 'AbortError')
        setPhase(e.name === 'NotAllowedError' ? 'paused' : 'error')
    })
  }
  function powerSound(withDisc: boolean) {
    voice.pause()
    music.ambient.pause()
    music.keyboard.pause()
    // Leave the mechanical button press audible before the power beep.
    const rig = enableAudio(withDisc ? 0.02 : 0.14)
    if (!withDisc) void rig.cue('pad')
  }
  function start(withDisc: boolean) {
    if (phase !== 'off' && phase !== 'error') return
    powerSound(withDisc)
    setSeated(false)
    inserting.current =
      withDisc && !matchMedia('(prefers-reduced-motion: reduce)').matches
    setPhase(inserting.current ? 'inserting' : 'starting')
    video.volume = inserting.current ? 0 : 0.8
    video.muted = false
    setMuted(false)
    // Unlock the decoder during the click, even for the longer case animation.
    // Park it on frame zero only once the browser reports real playback.
    const url = source(media.video)
    if (video.getAttribute('src') !== url || video.error) video.src = url
    else video.currentTime = 0
    play()
  }
  function power() {
    start(false)
  }
  function insert() {
    start(true)
  }
  function finishInsertion() {
    if (!inserting.current) return
    inserting.current = false
    video.volume = 0.8
    setPhase('starting')
    play()
  }
  function toggleVideo() {
    if (phase === 'inserting') return finishInsertion()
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
  function sample(point?: T.Vector3) {
    if (phase !== 'off') return
    enableAudio()
    setTyping({ point: point?.clone(), start: performance.now() })
    music.playKeyboard()
  }
  return {
    unlockWeather: () => {
      enableAudio()
    },
    volume,
    setVolume,
    video,
    stage,
    phase,
    muted,
    stop,
    power,
    startArcade: () => powerSound(false),
    insert,
    finishInsertion,
    closeUp: phase === 'inserting' && !seated,
    seatDisc: () => setSeated(true),
    typing,
    mouseTap,
    clickMouse,
    zap: () => enableAudio().zap(),
    cue: (name: Cue) => enableAudio().cue(name),
    greet,
    toggleVideo,
    toggleSound,
    sample,
    squeak,
    honk,
    pomodoro,
    clockAction: deadline === null ? 'Start 25-minute Pomodoro' : 'Cancel Pomodoro',
    deadline,
    ambient: music.ambient,
    playing: music.isPlaying,
    notes: music.isPlaying && volume > 0,
  }
}

export type Playback = ReturnType<typeof usePlayback>
