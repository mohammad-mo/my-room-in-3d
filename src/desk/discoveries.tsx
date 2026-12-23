import { useThree } from '@react-three/fiber'
import { useEffect, useEffectEvent, useMemo, useState } from 'react'
import { coaster } from './coffee'
import { usePreference } from './memory'
import { media, source } from './preload'
import '@fontsource/caveat/latin-600.css'
import { useMicrophone } from './microphone'
import { effects } from './render'
import { paint } from './textures'

export type Focus =
  | 'zorin'
  | 'usb'
  | 'fortune'
  | 'mic'
  | 'arcade'
  | 'ticket'
  | 'home'
  | null
const jokes = [
  ['It works', 'on my mug.'],
  ['404', 'Coffee', 'not found.'],
  ['Java needs', 'a refill.'],
  ['No bugs.', 'Just grounds.'],
  ['git push', '--espresso'],
  ['Out of', 'brew memory.'],
]
export const files = ['hello.txt', 'secrets.log', 'sunset.png']
function directory(file: number) {
  return paint(1280, 720, (c) => {
    c.fillStyle = '#171528'
    c.fillRect(0, 0, 1280, 720)
    c.fillStyle = '#28223c'
    c.fillRect(0, 0, 1280, 90)
    for (const [i, tint] of ['#ff887d', '#ffcb79', '#97e3d3'].entries()) {
      c.fillStyle = tint
      c.beginPath()
      c.arc(54 + i * 39, 46, 11, 0, Math.PI * 2)
      c.fill()
    }
    c.font = '30px monospace'
    c.fillStyle = '#dacbff'
    c.fillText('mohammad@pavilion   /media/usb/.desk', 292, 56)
    c.fillStyle = '#1f1b33'
    c.fillRect(0, 90, 338, 630)
    c.fillStyle = '#a796ce'
    c.fillText('▾ .desk', 39, 189)
    files.forEach((f, i) => {
      if (i === file) {
        c.fillStyle = '#47396c'
        c.fillRect(0, 222 + i * 75, 338, 70)
      }
      c.fillStyle = i === file ? '#fff' : '#c3b9dd'
      c.fillText(f, 75, 268 + i * 75)
    })
    c.fillStyle = '#82e4cb'
    c.font = 'bold 43px monospace'
    c.fillText(file ? '// Field notes' : 'Hey, you found it!', 410, 203)
    c.fillStyle = '#f3ecff'
    c.font = '37px monospace'
    const lines = file
      ? [
          '01   Tap the mug three times.',
          '02   Try both yellow friends.',
          '03   Wait for the last sip.',
          '',
          '     The brass key leads home.',
        ]
      : [
          'This is my desk, down to',
          'the little yellow school bus.',
          '',
          'Before you go, leave me a',
          'note on the desk mat.',
          '',
          '— Mohammad',
        ]
    lines.forEach((line, i) => {
      c.fillText(line, 410, 300 + i * 55, 822)
    })
  })
}

