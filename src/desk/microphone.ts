import { useCallback, useEffect, useRef, useState } from 'react'

type MicState = 'offer' | 'pending' | 'live' | 'error' | null
export function useMicrophone(disabled: boolean) {
  const [state, setState] = useState<MicState>(null)
  const analyser = useRef<AnalyserNode | null>(null)
  const release = useRef<(() => void) | null>(null)
  const stop = useCallback(() => {
    release.current?.()
    release.current = null
    analyser.current = null
    setState(null)
  }, [])
  useEffect(() => {
    if (disabled) stop()
    function hidden() {
      if (document.hidden) stop()
    }
    document.addEventListener('visibilitychange', hidden)
    return () => {
      document.removeEventListener('visibilitychange', hidden)
      release.current?.()
    }
  }, [disabled, stop])
  async function listen() {
    stop()
    setState('pending')
    let cancelled = false
    let context: AudioContext | undefined
    let stream: MediaStream | undefined
    release.current = () => {
      cancelled = true
      stream?.getTracks().forEach((track) => {
        track.stop()
      })
      if (context && context.state !== 'closed') void context.close()
    }
    try {
      context = new AudioContext()
      await context.resume()
      if (cancelled) return
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (cancelled) {
        stream.getTracks().forEach((track) => {
          track.stop()
        })
        return
      }
      const input = context.createMediaStreamSource(stream)
      const node = context.createAnalyser()
      node.fftSize = 1024
      node.smoothingTimeConstant = 0.72
      // Analysis only. Never route captured audio to an output or recorder.
      input.connect(node)
      analyser.current = node
      stream.getAudioTracks()[0].addEventListener('ended', stop, { once: true })
      setState('live')
    } catch {
      if (!cancelled) {
        stop()
        setState('error')
      }
    }
  }
  return { state, analyser, listen, stop, offer: () => setState('offer') }
}
