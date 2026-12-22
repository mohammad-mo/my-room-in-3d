import {
  ArrowUp,
  Check,
  CloudRain,
  FileText,
  Folder,
  Headphones,
  House,
  LampDesk,
  Music,
  Pause,
  Image as Picture,
  Play,
  RotateCcw,
  Timer,
  Trash2,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { Discoveries } from './discoveries'
import { read, save } from './memory'
import type { Playback } from './playback'

export type AppId = 'files' | 'terminal' | 'editor' | 'pictures' | 'music' | 'settings'
export type Directory = 'Home' | 'docs' | 'Trash'
export const welcome = `Hey, I’m Mohammad.

This is my desk, built in Three.js. Even the tiny yellow bus has a job here.

A few things to try when you go back

• Put on my glasses to explore the code.
• Tap the coffee three times.
• Start a 25-minute session on the clock.
• Pick up the controller and play Sunset Run.

There’s a sticky note on the desk if you want to say hi.`

export const noteKey = 'desk.zorin.txt'
export function FolderIcon({ home = false }: { home?: boolean }) {
  return <span className="z-folder">{home && <House />}</span>
}

type FilesProps = {
  folder: Directory
  browse: (folder: Directory) => void
  open: (app: AppId) => void
  edit: (readOnly: boolean) => void
  trashed: boolean
  trash: (value: boolean) => void
}
export function Files({ folder, browse, open, edit, trashed, trash }: FilesProps) {
  return (
    <div className="z-files">
      <nav aria-label="Folders">
        {(['Home', 'docs', 'Trash'] as const).map((name, i) => {
          const Icon = [House, Folder, Trash2][i]
          return (
            <button
              type="button"
              key={name}
              onClick={() => browse(name)}
              aria-current={folder === name}
            >
              <Icon />
              {name}
            </button>
          )
        })}
      </nav>
      <div>
        <div className="z-path">
          <button
            type="button"
            disabled={folder === 'Home'}
            aria-label="Go to Home"
            onClick={() => browse('Home')}
          >
            <ArrowUp />
          </button>
          {folder === 'Trash'
            ? 'Trash'
            : `/home/mohammad${folder === 'docs' ? '/docs' : ''}`}
        </div>
        <div className="z-file-grid">
          {folder === 'Home' && (
            <>
              <button type="button" onClick={() => browse('docs')}>
                <FolderIcon />
                docs
              </button>
              <button type="button" onClick={() => open('pictures')}>
                <Picture />
                Pictures
              </button>
              <button type="button" onClick={() => open('music')}>
                <Music />
                Music
              </button>
            </>
          )}
          {folder === 'docs' && (
            <button type="button" onClick={() => edit(true)}>
              <FileText />
              README.txt
            </button>
          )}
          {folder === 'Trash' && !trashed && <p>Trash is empty</p>}
          {folder !== 'Home' && (folder === 'Trash') === trashed && (
            <div>
              <button type="button" onClick={() => edit(false)}>
                <FileText />
                TXT.txt
              </button>
              <button
                className="z-file-action"
                type="button"
                onClick={() => trash(!trashed)}
              >
                {trashed ? (
                  <>
                    <RotateCcw /> Restore
                  </>
                ) : (
                  <>
                    <Trash2 /> Move to Trash
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export function Terminal({
  extras,
  open,
  text,
  trashed,
  playback,
  toggleLamp,
  close,
}: {
  open: (id: AppId) => void
  text: string
  trashed: boolean
  playback: Playback
  toggleLamp: () => void
  extras: Discoveries
  close: () => void
}) {
  const [lines, setLines] = useState<string[]>([])
  const [commands, setCommands] = useState(() =>
    read<string[]>(
      'history',
      [],
      (v) => Array.isArray(v) && v.length <= 60 && v.every((x) => typeof x === 'string'),
    ),
  )
  const [cursor, setCursor] = useState(commands.length)
  const [input, setInput] = useState('')
  const [docs, setDocs] = useState(false)
  const prompt = `mohammad@pavilion:~${docs ? '/docs' : ''}$`
  // Only interpret commands against the simulated files and desk controls.
  function run(command: string) {
    const [cmd, arg = ''] = command.split(/\s+/)
    switch (cmd) {
      case 'help':
        return 'ls  cd  pwd  cat  whoami  date  neofetch  clear  exit\nopen files | editor | pictures | music | settings\nlamp     Switch the desk lamp\nmusic    Play or pause Ambient Gold\nprojects  coffee  history  history -c\nHint: try ls -a'
      case 'projects':
        return 'My Room in 3D    You are here.\nSunset Run       Pick up the controller.\nMore code        github.com/mohammad-mo'
      case 'coffee':
        if (arg === 'left' || arg === 'right') {
          extras.setMug(arg)
          return `Handle turned to the ${arg}. I’ll remember.`
        }
        playback.greet()
        return '☕  How you doin’? Try coffee left or coffee right.'
      case 'history':
        if (arg === '-c') {
          setCommands([])
          setCursor(0)
          save('history', [])
          return 'History cleared.'
        }
        return (
          commands.map((line, i) => `${String(i + 1).padStart(3)}  ${line}`).join('\n') ||
          'No previous commands.'
        )
      case 'sudo':
        if (arg !== 'hire-me') return 'Permission denied. Try cat .secret'
        extras.close()
        extras.book.setOpen(true)
        return 'Opening a private note to Mohammad…'
      case 'whoami':
        return 'mohammad'
      case 'pwd':
        return `/home/mohammad${docs ? '/docs' : ''}`
      case 'date':
        return `${new Date().toLocaleString('en-GB', { timeZone: 'Asia/Tehran' })} Tehran`
      case 'ls':
        if (arg === '-a')
          return `docs  Pictures  Music  .secret${extras.visit.count > 1 ? '  .postcard' : ''}`
        return docs || arg === 'docs' || arg === 'docs/'
          ? `README.txt${trashed ? '' : '  TXT.txt'}`
          : 'docs  Pictures  Music'
      case 'cd':
        if (arg === 'docs' || arg === 'docs/' || arg === '~/docs') setDocs(true)
        else if (['', '~', '..'].includes(arg)) setDocs(false)
        else return 'Try cd docs or cd ~'
        return ''
      case 'cat': {
        const path = arg.replace(/^docs\//, '')
        if (path === '.postcard' && extras.visit.count > 1) {
          const art =
            extras.visit.count > 2
              ? '  .   *     ☾   .   *\n    /\\    /\\    /\\\n___/  \\__/  \\__/  \\___'
              : '   (  )\n    ) (\n  [____]D\n   ‾‾‾‾'
          return `${art}\nVisit #${extras.visit.count} · Tehran\n${extras.visit.count > 2 ? 'A little night sky for the road.' : 'Saved you a cup. Come back for the next postcard.'}`
        }
        if (path === '.secret') return 'You found the back door. Try sudo hire-me.'
        if (path === 'README.txt') return welcome
        if (path === 'TXT.txt' && !trashed) return text
        return 'Try cat docs/README.txt'
      }
      case 'neofetch':
        return 'Zorin OS · Virtual desktop\nHost    HP Pavilion 15\nShell   Desk terminal\nBuilt   React + Three.js'
      case 'music':
        playback.toggleSound()
        return playback.playing ? 'Music paused' : 'Playing Ambient Gold'
      case 'lamp':
        toggleLamp()
        return 'Lamp switch toggled'
      case 'open':
        if (!['files', 'editor', 'pictures', 'music', 'settings'].includes(arg))
          return 'Type help for available apps.'
        open(arg as AppId)
        return ''
      case 'exit':
        close()
        return ''
      default:
        return `${cmd}: command not found. Type help.`
    }
  }
  const bottom = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (lines.length) bottom.current?.scrollIntoView({ block: 'nearest' })
  }, [lines])
  return (
    <form
      className="z-terminal"
      onSubmit={(event) => {
        event.preventDefault()
        const command = input.trim()
        if (!command) return
        const history = [...commands, command].slice(-60)
        save('history', history)
        setCommands(history)
        setCursor(history.length)
        setInput('')
        if (command === 'clear') return setLines([])
        const result = run(command)
        setLines([...lines, `${prompt} ${command}`, result].filter(Boolean).slice(-100))
      }}
    >
      <p>
        Zorin OS · Desk terminal
        <br />
        Type <b>help</b> for commands. History is saved here. Use <b>history -c</b> to
        clear it.
      </p>
      {lines.length > 0 && <pre>{lines.join('\n')}</pre>}
      <label>
        <b>{prompt}</b>
        <input
          ref={bottom}
          maxLength={240}
          aria-label="Terminal command"
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
            event.preventDefault()
            const index = Math.max(
              0,
              Math.min(commands.length, cursor + (event.key === 'ArrowUp' ? -1 : 1)),
            )
            setCursor(index)
            setInput(commands[index] ?? '')
          }}
        />
      </label>
    </form>
  )
}

function stamp(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`
}
export function MusicPlayer({ playback, art }: { playback: Playback; art: string }) {
  const { ambient, playing, toggleSound } = playback
  const [position, setPosition] = useState(ambient.currentTime)
  const [length, setLength] = useState(ambient.duration || 0)
  useEffect(() => {
    function sync() {
      setPosition(ambient.currentTime)
      setLength(ambient.duration || 0)
    }
    sync()
    ambient.addEventListener('timeupdate', sync)
    ambient.addEventListener('loadedmetadata', sync)
    return () => {
      ambient.removeEventListener('timeupdate', sync)
      ambient.removeEventListener('loadedmetadata', sync)
    }
  }, [ambient])
  return (
    <div className="z-player">
      <img src={art} alt="Pixel art sunset over a lake" />
      <section>
        <small>
          <Headphones /> Desk speakers
        </small>
        <h2>Ambient Gold</h2>
        <p>Harris Heller</p>
        <input
          type="range"
          min="0"
          max={length}
          step="0.1"
          value={position}
          disabled={!length}
          aria-label="Seek"
          onChange={(event) => {
            ambient.currentTime = event.target.valueAsNumber
            setPosition(ambient.currentTime)
          }}
        />
        <div>
          <time>{stamp(position)}</time>
          <button
            type="button"
            onClick={toggleSound}
            aria-label={playing ? 'Pause' : 'Play'}
          >
            {playing ? <Pause /> : <Play />}
          </button>
          <time>{length ? stamp(length) : '–:––'}</time>
        </div>
        <label>
          Volume · {playback.volume}%
          <input
            type="range"
            min="0"
            max="100"
            aria-label="Speaker volume"
            value={playback.volume}
            onChange={(e) => playback.setVolume(e.currentTarget.valueAsNumber)}
          />
        </label>
      </section>
    </div>
  )
}
export function Pictures({
  art,
  sunset,
  setSunset,
  preview,
  setPreview,
}: {
  art: string
  sunset: boolean
  preview: boolean
  setPreview: (value: boolean) => void
  setSunset: (value: boolean) => void
}) {
  return (
    <div className="z-pictures">
      <div
        className={preview ? 'z-sunset' : 'z-desert'}
        style={preview ? { backgroundImage: `url(${art})` } : undefined}
      />
      <div>
        <button type="button" aria-pressed={!preview} onClick={() => setPreview(false)}>
          Desert
        </button>
        <button type="button" aria-pressed={preview} onClick={() => setPreview(true)}>
          Sunset
        </button>
        <button
          type="button"
          disabled={preview === sunset}
          onClick={() => setSunset(preview)}
        >
          {preview === sunset ? (
            <>
              <Check /> Wallpaper
            </>
          ) : (
            'Set wallpaper'
          )}
        </button>
      </div>
    </div>
  )
}

export function Settings({
  lamp,
  toggleLamp,
  playback,
  rain,
  toggleRain,
  open,
}: {
  lamp: boolean
  toggleLamp: () => void
  playback: Playback
  rain: boolean
  toggleRain: () => void
  open: (id: AppId) => void
}) {
  const [now, setNow] = useState(Date.now)
  const end = playback.deadline
  useEffect(() => {
    if (!end) return
    setNow(Date.now())
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [end])
  return (
    <div className="z-settings">
      <h2>Desk controls</h2>
      <button type="button" aria-pressed={lamp} onClick={toggleLamp}>
        <LampDesk /> Desk lamp
      </button>
      <button type="button" aria-pressed={rain} onClick={toggleRain}>
        <CloudRain /> Rainy evening
      </button>
      <button
        type="button"
        aria-pressed={playback.playing}
        onClick={playback.toggleSound}
      >
        <Music /> Ambient music
      </button>
      <button type="button" aria-pressed={!!end} onClick={playback.pomodoro}>
        <Timer />{' '}
        {end
          ? `Focus · ${stamp(Math.max(0, Math.ceil((end - now) / 1000)))}`
          : 'Focus · 25 minutes'}
      </button>
      <button type="button" onClick={() => open('pictures')}>
        <Picture /> Change wallpaper
      </button>
    </div>
  )
}