export function useDiscoveries(
  unlockWeather: () => void,
  busy: boolean,
  brew: number,
  visit: { days: number; count: number },
) {
  const [mug, setMug] = usePreference('mug', 'right', ['left', 'right'] as const)
  const [open, setOpen] = useState(false)
  const book = { open, setOpen }
  const [focus, setFocus] = useState<Focus>(null)
  const [sparks, setSparks] = useState(false)
  const [file, setFile] = useState(0)
  const [vision, setVision] = useState<number | null>(null)
  const wearing = vision !== null
  const [outage, setOutage] = useState(false)
  const [rain, changeRain] = useState(false)
  const [thunder, setThunder] = useState(true)
  function setRain(on: boolean) {
    if (on) unlockWeather()
    changeRain(on)
  }
  function toggleStorm() {
    if (!rain) setRain(true)
    setThunder(!rain || !thunder)
  }
  const [finished, setFinished] = useState<number | null>(null)
  const [joke, setJoke] = useState(() => Math.floor(Math.random() * jokes.length))
  useEffect(() => {
    if (finished !== null && finished !== brew) {
      setJoke((n) => (n + 1) % jokes.length)
      setFinished(null)
    }
  }, [finished, brew])
  const [menu, setMenu] = useState(false)
  const mic = useMicrophone(
    busy || book.open || (focus !== null && focus !== 'mic') || outage,
  )
  const empty = finished === brew
  const blocked = busy || book.open || !!focus || outage
  useEffect(() => {
    const timer = window.setTimeout(
      () => setFinished(brew),
      Math.max(0, brew + 180000 - Date.now()),
    )
    return () => clearTimeout(timer)
  }, [brew])
  useEffect(() => {
    if (blocked) {
      setMenu(false)
      setVision(null)
    }
  }, [blocked])
  useEffect(() => {
    if (!outage) return
    const timer = window.setTimeout(() => setOutage(false), 4400)
    return () => clearTimeout(timer)
  }, [outage])
  const rare = useEffectEvent(() => {
    if (
      !blocked &&
      !mic.state &&
      !document.hidden &&
      !menu &&
      !wearing &&
      !matchMedia('(prefers-reduced-motion: reduce)').matches &&
      Math.random() < 0.12
    )
      setOutage(true)
  })
  useEffect(() => {
    const timer = window.setInterval(rare, 540000)
    return () => clearInterval(timer)
  }, [])
  const [windowAudio] = useState(() => {
    const a = new Audio()
    a.loop = true
    a.volume = 0.32
    return a
  })
  useEffect(() => {
    function play() {
      if (!rain || busy || outage || document.hidden || mic.state === 'live')
        windowAudio.pause()
      else {
        if (!windowAudio.src || windowAudio.error) windowAudio.src = source(media.rain)
        void windowAudio.play().catch(() => {
          if (!windowAudio.paused) changeRain(false)
        })
      }
    }
    play()
    document.addEventListener('visibilitychange', play)
    return () => {
      windowAudio.pause()
      document.removeEventListener('visibilitychange', play)
    }
  }, [rain, windowAudio, busy, outage, mic.state])
  useEffect(() => {
    if (mic.state === 'live') setFocus('mic')
    else if (focus === 'mic') setFocus(null)
  }, [mic.state, focus])
  function close() {
    setFocus(null)
    setVision(null)
    setMenu(false)
    setOutage(false)
    mic.stop()
  }
  const escapeKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.key === 'Escape' && !e.defaultPrevented && !book.open && !busy) close()
  })
  useEffect(() => {
    const handler = (e: KeyboardEvent) => escapeKey(e)
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])
  function read() {
    setFinished(brew)
    setFocus('fortune')
  }
  return {
    visit,
    mug,
    setMug,
    book,
    focus,
    menu,
    setMenu,
    wearing,
    vision,
    setVision,
    outage,
    setOutage,
    storm: rain && thunder,
    toggleStorm,
    rain,
    setRain,
    empty,
    read,
    joke,
    close,
    mic,
    file,
    setFile,
    openDesktop() {
      setFocus('zorin')
    },
    showTicket() {
      setFocus('ticket')
    },
    celebrate() {
      setFocus('home')
    },
    sparks,
    setSparks,
    arcade() {
      setFocus('arcade')
    },
    usb() {
      setFile(0)
      setFocus('usb')
    },
  }
}

export type Discoveries = ReturnType<typeof useDiscoveries>

