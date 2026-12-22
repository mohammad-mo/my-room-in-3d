import {
  ArrowLeft,
  ChevronDown,
  CloudRain,
  FileText,
  Folder,
  Settings as Gear,
  Grip,
  Minus,
  Music,
  Image as Picture,
  Terminal as Prompt,
  Search,
  Square,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Discoveries } from './discoveries'
import { usePreference } from './memory'
import type { Playback } from './playback'
import { landscape } from './textures'
import {
  type AppId,
  type Directory,
  Files,
  FolderIcon,
  MusicPlayer,
  noteKey,
  Pictures,
  Settings,
  Terminal,
  welcome,
} from './zorin-apps'
import './zorin.css'

const apps = {
  files: { title: 'Files', icon: Folder },
  terminal: { title: 'Terminal', icon: Prompt },
  editor: { title: 'Text Editor', icon: FileText },
  pictures: { title: 'Pictures', icon: Picture },
  music: { title: 'Music', icon: Music },
  settings: { title: 'Settings', icon: Gear },
}
const ids = Object.keys(apps) as AppId[]
function Icon({ app }: { app: AppId }) {
  const Glyph = apps[app].icon
  return (
    <span className={`z-icon z-${app}-icon`}>
      <Glyph />
    </span>
  )
}

const clock = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Tehran',
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
})
function Clock() {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    let timer: number
    function tick() {
      const time = Date.now()
      setNow(time)
      timer = window.setTimeout(tick, 60000 - (time % 60000))
    }
    tick()
    return () => clearTimeout(timer)
  }, [])
  return <time title="Tehran time">{clock.format(now).replace(' at ', '  ')}</time>
}

function WindowFrame({
  app,
  title,
  front,
  hide,
  raise,
  close,
  children,
}: {
  app: AppId
  title: string
  front: boolean
  hide: () => void
  raise: () => void
  close: () => void
  children: ReactNode
}) {
  const [large, setLarge] = useState(false)
  const [position, setPosition] = useState<{ left: string; top: string }>()
  const drag = useRef<{ x: number; y: number } | null>(null)
  const frame = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const el = frame.current
    if (!front || !el) return
    const input = el.querySelector('input[type=text],input:not([type]),textarea')
    if (input instanceof HTMLElement && !matchMedia('(pointer:coarse)').matches)
      input.focus({ preventScroll: true })
    else el.focus({ preventScroll: true })
  }, [front])
  return (
    <section
      ref={frame}
      tabIndex={-1}
      aria-label={`${apps[app].title} window`}
      className={`z-window z-${app}-window`}
      data-maximized={large}
      data-active={front}
      style={!large ? position : undefined}
      onPointerDownCapture={raise}
      onFocusCapture={raise}
    >
      <div className="z-bar">
        {/* biome-ignore lint/a11y/noStaticElementInteractions: The adjacent maximize button also controls the title bar action. */}
        <div
          className="z-grab"
          onDoubleClick={() => setLarge(!large)}
          onPointerDown={(event) => {
            if (event.button !== 0 || large || !frame.current) return
            drag.current = {
              x: event.clientX - frame.current.offsetLeft,
              y: event.clientY - frame.current.offsetTop,
            }
            event.currentTarget.setPointerCapture(event.pointerId)
          }}
          onLostPointerCapture={() => {
            drag.current = null
          }}
          onPointerMove={(event) => {
            const el = frame.current
            if (!drag.current || !el?.parentElement) return
            const { clientWidth, clientHeight } = el.parentElement
            // Keep the relative location when switching between the lid and fullscreen.
            const left = Math.max(
              0,
              Math.min(clientWidth - el.offsetWidth, event.clientX - drag.current.x),
            )
            const top = Math.max(
              0,
              Math.min(clientHeight - el.offsetHeight, event.clientY - drag.current.y),
            )
            setPosition({
              left: `min(${(100 * left) / clientWidth}%, 100% - var(--w))`,
              top: `min(${(100 * top) / clientHeight}%, 100% - var(--h))`,
            })
          }}
        >
          <Icon app={app} />
          <strong>{title}</strong>
        </div>
        <button type="button" aria-label="Minimize" onClick={hide}>
          <Minus />
        </button>
        <button
          type="button"
          aria-label={large ? 'Restore size' : 'Maximize'}
          onClick={() => setLarge(!large)}
        >
          <Square />
        </button>
        <button type="button" aria-label="Close window" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </section>
  )
}

function loadText() {
  try {
    return localStorage.getItem(noteKey) ?? ''
  } catch {
    return ''
  }
}

