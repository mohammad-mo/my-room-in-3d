import { LinearFilter } from 'three'
import { busProgress, collectStar, starGoal } from '../bus-mission'
import { paint, randomSequence } from './textures'

type Phase = 'ready' | 'playing' | 'paused' | 'over' | 'escaping' | 'gone'
const recordKey = 'desk.sunset-run.best'
const ground = 344
const bus = [
  '  ############    ',
  ' #yyyyyyyyyyyy#   ',
  ' #bbbbbbbbbbbb#   ',
  ' #wbbbwbbbwbbbw#  ',
  ' #wbbbwbbbwbbbw#  ',
  ' #yyyyyyyyyyyyyy##',
  ' #o############yy#',
  ' #yyyyyyyyyyyyyyw#',
  ' ##ddd######ddd###',
  '   dwd      dwd   ',
  '   ddd      ddd   ',
]
const cone = ['   #   ', '  #o#  ', '  #o#  ', ' #www# ', ' #ooo# ', '#ooooo#', '#######']
const star = [
  '    y    ',
  '   ywy   ',
  '   ywy   ',
  'yyywwwyyy',
  ' ywwwwwy ',
  '  ywwwy  ',
  '  ywywy  ',
  ' yy   yy ',
]
const colors: Record<string, string> = {
  '#': '#211331',
  b: '#493670',
  y: '#ffcb43',
  w: '#fffadd',
  o: '#ff611e',
  d: '#120c22',
}

function pixels(
  c: CanvasRenderingContext2D,
  rows: string[],
  x: number,
  y: number,
  scale: number,
) {
  for (const [i, row] of rows.entries()) {
    for (const [j, key] of [...row].entries()) {
      if (key === ' ') continue
      c.fillStyle = colors[key]
      c.fillRect(Math.round(x) + j * scale, Math.round(y) + i * scale, scale, scale)
    }
  }
}

// A second, pre-painted course. Only the road and game sprites redraw.
function midnightCity() {
  return paint(960, 405, (c) => {
    const random = randomSequence(29)
    const sky = c.createLinearGradient(0, 0, 0, ground)
    sky.addColorStop(0, '#0b0c2e')
    sky.addColorStop(0.65, '#303573')
    sky.addColorStop(1, '#fa6999')
    c.fillStyle = sky
    c.fillRect(0, 0, 960, 405)
    c.fillStyle = '#c9e8ff'
    for (let i = 0; i < 94; i++) c.fillRect(random() * 960, random() * 225, 3, 3)
    for (let j = -10; j <= 10; j++) {
      const radius = Math.round(Math.sqrt(100 - j * j)) * 5
      c.fillRect(710 - radius, 130 + j * 5, radius * 2, 5)
    }
    for (const layer of [0, 1]) {
      const ink = layer ? '#141331' : '#383061'
      for (let x = 0; x < 960; x += 60) {
        const y = 172 + layer * 72 + Math.floor(random() * 10) * 9
        c.fillStyle = ink
        c.fillRect(x, y, 56, ground - y)
        c.fillRect(x + 10, y - 8, 20, 8)
        for (let row = y + 12; row < ground; row += 15) {
          for (let col = x + 7; col < x + 50; col += 12) {
            if (random() < 0.58) continue
            c.fillStyle = layer ? '#ffd994' : '#8b94e6'
            c.fillRect(col, row, 6, 6)
          }
        }
      }
    }
  })
}

// World coordinates are monitor pixels. Keep the simulation independent of React
// and use short substeps so even a slow frame can't skip a cone.
export class SunsetRun {
  readonly texture = paint(960, 405, () => {})
  private c = this.texture.image.getContext('2d') as CanvasRenderingContext2D
  private phase: Phase = 'ready'
  private listeners = new Set<() => void>()
  private x = 145
  private y = 0
  private speedY = 0
  private distance = 0
  private score = 0
  private best = 0
  private shield = 0
  private cooldown = 0
  private obstacles = [{ x: 840, taken: false }]
  private changed = true

  readonly unlocked = busProgress().stage === 'rescued'
  private city = this.unlocked ? midnightCity() : null
  private night = this.unlocked
  private escapeTime = 0

  get escaping() {
    return this.phase === 'escaping' || this.phase === 'gone'
  }
  switchCourse() {
    if (!this.unlocked || this.escaping) return
    this.night = !this.night
    this.set(this.phase)
  }
  dispose() {
    this.city?.dispose()
    this.texture.dispose()
  }

  constructor() {
    this.texture.minFilter = LinearFilter
    this.texture.generateMipmaps = false
    try {
      this.best = Number(localStorage.getItem(recordKey)) || 0
    } catch {}
  }

