import { useEffect, useRef, useState } from 'react'
import { Music2, Pause, Play } from 'lucide-react'

type MusicLabels = {
  title: string
  play: string
  pause: string
  playing: string
  note: string
  unavailable: string
}

const melody = [60, 64, 67, 72, 67, 64, 62, 65, 69, 74, 69, 65, 60, 64, 67, 72, 67, 64, 59, 62, 67, 71, 67, 62]
const bass = [36, 41, 36, 43]
const beat = 60 / 68 / 2

function midiFrequency(note: number) {
  return 440 * 2 ** ((note - 69) / 12)
}

function playNote(context: AudioContext, destination: AudioNode, note: number, start: number, length: number, volume: number) {
  const envelope = context.createGain()
  envelope.gain.setValueAtTime(0.0001, start)
  envelope.gain.exponentialRampToValueAtTime(volume, start + 0.018)
  envelope.gain.exponentialRampToValueAtTime(0.0001, start + length)
  envelope.connect(destination)

  const fundamental = midiFrequency(note)
  const partials = [
    { ratio: 1, level: 1, type: 'sine' as OscillatorType },
    { ratio: 2, level: 0.24, type: 'sine' as OscillatorType },
    { ratio: 3, level: 0.08, type: 'triangle' as OscillatorType },
    { ratio: 4, level: 0.025, type: 'sine' as OscillatorType },
  ]
  let remainingPartials = partials.length

  partials.forEach(({ ratio, level, type }) => {
    const oscillator = context.createOscillator()
    const partial = context.createGain()
    oscillator.type = type
    oscillator.frequency.setValueAtTime(fundamental * ratio, start)
    partial.gain.value = level
    oscillator.connect(partial).connect(envelope)
    oscillator.onended = () => {
      oscillator.disconnect()
      partial.disconnect()
      remainingPartials -= 1
      if (remainingPartials === 0) envelope.disconnect()
    }
    oscillator.start(start)
    oscillator.stop(start + length + 0.04)
  })
}

function composeLoop(context: AudioContext, destination: AudioNode, start: number) {
  melody.forEach((note, index) => {
    const at = start + index * beat
    if (index % 6 === 0) playNote(context, destination, bass[index / 6], at, 2.4, 0.19)
    playNote(context, destination, note, at, 2.05, 0.16)
  })
}

export default function LoveStoryMusic({ labels }: { labels: MusicLabels }) {
  const [playing, setPlaying] = useState(false)
  const [unavailable, setUnavailable] = useState(false)
  const contextRef = useRef<AudioContext | null>(null)
  const pianoRef = useRef<GainNode | null>(null)
  const loopRef = useRef<number | null>(null)
  const playingRef = useRef(false)
  const startingRef = useRef(false)

  async function startMusic() {
    if (playingRef.current || startingRef.current) return
    startingRef.current = true
    try {
      const AudioContextClass = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!AudioContextClass) throw new Error('Audio is unavailable')
      const context = contextRef.current ?? new AudioContextClass()
      contextRef.current = context
      // Prime Web Audio synchronously from the guest's tap. Mobile Safari can
      // otherwise report a running player while keeping its output muted.
      const unlock = context.createBufferSource()
      unlock.buffer = context.createBuffer(1, 1, context.sampleRate)
      unlock.connect(context.destination)
      unlock.start(0)
      const resume = context.resume()
      await resume

      if (context.state === 'running' && loopRef.current === null) {
        const delay = context.createDelay(1)
        const feedback = context.createGain()
        const dry = context.createGain()
        const wet = context.createGain()
        const piano = context.createGain()
        delay.delayTime.value = 0.26
        feedback.gain.value = 0.16
        dry.gain.value = 0.92
        wet.gain.value = 0.2
        piano.gain.value = 0.92
        pianoRef.current = piano
        delay.connect(feedback).connect(delay)
        delay.connect(wet).connect(context.destination)
        dry.connect(context.destination)
        piano.connect(dry)
        piano.connect(delay)

        const loopDuration = melody.length * beat
        const schedule = () => composeLoop(context, piano, context.currentTime + 0.08)
        schedule()
        loopRef.current = window.setInterval(schedule, loopDuration * 1000)
      }
      if (context.state !== 'running') throw new Error('Audio requires a user gesture')
      setUnavailable(false)
      playingRef.current = true
      setPlaying(true)
    } catch {
      setUnavailable(true)
      setPlaying(false)
    } finally {
      startingRef.current = false
    }
  }

  async function toggleMusic() {
    if (!playingRef.current) return startMusic()
    if (loopRef.current !== null) window.clearInterval(loopRef.current)
    loopRef.current = null
    playingRef.current = false
    setPlaying(false)
    const context = contextRef.current
    const piano = pianoRef.current
    if (context && piano) {
      piano.gain.cancelScheduledValues(context.currentTime)
      piano.gain.setTargetAtTime(0.0001, context.currentTime, 0.055)
      await new Promise(resolve => window.setTimeout(resolve, 220))
      await context.close()
    }
    contextRef.current = null
    pianoRef.current = null
  }

  useEffect(() => {
    const startAfterInvitationOpens = () => { void startMusic() }
    window.addEventListener('wedding-invitation:opened', startAfterInvitationOpens)
    return () => {
      window.removeEventListener('wedding-invitation:opened', startAfterInvitationOpens)
      if (loopRef.current !== null) window.clearInterval(loopRef.current)
      void contextRef.current?.close()
    }
  }, [])

  return <div className={`story-music ${playing ? 'is-playing' : ''}`}>
    <button className="music-toggle" type="button" onClick={() => void toggleMusic()} aria-pressed={playing} aria-label={playing ? labels.pause : labels.play}>
      {playing ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}
    </button>
    <div className="music-copy">
      <span className="music-title"><Music2 size={14} aria-hidden="true" />{labels.title}</span>
      <span className="music-caption" aria-live="polite">{unavailable ? labels.unavailable : playing ? labels.playing : labels.note}</span>
    </div>
    <span className="music-bars" aria-hidden="true"><i/><i/><i/><i/><i/></span>
  </div>
}
