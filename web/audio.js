// Short, filtered noise bursts for the rollers, latch and tape shell.
let context, noise
export function enable() {
  if (!window.AudioContext) return
  if (!context) {
    context = new AudioContext()
    const rate = context.sampleRate
    noise = context.createBuffer(1, rate, rate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < rate; i++) data[i] = Math.random() * 2 - 1
  }
  if (context.state === 'suspended') context.resume().catch(() => {})
}

function burst(delay, length, hz, level, q = 1, attack = 0.003) {
  const start = context.currentTime + delay
  const source = context.createBufferSource()
  source.buffer = noise
  const filter = context.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.value = hz
  filter.frequency.exponentialRampToValueAtTime(hz * 0.76, start + length)
  filter.Q.value = q
  const amp = context.createGain()
  amp.gain.setValueAtTime(0, start)
  amp.gain.linearRampToValueAtTime(level, start + attack)
  amp.gain.exponentialRampToValueAtTime(0.0001, start + length)
  source.connect(filter).connect(amp).connect(context.destination)
  source.start(start, Math.random() * 0.3, length)
}

export function sound(type, muted) {
  if (!context || muted) return
  if (type === 'load' || type === 'eject') {
    const end = type === 'load' ? 0.18 : 0.125
    burst(0, 0.063, 1690, 0.16)
    burst(0.01, 0.32, 540, 0.14, 8, 0.064)
    burst(end, 0.11, 246, 0.44)
    burst(end + 0.012, 0.062, 1280, 0.14)
    burst(end + 0.036, 0.04, 2550, 0.066)
  } else if (type === 'static') {
    burst(0, 0.22, 4800, 0.036, 0.6, 0.018)
  } else {
    burst(0, 0.096, 310, 0.28)
    burst(0.01, 0.047, 1200, 0.097)
  }
}