  subscribe = (fn: () => void) => {
    this.listeners.add(fn)
    return () => {
      this.listeners.delete(fn)
    }
  }
  status = () => this.phase
  private set(phase: Phase) {
    this.phase = phase
    this.changed = true
    for (const fn of this.listeners) fn()
  }
  pause = () => {
    if (this.phase === 'playing') this.set('paused')
  }
  toggle = () => {
    if (this.escaping) return
    if (this.phase === 'playing') this.pause()
    else if (this.phase === 'paused') this.set('playing')
    else this.start()
  }
  private start() {
    this.x = 145
    this.y = this.speedY = this.distance = this.score = this.cooldown = this.shield = 0
    this.obstacles = [{ x: 840, taken: false }]
    this.set('playing')
  }
  press(index: number) {
    if (this.escaping) return
    if (index === 7) {
      this.toggle()
      return
    }
    if (index === 4) {
      this.start()
      return
    }
    if (this.phase !== 'playing') this.toggle()
    if ((index === 5 || index === 3) && this.y === 0) this.speedY = 730
    if (index === 6 && this.cooldown <= 0) {
      this.cooldown = 4
      this.shield = 1.15
    }
  }
  private finish(phase: 'over' | 'escaping') {
    this.best = Math.max(this.best, this.points)
    try {
      localStorage.setItem(recordKey, String(this.best))
    } catch {}
    this.set(phase)
  }
  private step(dt: number, direction: number, braking: boolean) {
    const scroll = dt * (310 + Math.min(260, this.distance / 60)) * (braking ? 0.62 : 1)
    this.distance += scroll
    this.shield = Math.max(0, this.shield - dt)
    this.cooldown = Math.max(0, this.cooldown - dt)
    this.x = Math.min(580, Math.max(60, this.x + direction * dt * 290))
    this.speedY -= dt * 1680
    this.y = Math.max(0, this.y + this.speedY * dt)
    if (!this.y) this.speedY = 0
    for (const obstacle of this.obstacles) {
      obstacle.x -= scroll
      if (Math.abs(this.x - obstacle.x) > 53) continue
      if (!obstacle.taken && this.y > 84) {
        this.score += 100
        obstacle.taken = true
        if (collectStar()) {
          this.finish('escaping')
          return
        }
      }
      if (this.y < 33 && !this.shield) {
        this.finish('over')
        return
      }
    }
    if (this.obstacles[0].x < -50) this.obstacles.shift()
    const last = this.obstacles[this.obstacles.length - 1]
    if (!last || last.x < 540)
      this.obstacles.push({ x: 1060 + Math.random() * 165, taken: false })
  }
  private get points() {
    return Math.floor(this.distance / 12) + this.score
  }

  frame(dt: number, direction: number, braking: boolean, wallpaper: CanvasImageSource) {
    if (this.phase !== 'playing' && this.phase !== 'escaping' && !this.changed) return
    let time = Math.min(0.09, dt)
    while (time > 0 && this.phase === 'playing') {
      const step = Math.min(time, 1 / 100)
      this.step(step, direction, braking)
      time -= step
    }
    if (this.phase === 'escaping') {
      this.escapeTime += Math.min(dt, 0.12)
      this.y = Math.max(0, this.y - dt * 340)
      this.x += (200 + 1200 * this.escapeTime) * Math.min(dt, 0.12)
      if (this.escapeTime > 1.4 || matchMedia('(prefers-reduced-motion: reduce)').matches)
        this.set('gone')
    }
    this.changed = false
    const c = this.c
    c.drawImage(this.night && this.city ? this.city.image : wallpaper, 0, 0, 960, 405)
    c.fillStyle = '#21153a'
    c.fillRect(0, ground, 960, 61)
    c.fillStyle = '#f8b495'
    c.fillRect(0, ground, 960, 5)
    c.fillStyle = '#846497'
    for (let i = 0; i < 11; i++) c.fillRect(100 * i - (this.distance % 100), 376, 53, 6)
    if (!this.escaping)
      for (const item of this.obstacles) {
        pixels(c, cone, item.x - 21, ground - 42, 6)
        if (!item.taken) pixels(c, star, item.x - 23, ground - 165, 5)
      }
    const top = ground - this.y - 55
    if (this.shield) {
      c.fillStyle = '#69f2ff62'
      c.strokeStyle = '#ceffff'
      c.lineWidth = 4
      c.beginPath()
      c.ellipse(this.x, top + 27, 55, 35, 0, 0, Math.PI * 2)
      c.fill()
      c.stroke()
    }
    pixels(c, bus, this.x - 45, top, 5)
    c.textAlign = 'left'
    c.font = 'bold 29px monospace'
    c.fillStyle = 'white'
    c.fillText(`SCORE ${String(this.points).padStart(5, '0')}`, 28, 43)
    c.textAlign = 'right'
    c.fillText(`BEST ${String(this.best).padStart(5, '0')}`, 932, 43)
    c.textAlign = 'center'
    const { stage, stars } = busProgress()
    if (stage === 'parked' || this.escaping) {
      pixels(c, star, 28, 58, 3)
      c.textAlign = 'left'
      c.fillStyle = '#ffdc78'
      c.fillText(`${stars}/${starGoal}`, 65, 80)
      c.textAlign = 'center'
    }
    if (this.phase === 'escaping' || this.phase === 'gone') {
      c.fillText('NEXT STOP  ·  ???', 480, 180)
    } else if (this.phase === 'playing') {
      c.fillStyle = this.cooldown ? '#bcb0ca' : '#9dfbff'
      c.fillText(this.cooldown ? `□  ${Math.ceil(this.cooldown)}s` : '□ SHIELD', 480, 43)
    } else {
      const title = {
        ready: this.night ? 'MIDNIGHT CITY' : 'SUNSET RUN',
        over: 'GAME OVER',
        paused: 'PAUSED',
      }[this.phase]
      c.fillStyle = '#1b0f36a1'
      c.fillRect(0, 90, 960, 181)
      c.font = '900 88px monospace'
      c.fillStyle = '#582058'
      c.fillText(title, 480, 180)
      c.fillStyle = '#fff4c9'
      c.fillText(title, 480, 173)
      c.font = 'bold 29px monospace'
      c.fillStyle = '#fff'
      c.fillText(
        this.phase === 'ready'
          ? 'Jump the cones  ·  Collect stars'
          : this.phase === 'over'
            ? 'Press × to try again'
            : 'Press △ to resume',
        480,
        230,
      )
    }
    this.texture.needsUpdate = true
  }
}
