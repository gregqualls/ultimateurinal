type Tone = {
  frequency: number
  duration: number
  type?: OscillatorType
  gain?: number
}

export class SfxPlayer {
  private context: AudioContext | null = null

  private muted = false

  private started = false

  public toggleMute(): boolean {
    this.muted = !this.muted
    return this.muted
  }

  public isMuted(): boolean {
    return this.muted
  }

  public unlock(): void {
    if (this.started) {
      return
    }

    const AudioContextClass = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioContextClass) {
      return
    }

    this.context = new AudioContextClass()
    this.started = true
  }

  public select(): void {
    this.play([{ frequency: 520, duration: 0.06, type: 'triangle', gain: 0.05 }])
  }

  public clearSelection(): void {
    this.play([{ frequency: 290, duration: 0.1, type: 'sine', gain: 0.05 }])
  }

  public success(): void {
    this.play([
      { frequency: 440, duration: 0.08, type: 'triangle', gain: 0.06 },
      { frequency: 660, duration: 0.1, type: 'triangle', gain: 0.06 },
      { frequency: 880, duration: 0.14, type: 'triangle', gain: 0.06 },
    ])
  }

  public wrong(): void {
    this.play([
      { frequency: 180, duration: 0.14, type: 'square', gain: 0.045 },
      { frequency: 140, duration: 0.16, type: 'square', gain: 0.04 },
    ])
  }

  public levelUp(): void {
    this.play([
      { frequency: 450, duration: 0.08, type: 'sine', gain: 0.06 },
      { frequency: 650, duration: 0.1, type: 'sine', gain: 0.06 },
      { frequency: 950, duration: 0.12, type: 'sine', gain: 0.06 },
      { frequency: 1200, duration: 0.15, type: 'sine', gain: 0.06 },
    ])
  }

  public lifeLost(): void {
    this.play([
      { frequency: 220, duration: 0.12, type: 'sawtooth', gain: 0.05 },
      { frequency: 165, duration: 0.14, type: 'sawtooth', gain: 0.05 },
    ])
  }

  private play(sequence: Tone[]): void {
    if (this.muted || !this.context) {
      return
    }

    const startTime = this.context.currentTime
    let cursor = 0

    sequence.forEach((tone) => {
      const oscillator = this.context?.createOscillator()
      const gainNode = this.context?.createGain()

      if (!oscillator || !gainNode || !this.context) {
        return
      }

      oscillator.frequency.value = tone.frequency
      oscillator.type = tone.type ?? 'sine'

      gainNode.gain.setValueAtTime(0.0001, startTime + cursor)
      gainNode.gain.exponentialRampToValueAtTime(tone.gain ?? 0.06, startTime + cursor + 0.01)
      gainNode.gain.exponentialRampToValueAtTime(0.0001, startTime + cursor + tone.duration)

      oscillator.connect(gainNode)
      gainNode.connect(this.context.destination)

      oscillator.start(startTime + cursor)
      oscillator.stop(startTime + cursor + tone.duration)

      cursor += tone.duration + 0.02
    })
  }
}