export default function Zorin({
  domino,
  extras,
  playback,
  lamp,
  toggleLamp,
  expanded,
}: {
  domino: boolean
  extras: Discoveries
  playback: Playback
  lamp: boolean
  toggleLamp: () => void
  expanded: boolean
}) {
  const [stack, setStack] = useState<AppId[]>([])
  const [running, setRunning] = useState<AppId[]>([])
  const [folder, setFolder] = useState<Directory>('Home')
  const [reading, setReading] = useState(false)
  const [text, setText] = useState(loadText)
  const [local, setLocal] = useState(true)
  const [trashed, setTrashed] = useState(false)
  const [launcher, setLauncher] = useState(false)
  const [query, setQuery] = useState('')
  const search = useRef<HTMLInputElement>(null)
  const desktop = useRef<HTMLElement>(null)
  const [sunset, setSunset] = usePreference('sunset', false, [true, false])
  const [preview, setPreview] = useState(sunset)
  const [art] = useState(() => {
    const { texture } = landscape()
    const url = (texture.image as HTMLCanvasElement).toDataURL()
    texture.dispose()
    return url
  })
  const front = stack.at(-1)
  useLayoutEffect(() => {
    if (!expanded) return
    const root = desktop.current
    if (!root?.contains(document.activeElement)) root?.focus({ preventScroll: true })
    // Keep the command line and dock above the mobile software keyboard.
    const viewport = window.visualViewport
    function fit() {
      if (!root || !viewport || viewport.scale !== 1) return
      root.style.top = `${viewport.offsetTop}px`
      root.style.height = `${viewport.height}px`
    }
    fit()
    viewport?.addEventListener('resize', fit)
    viewport?.addEventListener('scroll', fit)
    return () => {
      viewport?.removeEventListener('resize', fit)
      viewport?.removeEventListener('scroll', fit)
      root?.style.removeProperty('height')
      root?.style.removeProperty('top')
    }
  }, [expanded])
  useEffect(() => {
    if (!launcher) setQuery('')
    else if (expanded) search.current?.focus()
  }, [launcher, expanded])
  function hide(app: AppId) {
    setStack((list) => list.filter((id) => id !== app))
  }
  function close(app: AppId) {
    if (app === 'editor') setReading(false)
    if (app === 'pictures') setPreview(sunset)
    hide(app)
    setRunning((list) => list.filter((id) => id !== app))
  }
  function open(app: AppId) {
    setLauncher(false)
    setRunning((list) => (list.includes(app) ? list : [...list, app]))
    setStack((list) =>
      list.at(-1) === app ? list : [...list.filter((id) => id !== app), app],
    )
  }
  function browse(target: Directory) {
    setFolder(target)
    open('files')
  }
  function edit(readOnly: boolean) {
    setReading(readOnly)
    open('editor')
  }
  const filtered = ids.filter((id) =>
    apps[id].title.toLowerCase().includes(query.trim().toLowerCase()),
  )
  function content(id: AppId) {
    switch (id) {
      case 'files':
        return (
          <Files
            {...{ open, browse, edit, trashed, folder }}
            trash={(value) => {
              setTrashed(value)
              if (value && !reading) close('editor')
            }}
          />
        )
      case 'terminal':
        return (
          <Terminal
            {...{ extras, open, text, trashed, toggleLamp, playback }}
            close={() => close('terminal')}
          />
        )
      case 'editor':
        return (
          <div className="z-editor">
            <textarea
              readOnly={reading || trashed}
              aria-label={reading ? 'README.txt' : 'TXT.txt'}
              value={reading ? welcome : text}
              placeholder="Write something…"
              onChange={(event) => {
                const value = event.target.value
                setText(value)
                try {
                  localStorage.setItem(noteKey, value)
                  setLocal(true)
                } catch {
                  setLocal(false)
                }
              }}
              onKeyDown={(event) => {
                if ((event.ctrlKey || event.metaKey) && event.key === 's')
                  event.preventDefault()
              }}
            />
            {trashed && !reading ? (
              <button type="button" onClick={() => setTrashed(false)}>
                Restore TXT.txt to edit
              </button>
            ) : (
              <small>
                {reading
                  ? 'Read only'
                  : local
                    ? 'Autosaved in this browser'
                    : 'Storage unavailable · This session only'}
              </small>
            )}
          </div>
        )
      case 'pictures':
        return <Pictures {...{ art, sunset, setSunset, preview, setPreview }} />
      case 'music':
        return <MusicPlayer {...{ playback, art }} />
      case 'settings':
        return (
          <Settings
            {...{ lamp, toggleLamp, playback, open }}
            rain={extras.rain}
            toggleRain={() => extras.setRain(!extras.rain)}
          />
        )
    }
  }
  return (
    <main
      className="zorin"
      ref={desktop}
      aria-label="Zorin OS desktop"
      tabIndex={-1}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && launcher) {
          event.preventDefault()
          setLauncher(false)
          desktop.current?.focus()
        }
        if (event.altKey && event.key === 'F4' && front) {
          event.preventDefault()
          close(front)
        }
      }}
    >
      <div
        className={sunset ? 'z-sunset' : 'z-desert'}
        style={sunset ? { backgroundImage: `url(${art})` } : undefined}
      />
      <div className="z-panel">
        <button
          type="button"
          className="z-menu"
          aria-label="Zorin menu"
          aria-expanded={launcher}
          onClick={() => setLauncher(!launcher)}
        >
          <svg viewBox="0 0 32 28" aria-hidden="true">
            <path
              fill="currentColor"
              d="M7 2H23L27 8H3ZM2 11H30L26 17H15L9 22H29L25 28H5L1 21L9 16H0Z"
            />
          </svg>
          <span>{front ? apps[front].title : 'Zorin OS'}</span>
        </button>
        <button
          className="z-status"
          type="button"
          onClick={() => open('settings')}
          aria-label="Desk controls"
          title="Desk controls"
        >
          {extras.rain && <CloudRain />}
          {playback.playing ? <Volume2 /> : <VolumeX />}
          <Clock />
          <ChevronDown />
        </button>
        <button type="button" className="z-exit" onClick={extras.close}>
          <ArrowLeft /> Back to desk
        </button>
      </div>
      <div className="z-workspace">
        <div className="z-shortcuts">
          <button type="button" onClick={() => browse('Home')}>
            <FolderIcon home />
            Home
          </button>
          <button type="button" onClick={() => browse('Trash')}>
            <Trash2 />
            Trash
          </button>
          <button type="button" onClick={() => browse('docs')}>
            <FolderIcon />
            docs
          </button>
          <button
            type="button"
            onClick={() => {
              setPreview(true)
              open('pictures')
            }}
          >
            <img src={art} alt="" />
            sunset.png
          </button>
          {!trashed && (
            <button type="button" onClick={() => edit(false)}>
              <FileText />
              TXT.txt
            </button>
          )}
        </div>
        {domino && (
          <div className="z-window z-domino" aria-hidden="true">
            <div className="z-bar">Terminal — mohammad@pavilion</div>
            <div className="z-terminal">
              <b>mohammad@pavilion:~$</b>
              <div>./domino.sh</div>
              <strong>⚠ Coffee detected.</strong>
            </div>
          </div>
        )}
        {running.map((id) => (
          <div
            key={id}
            className="z-layer"
            hidden={!stack.includes(id)}
            style={{ zIndex: stack.indexOf(id) + 1 }}
          >
            <WindowFrame
              app={id}
              front={front === id}
              title={
                id === 'editor' ? (reading ? 'README.txt' : 'TXT.txt') : apps[id].title
              }
              hide={() => hide(id)}
              close={() => close(id)}
              raise={() => {
                if (front !== id) open(id)
              }}
            >
              {content(id)}
            </WindowFrame>
          </div>
        ))}
      </div>
      {launcher && (
        <>
          <button
            type="button"
            className="z-dismiss"
            aria-label="Dismiss launcher"
            onClick={() => setLauncher(false)}
          />
          <div className="z-launcher">
            <label>
              <Search />
              <input
                ref={search}
                type="search"
                aria-label="Search apps"
                placeholder="Search applications"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && filtered[0]) open(filtered[0])
                }}
              />
            </label>
            <div>
              {filtered.map((id) => (
                <button type="button" key={id} onClick={() => open(id)}>
                  <Icon app={id} />
                  {apps[id].title}
                </button>
              ))}
            </div>
            {!filtered.length && <p>No matching apps</p>}
          </div>
        </>
      )}
      <nav className="z-dock" aria-label="Application dock">
        <button
          type="button"
          aria-label="Show applications"
          title="Show applications"
          aria-expanded={launcher}
          onClick={() => setLauncher(!launcher)}
        >
          <Grip />
        </button>
        {ids.map((id) => (
          <button
            type="button"
            key={id}
            aria-label={apps[id].title}
            title={apps[id].title}
            aria-pressed={front === id}
            data-running={running.includes(id)}
            onClick={() => {
              if (id === front && !launcher) hide(id)
              else open(id)
            }}
          >
            <Icon app={id} />
          </button>
        ))}
      </nav>
    </main>
  )
}
