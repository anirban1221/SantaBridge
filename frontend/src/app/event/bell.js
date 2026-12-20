/** Prepare a gentle, locally generated bell chime during a user gesture. */
export function prepareBell() {
  const AudioContextClass = window.AudioContext ?? window.webkitAudioContext
  if (!AudioContextClass) return null
  try {
    const context = new AudioContextClass()
    const resumed = context.resume().catch(() => {})
    return async () => {
      await resumed
      const now = context.currentTime
      for (const [index, frequency] of [987.77, 1318.51, 1760].entries()) {
        const oscillator = context.createOscillator()
        const gain = context.createGain()
        const start = now + index * 0.105
        oscillator.type = 'sine'
        oscillator.frequency.setValueAtTime(frequency, start)
        gain.gain.setValueAtTime(0.0001, start)
        gain.gain.exponentialRampToValueAtTime(0.055, start + 0.018)
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.9)
        oscillator.connect(gain)
        gain.connect(context.destination)
        oscillator.start(start)
        oscillator.stop(start + 0.95)
      }
      window.setTimeout(() => context.close().catch(() => {}), 1400)
    }
  } catch {
    return null
  }
}
