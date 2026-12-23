import FastNoiseLite from 'fastnoise-lite'

const noise = new FastNoiseLite(433)
noise.SetFrequency(1)

// Sample the same slow draft at the lamp and above the coffee.
export function draft(seconds: number) {
  return noise.GetNoise(seconds * 0.085, 7)
}

export function eddy(seconds: number, phase: number) {
  return noise.GetNoise(seconds * 0.16, phase)
}
