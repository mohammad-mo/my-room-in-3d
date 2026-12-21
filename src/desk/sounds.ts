// A compound effect stays busy until its last scheduled source ends.
export function oneShot<Args extends unknown[]>(
  start: (...args: Args) => AudioScheduledSourceNode | undefined,
) {
  let playing = false
  return (...args: Args) => {
    if (playing) return
    const last = start(...args)
    if (!last) return
    playing = true
    last.addEventListener(
      'ended',
      () => {
        playing = false
      },
      { once: true },
    )
  }
}

// Short original toy chirps. A pair of slightly different pitch curves
// lets the two figures answer one another without loading audio assets.
export function chirp(ctx: AudioContext, output: AudioNode, second: boolean, delay = 0) {
  const pan = ctx.createStereoPanner()
  pan.pan.value = second ? -0.16 : -0.35
  pan.connect(output)
  for (const i of [0, 1]) {
    const tone = ctx.createOscillator(),
      gain = ctx.createGain()
    tone.type = 'sine'
    const start = ctx.currentTime + delay + i * 0.139
    const hz = (second ? 770 : 895) * (i ? 1.26 : 1)
    tone.frequency.setValueAtTime(hz * 0.75, start)
    tone.frequency.exponentialRampToValueAtTime(hz * 1.35, start + 0.056)
    tone.frequency.exponentialRampToValueAtTime(hz * 0.89, start + 0.156)
    gain.gain.setValueAtTime(0, start)
    gain.gain.linearRampToValueAtTime(0.085, start + 0.018)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.18)
    tone.connect(gain).connect(pan)
    tone.start(start)
    tone.stop(start + 0.185)
    if (i) {
      tone.onended = () => pan.disconnect()
      return tone
    }
  }
}

// A soft two-note bell at the end of a focus session.
export function chime(ctx: AudioContext, output: AudioNode) {
  for (const [offset, hz] of [
    [0, 659.25],
    [0.26, 987.77],
  ]) {
    const t = ctx.currentTime + offset
    const bell = ctx.createOscillator(),
      gain = ctx.createGain()
    bell.frequency.value = hz
    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(0.09, t + 0.015)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.6)
    bell.connect(gain).connect(output)
    bell.start(t)
    bell.stop(t + 1.65)
    bell.onended = () => gain.disconnect()
  }
}

// A silent tap per channel. Follow both the bass envelope and the actual
// low-frequency waveform, without routing filtered sound back into the mix.
export function bassMeter(input: AudioNode) {
  const filter = input.context.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = 155
  const analyser = input.context.createAnalyser()
  analyser.fftSize = 512
  input.connect(filter).connect(analyser)
  const samples = new Float32Array(analyser.fftSize)
  return {
    level: 0,
    read() {
      analyser.getFloatTimeDomainData(samples)
      let energy = 0
      for (const sample of samples) energy += sample * sample
      const rms = Math.sqrt(energy / samples.length)
      // Use energy, not the signed cone displacement, for the light envelope.
      this.level = Math.tanh(14 * rms)
      return Math.tanh(13 * rms + 14 * samples[samples.length - 1])
    },
    dispose() {
      input.disconnect(filter)
      filter.disconnect()
    },
  }
}

// Two reeds share a short breath of air. The pressure dips at the end of
// each toot and the second one sustains a little longer.
export function doubleHonk(ctx: AudioContext, output: AudioNode, volume = 1) {
  let last: OscillatorNode | undefined
  const wave = ctx.createPeriodicWave(
    new Float32Array(8),
    new Float32Array([0, 1, 0.69, 0.43, 0.22, 0.11, 0.09, 0.04]),
  )
  for (const [offset, length] of [
    [0, 0.13],
    [0.235, 0.275],
  ]) {
    const start = ctx.currentTime + offset
    const end = start + length
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0, start)
    gain.gain.linearRampToValueAtTime(0.105 * volume, start + 0.017)
    gain.gain.linearRampToValueAtTime(0.076 * volume, end)
    gain.gain.exponentialRampToValueAtTime(0.0001, end + 0.08)
    gain.connect(output)
    for (const hz of [365, 461]) {
      const reed = ctx.createOscillator()
      reed.setPeriodicWave(wave)
      reed.frequency.setValueAtTime(hz * 0.9, start)
      reed.frequency.linearRampToValueAtTime(hz, start + 0.03)
      reed.frequency.linearRampToValueAtTime(hz * 0.98, end)
      reed.frequency.linearRampToValueAtTime(hz * 0.89, end + 0.07)
      reed.connect(gain)
      reed.start(start)
      reed.stop(end + 0.085)
      last = reed
    }
  }
  return last
}

// Short gear whirr with a pickup click and a softer stop as the rollers seat the disc.
export function driveSound(ctx: AudioContext, output: AudioNode) {
  const rate = ctx.sampleRate
  const buffer = ctx.createBuffer(1, Math.floor(rate * 1.04), rate)
  const data = buffer.getChannelData(0)
  let phase = 0,
    friction = 0
  for (let i = 0; i < data.length; i++) {
    const t = i / rate
    const speed = Math.min(1, t * 9, Math.max(0, (0.96 - t) * 6))
    phase += (2 * Math.PI * (116 + 95 * speed)) / rate
    const noise = Math.random() * 2 - 1
    friction += 0.21 * (noise - friction)
    const snap = Math.exp(-145 * t) + 0.85 * Math.exp(-135 * Math.abs(t - 0.912))
    data[i] =
      speed * (0.012 * Math.sin(phase) + 0.006 * Math.sin(phase * 3) + 0.052 * friction) +
      snap * (noise * 0.12 + friction * 0.24)
  }
  const motor = ctx.createBufferSource()
  motor.buffer = buffer
  motor.connect(output)
  motor.start()
  return () => motor.stop()
}

// A brief electrical snap followed by a much quieter, uneven 50 Hz buzz.
export function shortCircuit(ctx: AudioContext, output: AudioNode) {
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.42), ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) {
    const t = i / ctx.sampleRate
    const hum = Math.sin(2 * Math.PI * 50 * t)
    const snap = Math.exp(-112 * t) + 0.48 * Math.exp(-90 * Math.abs(t - 0.154))
    const noise = Math.random() * 2 - 1
    data[i] =
      0.31 * noise * snap + (0.055 * hum + 0.09 * noise * hum ** 8) * Math.exp(-12 * t)
  }
  const arc = ctx.createBufferSource()
  arc.buffer = buffer
  arc.connect(output)
  arc.onended = () => arc.disconnect()
  arc.start()
  return arc
}
