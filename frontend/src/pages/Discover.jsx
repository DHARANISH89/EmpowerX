import { useState, useRef, useEffect } from 'react'
import Layout from '../components/Layout'
import { 
  Eye, 
  Camera, 
  Upload, 
  Activity, 
  AlertCircle, 
  Sparkles,
  Clock,
  Compass
} from 'lucide-react'
import client from '../api/client'

export const Discover = () => {
  const [imageSrc, setImageSrc] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  
  // Results from YOLOv8 endpoint
  const [detectResult, setDetectResult] = useState(null)
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 })
  
  // Camera capture states
  const [cameraActive, setCameraActive] = useState(false)
  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const streamRef = useRef(null)
  const imageRef = useRef(null)

  // Clean up camera on unmount
  useEffect(() => {
    return () => {
      stopCamera()
    }
  }, [])

  const startCamera = async () => {
    try {
      setError(null)
      setCameraActive(true)
      const constraints = { video: { width: 640, height: 480, facingMode: 'environment' } }
      const stream = await navigator.mediaDevices.getUserMedia(constraints)
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
      }
    } catch (err) {
      console.error(err)
      setError('Could not access device camera. Please check permissions.')
      setCameraActive(false)
    }
  }

  function stopCamera() {
    setCameraActive(false)
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
  }

  const capturePhoto = () => {
    if (!videoRef.current || !canvasRef.current) return
    
    const canvas = canvasRef.current
    const context = canvas.getContext('2d')
    const video = videoRef.current
    
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    context.drawImage(video, 0, 0, canvas.width, canvas.height)
    
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85)
    setImageSrc(dataUrl)
    setDimensions({ width: video.videoWidth, height: video.videoHeight })
    
    stopCamera()
    processImage(dataUrl)
  }

  const handleFileUpload = (e) => {
    const file = e.target.files[0]
    if (!file) return

    setError(null)
    const reader = new FileReader()
    reader.onload = (event) => {
      const img = new Image()
      img.onload = () => {
        setDimensions({ width: img.width, height: img.height })
        setImageSrc(event.target.result)
        processImage(event.target.result)
      }
      img.src = event.target.result
    }
    reader.readAsDataURL(file)
  }

  const dataUrlToBlob = async (dataUrl) => {
    const response = await fetch(dataUrl)
    return response.blob()
  }

  const processImage = async (dataUrl) => {
    setLoading(true)
    setDetectResult(null)
    setError(null)

    try {
      const blob = await dataUrlToBlob(dataUrl)
      const formData = new FormData()
      formData.append('file', blob, 'frame.jpg')

      const response = await client.post('/discover/', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      })

      setDetectResult(response.data)
    } catch (err) {
      console.error(err)
      setError(err.response?.data?.detail || 'Object detection service returned an error.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Layout>
      <div className="flex flex-col gap-6">
        {/* Header card */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 glass-card p-6 rounded-2xl">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-brand-500/10 border border-brand-500/25 text-brand-400">
              <Eye className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-slate-100">Discover Me</h1>
              <p className="text-xs text-dark-400">Detect nearby objects from a camera snapshot or uploaded image.</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Image Area */}
          <div className="lg:col-span-8 flex flex-col gap-4">
            <div className="glass-card p-4 rounded-2xl border border-dark-850 bg-dark-950/20">
              
              {/* Media viewer screen */}
              <div className="relative aspect-video w-full rounded-xl overflow-hidden bg-dark-950 border border-dark-850 flex items-center justify-center">
                {cameraActive ? (
                  <div className="w-full h-full relative">
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-transparent via-brand-500 to-transparent animate-[slideUp_2s_ease-in-out_infinite] pointer-events-none"></div>
                  </div>
                ) : imageSrc ? (
                  <div className="w-full h-full relative flex items-center justify-center">
                    <img
                      ref={imageRef}
                      src={imageSrc}
                      alt="Captured environment"
                      className="max-w-full max-h-full object-contain"
                    />
                    
                    {/* Render bounding boxes */}
                    {detectResult?.detections && dimensions.width > 0 && (
                      <div className="absolute inset-0">
                        {detectResult.detections.map((obj, index) => {
                          const { x1, y1, x2, y2 } = obj.bbox
                          const left = `${(x1 / dimensions.width) * 100}%`
                          const top = `${(y1 / dimensions.height) * 100}%`
                          const width = `${((x2 - x1) / dimensions.width) * 100}%`
                          const height = `${((y2 - y1) / dimensions.height) * 100}%`

                          return (
                            <div
                              key={index}
                              className="absolute border-2 border-brand-500 rounded bg-brand-500/10 transition-all duration-300 group hover:border-accent-cyan hover:bg-accent-cyan/10"
                              style={{ left, top, width, height }}
                            >
                              {/* Label hover overlay */}
                              <span className="absolute -top-6 left-0 bg-brand-600 group-hover:bg-accent-cyan text-white text-[10px] font-extrabold px-1.5 py-0.5 rounded shadow whitespace-nowrap">
                                {obj.label} ({(obj.confidence * 100).toFixed(0)}%)
                              </span>
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-center flex flex-col items-center gap-4 p-8 select-none">
                    <div className="h-16 w-16 rounded-full bg-dark-900 border border-dark-800 flex items-center justify-center text-dark-500 mb-2">
                      <Compass className="h-8 w-8" />
                    </div>
                    <h3 className="text-base font-bold text-slate-300">No Image Captured</h3>
                    <p className="text-xs text-dark-400 max-w-sm">Capture a snapshot using your webcam or upload a local image to detect objects.</p>
                  </div>
                )}

                {/* Loading Spinner */}
                {loading && (
                  <div className="absolute inset-0 bg-dark-950/70 backdrop-blur-sm flex flex-col items-center justify-center gap-3">
                    <div className="h-10 w-10 border-4 border-brand-500 border-t-transparent rounded-full animate-spin"></div>
                    <span className="text-xs text-brand-400 font-bold tracking-wider animate-pulse">Running object detection...</span>
                  </div>
                )}
              </div>

              {/* Control Actions bar */}
              <div className="flex flex-wrap justify-between items-center gap-4 mt-4 pt-4 border-t border-dark-850/60">
                <div className="flex gap-2">
                  {!cameraActive ? (
                    <button
                      onClick={startCamera}
                      className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-dark-900 hover:bg-dark-800 border border-dark-800 hover:text-slate-100 text-dark-200 transition-colors"
                    >
                      <Camera className="h-4 w-4" />
                      <span>Use Camera</span>
                    </button>
                  ) : (
                    <button
                      onClick={capturePhoto}
                      className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-brand-600 hover:bg-brand-500 text-white shadow shadow-brand-600/20 transition-colors"
                    >
                      <Camera className="h-4 w-4 animate-pulse" />
                      <span>Snap Photo</span>
                    </button>
                  )}

                  {cameraActive && (
                    <button
                      onClick={stopCamera}
                      className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold border border-dark-800 hover:bg-dark-900/60 text-dark-400 hover:text-slate-200 transition-colors"
                    >
                      <span>Cancel</span>
                    </button>
                  )}
                </div>

                <div className="flex gap-2">
                  <label className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-dark-900 hover:bg-dark-800 border border-dark-800 text-dark-200 cursor-pointer transition-colors">
                    <Upload className="h-4 w-4" />
                    <span>Upload Image</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

            </div>

            {/* Error banner */}
            {error && (
              <div className="p-4 rounded-xl border border-rose-500/20 bg-rose-500/10 text-rose-300 flex items-start gap-3">
                <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
                <div className="text-xs leading-relaxed font-semibold">
                  <p className="font-extrabold">Service Error</p>
                  <p>{error}</p>
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Discover Reports */}
          <div className="lg:col-span-4 flex flex-col gap-6">
            {/* Scene Description Card */}
            <div className="glass-card p-6 rounded-2xl flex flex-col gap-4">
              <h3 className="text-sm font-bold text-slate-200 flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-brand-400" />
                <span>Scene Summary</span>
              </h3>
              
              <div className="p-4 rounded-xl bg-dark-950/40 border border-dark-850 text-xs text-dark-200 leading-relaxed font-medium min-h-[100px] flex items-center justify-center">
                {detectResult ? (
                  <p className="text-slate-200 text-sm leading-relaxed">{detectResult.description}</p>
                ) : (
                  <p className="text-dark-500 text-center">Detection results will appear here with a short description of the environment.</p>
                )}
              </div>
            </div>

            {/* Model stats card */}
            <div className="glass-card p-6 rounded-2xl flex flex-col gap-4">
              <h3 className="text-sm font-bold text-slate-200 flex items-center gap-2">
                <Activity className="h-4 w-4 text-brand-400" />
                <span>Detection Results</span>
              </h3>

              {detectResult?.detections && detectResult.detections.length > 0 ? (
                <div className="flex flex-col gap-2 max-h-[220px] overflow-y-auto">
                  {detectResult.detections.map((obj, i) => (
                    <div key={i} className="flex justify-between items-center px-3 py-2 rounded-lg bg-dark-900/40 border border-dark-850">
                      <span className="text-xs font-bold text-slate-200 capitalize">{obj.label}</span>
                      <span className="text-[11px] font-bold text-brand-400">{(obj.confidence * 100).toFixed(0)}% Match</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-dark-500 text-center py-4">No objects detected yet.</p>
              )}

              {detectResult && (
                <div className="flex items-center gap-2 text-[10px] text-dark-400 mt-2 border-t border-dark-850/60 pt-3">
                  <Clock className="h-3.5 w-3.5" />
                  <span>Inference Latency: {detectResult.latency_ms?.toFixed(1) ?? '0.0'}ms</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
      <canvas ref={canvasRef} className="hidden" />
    </Layout>
  )
}
export default Discover
