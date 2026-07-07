import { useEffect, useRef, useState } from 'react'
import { AlertCircle, Clock, Mic, Square, Upload, Volume2 } from 'lucide-react'
import Layout from '../components/Layout'
import client from '../api/client'

export default function SpeechToText() {
  const [transcript, setTranscript] = useState('')
  const [recording, setRecording] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [lastResult, setLastResult] = useState(null)

  const mediaRecorderRef = useRef(null)
  const streamRef = useRef(null)
  const chunksRef = useRef([])
  const recordingRef = useRef(false)
  const chunkTimerRef = useRef(null)

  const MAX_AUDIO_BYTES = 5 * 1024 * 1024

  async function uploadAudio(blob, filename = 'speech.webm') {
    if (!blob || blob.size === 0) return

    if (blob.size > MAX_AUDIO_BYTES) {
      setError('Audio file is too large. Please keep uploads under 5 MB.')
      return
    }

    setLoading(true)
    setError(null)

    try {
      const formData = new FormData()
      formData.append('file', blob, filename)

      const response = await client.post('/speech/', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      })

      const result = response.data
      if (result.text) {
        setTranscript((current) => `${current} ${result.text}`.trim())
      }
      setLastResult(result)
    } catch (err) {
      console.error(err)
      setError(err.response?.data?.detail || 'Speech transcription failed.')
    } finally {
      setLoading(false)
    }
  }

  function stopStreamTracks() {
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
  }

  function clearChunkTimer() {
    if (chunkTimerRef.current) {
      clearTimeout(chunkTimerRef.current)
      chunkTimerRef.current = null
    }
  }

  function stopRecording() {
    recordingRef.current = false
    setRecording(false)
    clearChunkTimer()

    const recorder = mediaRecorderRef.current
    if (recorder?.state === 'recording') {
      recorder.stop()
    } else {
      stopStreamTracks()
    }
  }

  async function startRecording() {
    try {
      setError(null)
      recordingRef.current = true
      setRecording(true)

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream
      chunksRef.current = []

      const mediaRecorder = new MediaRecorder(stream)
      mediaRecorderRef.current = mediaRecorder

      mediaRecorder.ondataavailable = (event) => {
        if (event.data?.size > 0) {
          chunksRef.current.push(event.data)
        }
      }

      mediaRecorder.onstop = async () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' })
        chunksRef.current = []

        if (blob.size > MAX_AUDIO_BYTES) {
          setError('Recorded audio chunk is too large. Please keep clips under 5 MB.')
          stopStreamTracks()
          return
        }

        await uploadAudio(blob, 'speech.webm')

        if (recordingRef.current) {
          startRecording()
        } else {
          stopStreamTracks()
        }
      }

      mediaRecorder.start()
      clearChunkTimer()
      chunkTimerRef.current = setTimeout(() => {
        if (mediaRecorder.state === 'recording') {
          mediaRecorder.stop()
        }
      }, 4000)
    } catch (err) {
      console.error(err)
      recordingRef.current = false
      setRecording(false)
      stopStreamTracks()
      setError('Could not access microphone. Please check browser permissions.')
    }
  }

  async function handleFileUpload(event) {
    const file = event.target.files?.[0]
    if (!file) return

    await uploadAudio(file, file.name)
    event.target.value = ''
  }

  useEffect(() => {
    return () => {
      recordingRef.current = false
      clearChunkTimer()
      if (mediaRecorderRef.current?.state === 'recording') {
        mediaRecorderRef.current.stop()
      }
      stopStreamTracks()
    }
  }, [])

  return (
    <Layout>
      <div className="flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 glass-card p-6 rounded-2xl">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-brand-500/10 border border-brand-500/25 text-brand-400">
              <Volume2 className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-slate-100">Speech to Text</h1>
              <p className="text-xs text-dark-400">Capture microphone audio or upload a file for transcription. Live chunks are limited to 4 seconds and uploads are capped at 5 MB.</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={recording ? stopRecording : startRecording}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-colors ${
                recording
                  ? 'bg-rose-600 hover:bg-rose-500 text-white'
                  : 'bg-brand-600 hover:bg-brand-500 text-white shadow shadow-brand-600/20'
              }`}
            >
              {recording ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              <span>{recording ? 'Stop' : 'Start Listening'}</span>
            </button>

            <label className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-dark-900 hover:bg-dark-800 border border-dark-800 text-dark-200 cursor-pointer transition-colors">
              <Upload className="h-4 w-4" />
              <span>Upload Audio</span>
              <input
                type="file"
                accept="audio/*"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-8 glass-card p-6 rounded-2xl flex flex-col gap-4">
            <div className="flex items-center justify-between gap-3 border-b border-dark-850/60 pb-4">
              <h2 className="text-sm font-bold text-slate-200">Live Transcript</h2>
              {recording && (
                <span className="text-[11px] font-bold text-rose-300 bg-rose-500/10 border border-rose-500/20 rounded-full px-2.5 py-1">
                  Recording
                </span>
              )}
            </div>

            <div className="min-h-[260px] rounded-xl bg-dark-950/40 border border-dark-850 p-5 text-sm leading-7 text-slate-200">
              {transcript || (
                <span className="text-dark-500">Transcribed speech will appear here after each audio chunk is processed.</span>
              )}
            </div>

            {loading && (
              <div className="flex items-center gap-2 text-xs text-brand-400 font-bold">
                <div className="h-3.5 w-3.5 border-2 border-brand-500 border-t-transparent rounded-full animate-spin"></div>
                <span>Transcribing audio...</span>
              </div>
            )}
          </section>

          <aside className="lg:col-span-4 flex flex-col gap-6">
            <div className="glass-card p-6 rounded-2xl flex flex-col gap-4">
              <h3 className="text-sm font-bold text-slate-200">Last Result</h3>

              {lastResult ? (
                <div className="flex flex-col gap-3 text-xs">
                  <div className="flex justify-between gap-3">
                    <span className="text-dark-400">Language</span>
                    <span className="font-bold text-slate-200">{lastResult.language}</span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-dark-400">Confidence</span>
                    <span className="font-bold text-brand-400">
                      {(lastResult.language_probability * 100).toFixed(0)}%
                    </span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-dark-400">Latency</span>
                    <span className="font-bold text-slate-200 flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {lastResult.latency_ms?.toFixed(1) ?? '0.0'}ms
                    </span>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-dark-500 text-center py-4">No transcription yet.</p>
              )}
            </div>

            {error && (
              <div className="p-4 rounded-xl border border-rose-500/20 bg-rose-500/10 text-rose-300 flex items-start gap-3">
                <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
                <div className="text-xs leading-relaxed font-semibold">
                  <p className="font-extrabold">Speech Error</p>
                  <p>{error}</p>
                </div>
              </div>
            )}
          </aside>
        </div>
      </div>
    </Layout>
  )
}
