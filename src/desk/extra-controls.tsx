import {
  Box,
  Check,
  CloudLightning,
  CloudRain,
  Coffee,
  Glasses,
  Laptop,
  Mic,
  MicOff,
  MoonStar,
  NotebookPen,
  PowerOff,
  Sparkles,
  Sunset,
  Usb,
  WandSparkles,
  X,
} from 'lucide-react'
import { useEffect, useRef } from 'react'
import { type Discoveries, files } from './discoveries'

export function Atmosphere({
  extras: e,
  late,
  golden,
  toggleGolden,
  flies,
  toggleFlies,
  toggleLate,
}: {
  extras: Discoveries
  golden: boolean
  toggleGolden: () => void
  flies: boolean
  toggleFlies: () => void
  late: boolean
  toggleLate: () => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const { menu, setMenu } = e
  useEffect(() => {
    if (!menu) return
    function dismiss(event: Event) {
      if (event.target instanceof Node && !ref.current?.contains(event.target))
        setMenu(false)
    }
    window.addEventListener('pointerdown', dismiss)
    window.addEventListener('focusin', dismiss)
    return () => {
      window.removeEventListener('pointerdown', dismiss)
      window.removeEventListener('focusin', dismiss)
    }
  }, [menu, setMenu])
  return (
    <div ref={ref} className="weather">
      <button
        type="button"
        className="glass"
        title="Desk extras"
        aria-label="Desk extras"
        aria-expanded={menu}
        aria-pressed={e.rain}
        onClick={() => setMenu(!menu)}
      >
        <CloudRain />
      </button>
      {menu && (
        <div className="glass options">
          <button type="button" aria-pressed={e.rain} onClick={() => e.setRain(!e.rain)}>
            <CloudRain />
            Rainy evening{e.rain && <Check />}
          </button>
          <button type="button" aria-pressed={e.storm} onClick={e.toggleStorm}>
            <CloudLightning /> Thunderstorms{e.storm && <Check />}
          </button>
          <button type="button" aria-pressed={late} onClick={toggleLate}>
            <MoonStar />
            Late night{late && <Check />}
          </button>
          <button type="button" aria-pressed={golden} onClick={toggleGolden}>
            <Sunset /> Golden hour{golden && <Check />}
          </button>
          <button type="button" aria-pressed={flies} onClick={toggleFlies}>
            <Sparkles /> Fireflies{flies && <Check />}
          </button>
          <button
            type="button"
            aria-pressed={e.sparks}
            onClick={() => e.setSparks(!e.sparks)}
          >
            <WandSparkles /> Tap sparks{e.sparks && <Check />}
          </button>
          <button type="button" onClick={() => e.setOutage(true)}>
            <PowerOff />
            Power outage
          </button>
          <hr />
          <button type="button" onClick={e.openDesktop}>
            <Laptop /> Zorin OS
          </button>
          <button
            type="button"
            onClick={() => {
              e.setMenu(false)
              e.setVision(e.wearing ? null : 0)
            }}
          >
            <Glasses />
            {e.wearing ? 'Remove glasses' : 'Developer Vision'}
          </button>
          <button type="button" onClick={e.read}>
            <Coffee />
            {e.empty ? 'Read fortune' : 'Finish coffee'}
          </button>
          <button
            type="button"
            onClick={() => {
              e.setMenu(false)
              e.book.setOpen(true)
            }}
          >
            <NotebookPen />
            Guestbook
          </button>
          <a href="/desk-credits.html" target="_blank" rel="noreferrer">
            <Box />
            Model credits
          </a>
        </div>
      )}
    </div>
  )
}
export function FocusControls({
  extras: e,
  refill,
}: {
  extras: Discoveries
  refill: () => void
}) {
  return (
    <footer className="cinema discovery">
      <div className="glass angles">
        {e.focus === 'usb' &&
          files.map((f, i) => (
            <button
              type="button"
              key={f}
              aria-pressed={i === e.file}
              onClick={() => e.setFile(i)}
            >
              {f}
            </button>
          ))}
        {e.focus === 'fortune' && (
          <button
            type="button"
            onClick={() => {
              e.close()
              refill()
            }}
          >
            <Coffee />
            Refill coffee
          </button>
        )}
        <button type="button" onClick={e.close}>
          {e.focus === 'usb' ? (
            <>
              <Usb />
              Eject
            </>
          ) : e.focus === 'mic' ? (
            <>
              <MicOff />
              Stop microphone
            </>
          ) : (
            <>
              <X />
              Close
            </>
          )}
        </button>
      </div>
    </footer>
  )
}
export function MicrophoneOffer({ mic }: { mic: Discoveries['mic'] }) {
  const enable = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (mic.state === 'offer' || mic.state === 'error')
      enable.current?.focus({ preventScroll: true })
  }, [mic.state])
  if (!mic.state || mic.state === 'live') return null
  return (
    <div className="glass microphone-offer">
      <div role="status">
        {mic.state === 'pending'
          ? 'Waiting for permission…'
          : mic.state === 'error'
            ? 'Mic unavailable. Check site permissions and use HTTPS or localhost.'
            : 'See your voice on the monitor. Audio stays on this device.'}
      </div>
      {mic.state !== 'pending' && (
        <button ref={enable} type="button" onClick={mic.listen}>
          <Mic />
          Enable mic
        </button>
      )}
      <button type="button" aria-label="Dismiss microphone" onClick={mic.stop}>
        <X />
      </button>
    </div>
  )
}