export function useDisplays({ focus, file, mic }: Discoveries) {
  const folder = useMemo(
    () => (focus === 'usb' && file !== 2 ? directory(file) : null),
    [focus, file],
  )
  const meter = useMemo(
    () => (focus === 'mic' ? paint(1152, 486, () => {}) : null),
    [focus],
  )
  const invalidate = useThree((s) => s.invalidate)
  useEffect(() => () => folder?.dispose(), [folder])
  useEffect(() => {
    if (!meter) return
    const c = meter.image.getContext('2d') as CanvasRenderingContext2D
    const bins = new Uint8Array(512)
    const shade = c.createLinearGradient(0, 125, 0, 370)
    shade.addColorStop(0, '#ffb88a')
    shade.addColorStop(0.5, '#c098ff')
    shade.addColorStop(1, '#84dbff')
    function render() {
      if (!meter || !mic.analyser.current) return
      mic.analyser.current.getByteFrequencyData(bins)
      c.fillStyle = '#16122a'
      c.fillRect(0, 0, 1152, 486)
      c.fillStyle = '#9affd5'
      c.font = 'bold 24px monospace'
      c.fillText('● LIVE INPUT', 54, 64)
      c.fillStyle = '#cec0ec'
      c.fillText('LOCAL ONLY', 943, 64)
      c.fillStyle = shade
      for (let i = 0; i < 80; i++) {
        const h = 7 + 292 * (bins[Math.round(2 ** (i / 10))] / 255) ** 1.55
        c.beginPath()
        c.roundRect(60 + i * 13, 243 - h / 2, 8, h, 4)
        c.fill()
      }
      c.fillStyle = '#cec0ec'
      c.fillText('FIFINE   /   SPECTRUM', 54, 444)
      meter.needsUpdate = true
      invalidate()
    }
    render()
    const timer = window.setInterval(render, 42)
    return () => {
      clearInterval(timer)
      meter.dispose()
    }
  }, [meter, mic.analyser, invalidate])
  return { folder, meter }
}

export function Paper({ extras }: { extras: Discoveries }) {
  const invalidate = useThree((s) => s.invalidate)
  const [loaded, setLoaded] = useState(false)
  useEffect(() => {
    void document.fonts.load('600 52px Caveat').then(() => setLoaded(true))
  }, [])
  const days = extras.visit.days
  const paper = useMemo(
    () =>
      loaded
        ? paint(512, 512, (c) => {
            c.fillStyle = '#ffe59c'
            c.fillRect(0, 0, 512, 512)
            c.fillStyle = '#9567351a'
            c.fillRect(0, 0, 512, 68)
            c.fillStyle = '#3c2b43'
            c.textAlign = 'center'
            c.translate(256, 248)
            c.rotate(-0.048)
            c.font = '600 100px Caveat, cursive'
            if (days > 1) {
              c.font = '600 74px Caveat, cursive'
              c.fillText(`It's been ${days} days!`, 0, -60, 466)
              c.fillText('Leave a note ♡', 0, 64, 460)
            } else {
              c.fillText('Leave a', 0, -20)
              c.fillText('note ♡', 0, 85)
            }
          })
        : null,
    [loaded, days],
  )
  const joke = extras.joke
  const fortune = useMemo(
    () =>
      paint(512, 512, (c) => {
        c.fillStyle = '#aaa5ac'
        c.fillRect(0, 0, 512, 512)
        c.textAlign = 'center'
        c.fillStyle = '#412d36'
        c.font = 'bold 56px monospace'
        const lines = jokes[joke]
        lines.forEach((s, i) => {
          c.fillText(s, 256, 272 + 70 * (i - (lines.length - 1) / 2), 400)
        })
        c.strokeStyle = '#7d6966'
        c.lineWidth = 5
        c.beginPath()
        c.arc(256, 256, 230, 0, Math.PI * 2)
        c.stroke()
      }),
    [joke],
  )
  useEffect(() => () => fortune.dispose(), [fortune])
  useEffect(() => {
    invalidate()
    return () => paper?.dispose()
  }, [paper, invalidate])
  return (
    <>
      {paper && (
        <mesh
          position={[-36, 0.675, 18]}
          rotation={[-Math.PI / 2, 0.16, 0, 'YXZ']}
          layers={effects}
          raycast={() => {}}
        >
          <planeGeometry args={[10.6, 10.6]} />
          <meshBasicMaterial
            map={paper}
            color={extras.outage ? '#151426' : '#eee4e1'}
            polygonOffset
            polygonOffsetFactor={-1}
            polygonOffsetUnits={-1}
          />
        </mesh>
      )}
      {extras.empty && (
        <mesh
          position={[coaster[0], coaster[1] + 0.95, coaster[2]]}
          rotation-x={-Math.PI / 2}
          layers={effects}
          raycast={() => {}}
        >
          <circleGeometry args={[3.7, 64]} />
          <meshBasicMaterial map={fortune} color={extras.outage ? '#111' : 'white'} />
        </mesh>
      )}
    </>
  )
}
