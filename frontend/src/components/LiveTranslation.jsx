import { useState, useRef, useEffect, useCallback } from 'react'
import { 
  Camera, 
  Mic, 
  Play, 
  Square, 
  Trash2, 
  Video, 
  Volume2, 
  Languages, 
  Activity, 
  AlertCircle
} from 'lucide-react'
import { useWebSocket } from '../hooks/useWebSocket'
import ConfidenceBadge from './ConfidenceBadge'
import ConnectionStatus from './ConnectionStatus'
import client from '../api/client'

export const LiveTranslation = () => {
  const [mode, setMode] = useState('sign') // 'sign' or 'speech'
  const [isRecording, setIsRecording] = useState(false)
  const [translations, setTranslations] = useState([])
  const [apiError, setApiError] = useState(null)
  
  // Webcam refs
  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const streamRef = useRef(null)
  const frameIntervalRef = useRef(null)
  
  // Audio refs
  const mediaRecorderRef = useRef(null)
  const audioChunksRef = useRef([])

  // Callback for WebSocket messages
  const handleWsMessage = useCallback((data) => {
    if (data.event_type === 'translation') {
      setTranslations((prev) => [
        {
          id: Date.now() + Math.random().toString(36).substr(2, 9),
          text: data.text,
          confidence: data.confidence,
          mode: 'sign',
          timestamp: data.timestamp || new Date().toISOString(),
          latency: data.latency_ms || 120,
        },
        ...prev,
      ])
    }
  }, [])

  // Hook for WebSocket sign translation
  const { isConnected, error: wsError, sendMessage } = useWebSocket(handleWsMessage)

  // Clean up streaming on mode switch or unmount
  useEffect(() => {
    return () => {
      stopStreaming()
    }
  }, [mode])

  // --- Sign Language Webcam Stream Logic ---
  const startWebcam = async () => {
    try {
      setApiError(null)
      const constraints = { video: { width: 640, height: 480, facingMode: 'user' } }
      const stream = await navigator.mediaDevices.getUserMedia(constraints)
      streamRef.current = stream
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        videoRef.current.muted = true
        await videoRef.current.play().catch((playError) => {
          console.warn('Webcam video play() prevented:', playError)
        })
      }

      setIsRecording(true)

      // Periodically capture canvas frames and send via WebSocket
      frameIntervalRef.current = setInterval(() => {
        captureAndSendFrame()
      }, 120) // ~8 fps — fills the 30-frame model window in ~3.75s
    } catch (err) {
      console.error('Failed to access webcam:', err)
      setApiError('Unable to access webcam. Please check permissions.')
      setIsRecording(false)
    }
  }

  const captureAndSendFrame = () => {
    if (!videoRef.current || !canvasRef.current || !isConnected) return

    const canvas = canvasRef.current
    const context = canvas.getContext('2d')
    const video = videoRef.current

    // Draw video frame to hidden canvas
    canvas.width = 320
    canvas.height = 240
    context.drawImage(video, 0, 0, canvas.width, canvas.height)

    // Export frame as Base64 JPEG chunk
    const base64Data = canvas.toDataURL('image/jpeg', 0.6)
    // Strip header "data:image/jpeg;base64,"
    const strippedBase64 = base64Data.split(',')[1]

    // Send payload to WebSocket
    sendMessage({
      mode: 'sign',
      video_chunk: strippedBase64
    })
  }

  // --- Speech Audio Recording Logic ---
  const startRecordingAudio = async () => {
    try {
      setApiError(null)
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream
      audioChunksRef.current = []

      const mediaRecorder = new MediaRecorder(stream)
      mediaRecorderRef.current = mediaRecorder

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data)
        }
      }

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' })
        await sendAudioData(audioBlob)
      }

      mediaRecorder.start()
      setIsRecording(true)
    } catch (err) {
      console.error('Failed to access microphone:', err)
      setApiError('Unable to access microphone. Please check permissions.')
      setIsRecording(false)
    }
  }

  const sendAudioData = async (audioBlob) => {
    try {
      setApiError(null)

      const formData = new FormData()
      formData.append('file', audioBlob, 'speech.webm')

      const response = await client.post('/speech/', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      })

      const result = response.data
      if (result) {
        setTranslations((prev) => [
          {
            id: Date.now() + Math.random().toString(36).substr(2, 9),
            text: result.text,
            confidence: result.language_probability || 0.95,
            mode: 'speech',
            timestamp: new Date().toISOString(),
            latency: result.latency_ms || 250,
          },
          ...prev,
        ])
      }
    } catch (err) {
      console.error('Speech transcription API failed:', err)
      setApiError('Transcription error: ' + (err.response?.data?.detail || err.message))
    }
  }

  // --- Common Start / Stop toggles ---
  const handleStart = () => {
    if (mode === 'sign') {
      startWebcam()
    } else {
      startRecordingAudio()
    }
  }

  function stopStreaming() {
    setIsRecording(false)
    
    if (frameIntervalRef.current) {
      clearInterval(frameIntervalRef.current)
      frameIntervalRef.current = null
    }

    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop()
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }

    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
  }

  const handleStop = () => {
    stopStreaming()
  }

  const clearTranslations = () => {
    setTranslations([])
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Top Header Card */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 glass-card p-6 rounded-2xl">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-brand-500/10 border border-brand-500/25 text-brand-400">
            <Languages className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-100">Live Translation</h1>
            <p className="text-xs text-dark-400">Stream sign language via WebSockets or transcribe speech using Whisper</p>
          </div>
        </div>
        
        {/* Connection status for Websocket */}
        {mode === 'sign' && (
          <ConnectionStatus isConnected={isConnected} error={wsError} />
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Control / Input Column */}
        <div className="lg:col-span-7 flex flex-col gap-6">
          {/* Mode Switcher */}
          <div className="glass-card p-2.5 rounded-xl flex gap-1 bg-dark-900/40">
            <button
              onClick={() => { stopStreaming(); setMode('sign') }}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold transition-all duration-300 ${
                mode === 'sign' 
                  ? 'bg-brand-600 text-white shadow-lg glow-indigo' 
                  : 'text-dark-300 hover:text-slate-100 hover:bg-dark-800/40'
              }`}
            >
              <Video className="h-4 w-4" />
              <span>ASL Sign Language</span>
            </button>
            <button
              onClick={() => { stopStreaming(); setMode('speech') }}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold transition-all duration-300 ${
                mode === 'speech' 
                  ? 'bg-brand-600 text-white shadow-lg glow-indigo' 
                  : 'text-dark-300 hover:text-slate-100 hover:bg-dark-800/40'
              }`}
            >
              <Mic className="h-4 w-4" />
              <span>Speech-to-Text</span>
            </button>
          </div>

          {/* Capture Feed Box */}
          <div className="glass-card p-4 rounded-2xl relative overflow-hidden aspect-video bg-dark-950 flex flex-col items-center justify-center border border-dark-850">
            {mode === 'sign' ? (
              // Webcam Display
              isRecording ? (
                <div className="w-full h-full relative group">
                  <video 
                    ref={videoRef} 
                    autoPlay 
                    playsInline 
                    muted 
                    className="w-full h-full object-cover rounded-xl border border-dark-800 shadow-inner"
                  />
                  {/* Neon scan effect line overlay */}
                  <div className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-transparent via-brand-400 to-transparent animate-[slideUp_2s_ease-in-out_infinite] pointer-events-none"></div>
                  <div className="absolute top-3 left-3 bg-red-500/95 text-white text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded flex items-center gap-1">
                    <span className="h-1.5 w-1.5 rounded-full bg-white animate-ping"></span>
                    Live Streaming
                  </div>
                </div>
              ) : (
                <div className="text-center flex flex-col items-center p-6 gap-3 select-none">
                  <div className="h-16 w-16 rounded-full bg-dark-900 border border-dark-800 flex items-center justify-center text-dark-500 mb-2">
                    <Camera className="h-8 w-8" />
                  </div>
                  <h3 className="text-base font-bold text-slate-300">ASL Webcam Capture</h3>
                  <p className="text-xs text-dark-400 max-w-sm">Start webcam capture to stream video frames to the real-time TFLite sign language model.</p>
                </div>
              )
            ) : (
              // Audio Recording Indicator
              isRecording ? (
                <div className="text-center flex flex-col items-center gap-6 p-6">
                  {/* Waveform animation */}
                  <div className="flex items-end justify-center gap-1.5 h-16 w-full max-w-[180px]">
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((bar) => {
                      const heights = ['h-4', 'h-10', 'h-14', 'h-8', 'h-16', 'h-6', 'h-12', 'h-10', 'h-5', 'h-8']
                      const delays = ['0.1s', '0.3s', '0.2s', '0.5s', '0.4s', '0.6s', '0.1s', '0.3s', '0.7s', '0.2s']
                      return (
                        <div 
                          key={bar} 
                          className={`w-2.5 rounded-full bg-gradient-to-t from-brand-600 to-accent-violet ${heights[bar - 1]}`}
                          style={{
                            animation: `pulse 1.2s infinite alternate`,
                            animationDelay: delays[bar - 1]
                          }}
                        />
                      )
                    })}
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <h3 className="text-base font-bold text-brand-400">Microphone Active</h3>
                    <p className="text-xs text-dark-400">Recording audio. Click stop to transcribe via Whisper.</p>
                  </div>
                </div>
              ) : (
                <div className="text-center flex flex-col items-center p-6 gap-3 select-none">
                  <div className="h-16 w-16 rounded-full bg-dark-900 border border-dark-800 flex items-center justify-center text-dark-500 mb-2">
                    <Mic className="h-8 w-8" />
                  </div>
                  <h3 className="text-base font-bold text-slate-300">Speech Audio Input</h3>
                  <p className="text-xs text-dark-400 max-w-sm">Start recording your voice using the microphone. Stop recording to send and receive text transcription.</p>
                </div>
              )
            )}

            {/* Hidden Canvas utility */}
            <canvas ref={canvasRef} className="hidden" />
          </div>

          {/* Trigger Panel */}
          <div className="flex justify-between items-center gap-4">
            <div className="flex gap-3">
              {!isRecording ? (
                <button
                  onClick={handleStart}
                  className="flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-bold bg-brand-600 hover:bg-brand-500 text-white shadow-lg glow-indigo transition-all duration-300"
                >
                  <Play className="h-4 w-4" />
                  <span>{mode === 'sign' ? 'Start Streaming' : 'Start Recording'}</span>
                </button>
              ) : (
                <button
                  onClick={handleStop}
                  className="flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-bold bg-rose-600 hover:bg-rose-500 text-white shadow-lg glow-rose transition-all duration-300"
                >
                  <Square className="h-4 w-4" />
                  <span>{mode === 'sign' ? 'Stop Streaming' : 'Stop & Transcribe'}</span>
                </button>
              )}
            </div>

            {translations.length > 0 && (
              <button
                onClick={clearTranslations}
                className="flex items-center gap-2 px-4 py-3 rounded-xl text-sm font-semibold border border-dark-850 hover:bg-dark-900/60 text-dark-300 hover:text-rose-400 transition-colors"
              >
                <Trash2 className="h-4 w-4" />
                <span>Clear Logs</span>
              </button>
            )}
          </div>

          {/* User notification alerts */}
          {(apiError || (mode === 'sign' && wsError)) && (
            <div className="p-4 rounded-xl border border-rose-500/20 bg-rose-500/10 text-rose-300 flex items-start gap-3">
              <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
              <div className="text-xs leading-relaxed">
                <p className="font-bold">Error Occurred</p>
                <p>{apiError || wsError}</p>
              </div>
            </div>
          )}
        </div>

        {/* Right Output Log Column */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-200 flex items-center gap-2">
              <Activity className="h-4 w-4 text-brand-400" />
              <span>Real-Time Feed</span>
            </h2>
            <span className="text-[10px] text-dark-400 font-bold tracking-wider uppercase bg-dark-900 px-2 py-1 rounded border border-dark-850">
              {translations.length} Events
            </span>
          </div>

          {/* Translation Logs container */}
          <div className="glass-card rounded-2xl p-4 flex flex-col gap-3 h-[420px] overflow-y-auto border border-dark-850 bg-dark-900/20">
            {translations.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-6 text-dark-500 select-none">
                <div className="animate-pulse h-12 w-12 rounded-full border border-dark-800 flex items-center justify-center mb-3">
                  <Languages className="h-5 w-5" />
                </div>
                <p className="text-xs font-semibold">Feed is empty</p>
                <p className="text-[11px] text-dark-500 mt-1 max-w-[200px]">Start streaming capture inputs on the left side to see translation logs</p>
              </div>
            ) : (
              translations.map((item) => (
                <div 
                  key={item.id} 
                  className="p-4 rounded-xl bg-dark-900/60 border border-dark-800/60 shadow flex flex-col gap-3 animate-slide-up relative group"
                >
                  <div className="flex items-center justify-between gap-4">
                    {/* Mode Tag */}
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold tracking-wider uppercase text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded border border-indigo-500/20">
                      {item.mode === 'sign' ? <Video className="h-3 w-3" /> : <Volume2 className="h-3 w-3" />}
                      <span>{item.mode === 'sign' ? 'Sign' : 'Speech'}</span>
                    </span>
                    
                    {/* Timestamp & Latency */}
                    <div className="flex items-center gap-2 text-[10px] text-dark-400">
                      <span>{item.latency}ms</span>
                      <span>•</span>
                      <span>{new Date(item.timestamp).toLocaleTimeString()}</span>
                    </div>
                  </div>

                  {/* Transcribed text */}
                  <p className="text-sm font-medium leading-relaxed text-slate-100 pr-4">
                    {item.text}
                  </p>

                  {/* Confidence Badge footer */}
                  <div className="flex items-center gap-2 pt-1 border-t border-dark-850/60">
                    <ConfidenceBadge confidence={item.confidence} />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
export default LiveTranslation
