/**
 * App.jsx — Root composition component.
 *
 * This is the wiring layer. It composes hooks, services, and components
 * but contains zero business logic. Every piece is delegated:
 *
 *  - useComfyUI        → WebSocket, uploads, generation lifecycle
 *  - workflow-engine   → Load manifests, build workflow JSON, default params
 *  - usePresets        → Save/load/export parameter presets
 *  - useHistory        → Generation history for the gallery
 *  - useURLState       → Sync params with URL for sharing
 *  - useKeyboardShortcuts → Global hotkeys
 *  - useToast          → Notification API
 *  - useFirstRun       → Onboarding modal
 */

import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { Upload, FileAudio, FileImage, Play, RefreshCw, Monitor, HelpCircle, Link, ExternalLink, Zap, Dice5 } from 'lucide-react'
import { cn } from './lib/utils'

// Services
import { loadWorkflowRegistry, getDefaultParams, buildWorkflow } from './services/workflow-engine'
import { loadInstalledWorkflows, installWorkflowPack } from './services/pack-installer'

// Hooks
import { useComfyUI, STATUS } from './hooks/useComfyUI'
import { usePresets } from './hooks/usePresets'
import { useHistory } from './hooks/useHistory'
import { useURLState } from './hooks/useURLState'
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts'
import { useFirstRun, FirstRunModal } from './components/FirstRunModal'
import { useToast } from './components/Toast'

// Components
import { ParameterPanel } from './components/ParamControl'
import { Gallery } from './components/Gallery'
import { PresetGallery } from './components/PresetGallery'
import { ShortcutsPanel, HelpButton } from './components/ShortcutsPanel'

export default function App() {
  const toast = useToast()
  const videoRef = useRef(null)

  // ── Core state ──
  const [workflows, setWorkflows] = useState([])
  const [activeWorkflow, setActiveWorkflow] = useState(null)
  const [files, setFiles] = useState({ image: null, audio: null })
  const [comfyUrl, setComfyUrl] = useState('localhost:8188')
  const [audioPreviewUrl, setAudioPreviewUrl] = useState(null)

  // ── UI state ──
  const [showShortcuts, setShowShortcuts] = useState(false)
  const [showPresetModal, setShowPresetModal] = useState(false)

  // ── Hooks ──
  const { showFirstRun, completeFirstRun, resetFirstRun } = useFirstRun()
  const comfy = useComfyUI({ comfyUrl })

  // ── Load workflows on mount ──
  useEffect(() => {
    async function init() {
      try {
        // Load built-in workflows from public/workflows/
        const builtIn = await loadWorkflowRegistry()

        // Load installed packs from IndexedDB
        let installed = []
        try { installed = await loadInstalledWorkflows() } catch (e) { /* no installed packs */ }

        // Merge (installed override built-in by ID)
        const merged = [...builtIn]
        for (const pack of installed) {
          if (!merged.find(w => w.id === pack.id)) {
            merged.push(pack)
          }
        }

        setWorkflows(merged)

        // Check URL for workflow selection
        const urlParams = new URLSearchParams(window.location.search)
        const urlWorkflowId = urlParams.get('workflow')
        const initial = merged.find(w => w.id === urlWorkflowId) || merged[0]
        setActiveWorkflow(initial)

        toast.success(`Loaded ${merged.length} workflow${merged.length > 1 ? 's' : ''}`)
      } catch (err) {
        toast.error('Failed to load workflows: ' + err.message)
        console.error(err)
      }
    }
    init()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // ── Params (manifest-driven, URL-synced) ──
  const defaultParams = useMemo(
    () => activeWorkflow ? getDefaultParams(activeWorkflow.manifest) : {},
    [activeWorkflow]
  )
  const urlState = useURLState({ manifest: activeWorkflow?.manifest, defaults: defaultParams })
  const { params, setParams } = urlState

  // ── Presets & History (workflow-scoped) ──
  const presets = usePresets(activeWorkflow?.manifest?.id)
  const history = useHistory(activeWorkflow?.manifest?.id)

  // ── Audio preview URL ──
  useEffect(() => {
    if (files.audio) {
      const url = URL.createObjectURL(files.audio)
      setAudioPreviewUrl(url)
      return () => URL.revokeObjectURL(url)
    } else {
      setAudioPreviewUrl(null)
    }
  }, [files.audio])

  // ── Switch workflow handler ──
  const switchWorkflow = useCallback((wf) => {
    setActiveWorkflow(wf)
    const newDefaults = getDefaultParams(wf.manifest)
    setParams(newDefaults)
  }, [setParams])

  const handlePresetSelect = (preset) => {
    // Switch workflow if needed
    if (preset.workflowId && preset.workflowId !== activeWorkflow?.id) {
      const target = workflows.find(w => w.id === preset.workflowId)
      if (target) {
        setActiveWorkflow(target)
        // Defer param update until next render cycle where activeWorkflow matches
        setTimeout(() => {
          setParams(prev => ({ ...prev, ...preset.params }))
          toast.success(`Switched to ${preset.name}`)
        }, 100)
        return
      }
    }
    setParams(prev => ({ ...prev, ...preset.params }))
    toast.success(`Loaded "${preset.name}"`)
  }

  const handleMotoMotoQuickGen_DEPRECATED = async () => {
    if (comfy.isBusy) return

    // Ensure LTX workflow
    if (activeWorkflow?.id !== 'ltx-lipsync') {
      const ltx = workflows.find(w => w.id === 'ltx-lipsync')
      if (ltx) {
        setActiveWorkflow(ltx)
        toast.loading("Switched to LTX-2. Click again to generate!")
        return
      } else {
        toast.error("LTX-2 workflow missing!")
        return
      }
    }

    toast.loading("🦛 Summoning Moto Moto...")

    try {
      // 1. Audio
      let audioBlob = null
      try {
        const r = await fetch('/audio/moto-moto.mp3')
        if (r.ok) audioBlob = await r.blob()
        else throw new Error('Audio not found')
      } catch {
        if (files.audio) audioBlob = files.audio
        else throw new Error("Missing /audio/moto-moto.mp3")
      }

      // 2. Face
      let faceBlob = null
      const hair = ['blonde', 'brunette', 'black', 'redhead'][Math.floor(Math.random() * 4)]
      try {
        // Try face1.jpg to face5.jpg
        const id = Math.floor(Math.random() * 5) + 1
        const r = await fetch(`/faces/face${id}.jpg`)
        if (r.ok) faceBlob = await r.blob()
        else throw new Error('Face not found')
      } catch {
        if (files.image) faceBlob = files.image
        else {
          try {
            const r = await fetch('/faces/default.jpg')
            if (r.ok) faceBlob = await r.blob()
            else throw new Error("No faces")
          } catch {
            // Check if an image is already loaded in files
            if (files.image) faceBlob = files.image
            else throw new Error("Please upload a face or add /public/faces/face1.jpg!")
          }
        }
      }

      // 3. Set Files
      setFiles({
        image: new File([faceBlob], `moto-${hair}.jpg`, { type: faceBlob.type }),
        audio: new File([audioBlob], "moto-moto.mp3", { type: audioBlob.type })
      })

      // 4. Set Params
      const newParams = {
        width: 512,
        height: 896,
        camera_lora: 'dolly-in',
        camera_strength: 0.85,
        prompt: `Ultra-realistic ${hair} British brat girl, 22 years old, sexy but cute, confident smirk, perfect skin, cinematic lighting, viral TikTok quality, smooth dolly in`,
        prompt_template: 'custom',
        steps: 25,
        cfg: 3.5,
        denoise: 1.0,
        seed: Math.floor(Math.random() * 1000000)
      }
      setParams(prev => ({ ...prev, ...newParams }))

      toast.success("🦛 Ready! Click Generate!")

    } catch (err) {
      toast.error(err.message)
    }
  }

  const handleGenerateFace = async () => {
    const toastId = toast.loading("Picking a random face...")
    try {
      const id = Math.floor(Math.random() * 5) + 1
      const r = await fetch(`/faces/face${id}.jpg`)
      if (r.ok) {
        const blob = await r.blob()
        setFiles(prev => ({ ...prev, image: new File([blob], `random-face-${id}.jpg`, { type: 'image/jpeg' }) }))
        toast.dismiss(toastId)
        toast.success("Face loaded!")
      } else {
        // Fallback
        const fb = await fetch('/faces/default.jpg')
        if (fb.ok) {
          const blob = await fb.blob()
          setFiles(prev => ({ ...prev, image: new File([blob], 'default-face.jpg', { type: 'image/jpeg' }) }))
          toast.dismiss(toastId)
          toast.success("Loaded default face")
        } else {
          toast.dismiss(toastId)
          toast.error("Add files to /public/faces/ (face1.jpg...face5.jpg)")
        }
      }
    } catch (e) {
      toast.dismiss(toastId)
      toast.error("Failed to load face")
    }
  }

  const handleMotoMotoQuickGen = async () => {
    const toastId = toast.loading("Summoning Moto Moto...")
    try {
      // 1. Random Face
      const id = Math.floor(Math.random() * 5) + 1
      let faceBlob
      try {
        const r = await fetch(`/faces/face${id}.jpg`)
        if (r.ok) faceBlob = await r.blob()
        else {
          const r2 = await fetch('/faces/default.jpg')
          if (r2.ok) faceBlob = await r2.blob()
        }
      } catch (e) { console.error(e) }

      if (!faceBlob) throw new Error("No faces found in /public/faces/")

      // 2. Audio
      const ar = await fetch('/audio/moto-moto.mp3')
      if (!ar.ok) throw new Error("MOTO MOTO audio missing! (public/audio/moto-moto.mp3)")
      const audioBlob = await ar.blob()

      setFiles({
        image: new File([faceBlob], `face-${id}.jpg`, { type: 'image/jpeg' }),
        audio: new File([audioBlob], 'moto-moto.mp3', { type: 'audio/mpeg' })
      })

      // 3. Params
      setParams(prev => ({
        ...prev,
        camera_lora: 'dolly-in',
        camera_strength: 0.85,
        prompt: "Ultra-realistic brunette British brat girl, 22 years old, sexy but cute, confident smirk, perfect skin, cinematic lighting, viral TikTok quality, smooth dolly in",
        prompt_template: 'custom',
        steps: 25,
        cfg: 3.5,
        denoise: 1.0,
        seed: Math.floor(Math.random() * 1000000)
      }))

      toast.dismiss(toastId)
      toast.success("Ready! Click Generate (G)!")

    } catch (e) {
      toast.dismiss(toastId)
      toast.error(e.message)
    }
  }

  // ── Generate handler ──
  const handleGenerate = useCallback(async () => {
    if (!activeWorkflow || comfy.isBusy) return

    // Validate inputs
    const manifest = activeWorkflow.manifest
    const missingInputs = Object.entries(manifest.inputs || {})
      .filter(([, config]) => config.required && !files[Object.keys(manifest.inputs).find(k => manifest.inputs[k] === config)])

    if (manifest.inputs?.image?.required && !files.image) {
      toast.error('Please upload an image')
      return
    }
    if (manifest.inputs?.audio?.required && !files.audio) {
      toast.error('Please upload an audio file')
      return
    }

    // Timeline Prototype Check
    if (params.timeline && Array.isArray(params.timeline) && params.timeline.length > 0) {
      toast('Timeline active: Generating with segments (Prototype)', { icon: '🎬' })
      // Future: Loop through segments or build complex workflow
    }

    const result = await comfy.generate({
      files,
      manifest,
      workflowData: activeWorkflow.workflowData,
      params,
      buildWorkflowFn: buildWorkflow,
    })

    if (result) {
      // Generation was queued — the WS handler in useComfyUI will update
      // status, progress, and previewUrl. We'll add to history when complete.
    }
  }, [activeWorkflow, files, params, comfy, toast])

  // ── Track generation completion for history ──
  const prevStatus = useRef(comfy.status)
  useEffect(() => {
    if (prevStatus.current === STATUS.GENERATING && comfy.status === STATUS.COMPLETE) {
      toast.success('Video generated!')
      if (comfy.previewUrl) {
        history.addToHistory({
          params: { ...params },
          outputUrl: comfy.previewUrl,
          outputType: activeWorkflow?.manifest?.output?.type || 'video',
          status: 'complete',
        })
      }
    }
    if (prevStatus.current === STATUS.GENERATING && comfy.status === STATUS.ERROR) {
      toast.error('Generation failed: ' + (comfy.error || 'Unknown error'))
      history.addToHistory({
        params: { ...params },
        status: 'failed',
        error: comfy.error,
      })
    }
    prevStatus.current = comfy.status
  }, [comfy.status]) // eslint-disable-line react-hooks/exhaustive-deps

  // ── Keyboard shortcuts ──
  useKeyboardShortcuts({
    generate: handleGenerate,
    randomizeSeed: () => {
      const seedParam = activeWorkflow?.manifest.parameters.find(p => p.type === 'seed')
      if (seedParam) {
        setParams(prev => ({ ...prev, [seedParam.id]: Math.floor(Math.random() * 1e13) }))
        toast.info('Seed randomized')
      }
    },
    savePreset: () => {
      const name = prompt('Preset name:')
      if (name) {
        presets.savePreset(name, params, comfy.previewUrl)
        toast.success(`Preset "${name}" saved`)
      }
    },
    copyShareLink: async () => {
      const copied = await urlState.copyShareURL()
      if (copied) toast.success('Share link copied!')
    },
    resetDefaults: () => {
      urlState.resetToDefaults()
      toast.info('Reset to defaults')
    },
    togglePreview: () => {
      const v = videoRef.current
      if (v) v.paused ? v.play() : v.pause()
    },
    interrupt: () => {
      comfy.interrupt()
      toast.info('Interrupt requested')
    },
    toggleHelp: () => setShowShortcuts(prev => !prev),
    switchWorkflow: (index) => {
      if (workflows[index]) switchWorkflow(workflows[index])
    },
  })

  // ── Drag & drop helpers ──
  const dragOver = (e) => { e.preventDefault(); e.currentTarget.style.borderColor = '#555' }
  const dragLeave = (e) => { e.currentTarget.style.borderColor = '' }
  const dropHandler = (e, key, mimePrefix) => {
    e.preventDefault(); e.currentTarget.style.borderColor = ''
    const f = e.dataTransfer.files[0]
    if (f && f.type.startsWith(mimePrefix)) setFiles(prev => ({ ...prev, [key]: f }))
  }

  // ── ZIP pack drop handler ──
  const handlePackDrop = async (e) => {
    e.preventDefault()
    const file = e.dataTransfer?.files[0]
    if (!file || !file.name.endsWith('.zip')) return

    const loadingId = toast.loading('Installing workflow pack...')
    try {
      const result = await installWorkflowPack(file)
      toast.dismiss(loadingId)
      if (result.installed.length > 0) {
        toast.success(`Installed ${result.installed.length} workflow(s)!`)
        // Reload workflows
        const builtIn = await loadWorkflowRegistry()
        const installed = await loadInstalledWorkflows()
        const merged = [...builtIn]
        for (const pack of installed) {
          if (!merged.find(w => w.id === pack.id)) merged.push(pack)
        }
        setWorkflows(merged)
      }
      if (result.errors.length > 0) {
        toast.error(result.errors[0])
      }
    } catch (err) {
      toast.dismiss(loadingId)
      toast.error('Pack install failed: ' + err.message)
    }
  }

  // ── Loading state ──
  if (!activeWorkflow) {
    return (
      <div className="h-screen bg-[#09090b] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-zinc-500">
          <RefreshCw className="w-6 h-6 animate-spin" />
          <span className="text-sm font-medium">Loading workflows...</span>
        </div>
      </div>
    )
  }

  const progressPercent = comfy.progress
    ? Math.round((comfy.progress.value / comfy.progress.max) * 100)
    : 0

  return (
    <div
      className="h-screen bg-[#09090b] text-zinc-100 flex flex-col overflow-hidden"
      onDragOver={(e) => { e.preventDefault() }}
      onDrop={handlePackDrop}
    >
      {/* ═══════════ MODALS ═══════════ */}
      {showFirstRun && <FirstRunModal onComplete={completeFirstRun} />}
      {showShortcuts && (
        <ShortcutsPanel
          onClose={() => setShowShortcuts(false)}
          onShowTutorial={resetFirstRun}
        />
      )}

      {/* ═══════════ HEADER ═══════════ */}
      <header className="border-b border-zinc-800/60 bg-[#09090b] flex-shrink-0 z-50">
        <div className="px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-6">
            <a href="https://feddakalkun.com" target="_blank" rel="noopener noreferrer"
              className="text-2xl font-black text-white tracking-tight hover:text-zinc-300 transition-colors">
              feddakalkun.com
            </a>
            <div className="h-6 w-px bg-zinc-800" />
            <div className="flex bg-zinc-900 rounded-lg p-0.5 border border-zinc-800">
              {workflows.map((wf) => (
                <button
                  key={wf.id || wf.manifest.id}
                  onClick={() => switchWorkflow(wf)}
                  className={cn(
                    'px-5 py-1.5 rounded-md text-xs font-semibold transition-all duration-200',
                    activeWorkflow.manifest.id === wf.manifest.id
                      ? 'bg-white text-black'
                      : 'text-zinc-500 hover:text-white'
                  )}
                >
                  {wf.manifest.name}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Share link button */}
            <button
              onClick={async () => {
                const copied = await urlState.copyShareURL()
                if (copied) toast.success('Share link copied!')
              }}
              className="p-2 rounded-lg text-zinc-600 hover:text-white hover:bg-white/5 transition-colors"
              title="Copy share link (Ctrl+K)"
            >
              <Link className="w-4 h-4" />
            </button>

            {/* Help button */}
            <HelpButton onClick={() => setShowShortcuts(true)} />

            {/* Connection status + URL */}
            <div className="flex items-center gap-3 bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-1.5">
              <div className={cn(
                'w-2 h-2 rounded-full',
                comfy.isConnected
                  ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.4)]'
                  : 'bg-red-500'
              )} />
              <input
                value={comfyUrl}
                onChange={(e) => setComfyUrl(e.target.value)}
                className="bg-transparent text-xs text-zinc-400 w-28 outline-none"
                placeholder="host:port"
              />
            </div>
          </div>
        </div>
      </header>

      {/* ═══════════ MAIN ═══════════ */}
      <main className="flex-1 w-full px-5 py-4 overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 h-full">

          {/* LEFT: Inputs + Config */}
          <div className="space-y-4 overflow-y-auto pr-2 h-full">
            {/* File inputs */}
            <div className="bg-zinc-900/50 rounded-2xl border border-zinc-800 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-[11px] font-bold text-zinc-500 uppercase tracking-widest">Input Media</h3>
                <button
                  onClick={(e) => { e.stopPropagation(); handleGenerateFace(); }}
                  className="text-[10px] bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white px-2 py-1 rounded flex items-center gap-1 transition-colors border border-zinc-700/50"
                  title="Pick random face from library"
                >
                  <Dice5 className="w-3 h-3" />
                  Random Face
                </button>
              </div>

              {/* Image */}
              <div
                className={cn(
                  'relative h-48 rounded-xl border-2 border-dashed border-zinc-700 bg-zinc-900/80 flex flex-col items-center justify-center cursor-pointer overflow-hidden transition-all hover:border-zinc-500',
                  files.image && 'border-zinc-500'
                )}
                onClick={() => document.getElementById('imageInput').click()}
                onDragOver={dragOver} onDragLeave={dragLeave}
                onDrop={(e) => dropHandler(e, 'image', 'image/')}
              >
                {files.image ? (
                  <>
                    <img src={URL.createObjectURL(files.image)} className="absolute inset-0 w-full h-full object-contain p-3" alt="" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
                    <span className="absolute bottom-2 left-3 text-[10px] text-white/60 font-mono bg-black/40 px-2 py-0.5 rounded">{files.image.name}</span>
                  </>
                ) : (
                  <div className="flex flex-col items-center gap-2 text-zinc-600">
                    <FileImage className="w-10 h-10 opacity-40" />
                    <span className="text-xs">{activeWorkflow.manifest.inputs?.image?.label || 'Drop image or click to browse'}</span>
                  </div>
                )}
                <input id="imageInput" type="file" hidden accept="image/*" onChange={(e) => setFiles(prev => ({ ...prev, image: e.target.files[0] }))} />
              </div>

              {/* Audio */}
              <div
                className={cn(
                  'relative h-16 rounded-xl border-2 border-dashed border-zinc-700 bg-zinc-900/80 flex items-center justify-center cursor-pointer transition-all hover:border-zinc-500',
                  files.audio && 'border-zinc-500'
                )}
                onClick={() => document.getElementById('audioInput').click()}
                onDragOver={dragOver} onDragLeave={dragLeave}
                onDrop={(e) => dropHandler(e, 'audio', 'audio/')}
              >
                <div className="flex items-center gap-3 text-zinc-600">
                  <FileAudio className={cn('w-5 h-5', files.audio && 'text-white')} />
                  <span className="text-xs truncate max-w-[260px]">
                    {files.audio ? files.audio.name : (activeWorkflow.manifest.inputs?.audio?.label || 'Drop audio or click to browse')}
                  </span>
                </div>
                <input id="audioInput" type="file" hidden accept="audio/*" onChange={(e) => setFiles(prev => ({ ...prev, audio: e.target.files[0] }))} />
              </div>

              {audioPreviewUrl && <audio src={audioPreviewUrl} controls className="w-full h-9 rounded-lg" />}
            </div>

            {/* Viral Preset Gallery */}
            <PresetGallery
              workflowId={activeWorkflow?.id}
              onSelectPreset={async (preset) => {
                // Update Params
                if (preset.workflowId && preset.workflowId !== activeWorkflow?.id) {
                  const target = workflows.find(w => w.id === preset.workflowId)
                  if (target) {
                    setActiveWorkflow(target)
                    // Defer param update
                    setTimeout(() => setParams(prev => ({ ...prev, ...preset.params })), 100)
                  }
                } else {
                  setParams(prev => ({ ...prev, ...preset.params }))
                }

                // Auto-load audio if present
                if (preset.audio_filename) {
                  try {
                    const r = await fetch(`/audio/${preset.audio_filename}`)
                    if (r.ok) {
                      const blob = await r.blob()
                      setFiles(prev => ({ ...prev, audio: new File([blob], preset.audio_filename, { type: 'audio/mpeg' }) }))
                      toast.success("Auto-loaded audio: " + preset.audio_filename)
                    }
                  } catch (e) {
                    console.error("Audio auto-load failed", e)
                  }
                }

                toast.success(`Loaded preset: ${preset.name}`)
              }}
            />

            {/* Parameter Panel (manifest-driven, grouped) */}
            <ParameterPanel
              parameters={activeWorkflow.manifest.parameters}
              values={params}
              onChange={setParams}
            />

            {/* Preset quick actions */}
            {presets.presets.length > 0 && (
              <div className="bg-zinc-900/50 rounded-2xl border border-zinc-800 overflow-hidden">
                <div className="px-5 py-2 bg-zinc-900/80">
                  <h4 className="text-[10px] font-bold text-zinc-600 uppercase tracking-widest">Presets</h4>
                </div>
                <div className="px-5 py-2 flex flex-wrap gap-2">
                  {presets.presets.slice(0, 6).map(p => (
                    <button
                      key={p.id}
                      onClick={() => {
                        const loaded = presets.loadPreset(p.id)
                        if (loaded) {
                          setParams(loaded)
                          toast.info(`Loaded "${p.name}"`)
                        }
                      }}
                      className="px-3 py-1.5 rounded-lg text-[10px] font-medium bg-zinc-800/60 border border-zinc-700/40 text-zinc-400 hover:text-white hover:border-zinc-600 transition-colors truncate max-w-[120px]"
                    >
                      {p.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* 🦛 VIRAL BUTTON */}
            <button
              onClick={handleMotoMotoQuickGen}
              disabled={comfy.isBusy}
              className="w-full py-4 rounded-2xl font-bold text-sm btn-viral text-white mb-3 shadow-lg flex items-center justify-center gap-2 animate-pulse-subtle"
            >
              <span className="text-xl">🦛</span>
              Generate Moto Moto Girl (Random)
            </button>

            {/* Generate Button */}
            <button
              onClick={handleGenerate}
              disabled={comfy.isBusy || !files.image || !files.audio}
              className={cn(
                'w-full py-4 rounded-2xl font-bold text-sm flex items-center justify-center gap-2.5 transition-all active:scale-[0.98] uppercase tracking-widest',
                comfy.isBusy
                  ? 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                  : 'bg-white text-black hover:bg-zinc-200 shadow-lg'
              )}
            >
              {comfy.isBusy ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4 fill-current" />}
              {comfy.status === STATUS.UPLOADING ? 'Uploading...'
                : comfy.status === STATUS.QUEUING ? 'Queuing...'
                  : comfy.status === STATUS.GENERATING ? 'Generating...'
                    : 'Generate Video (G)'}
            </button>
          </div>

          {/* RIGHT: Preview + Gallery */}
          <div className="flex flex-col gap-3 h-full min-h-0">
            {/* Video Preview */}
            <div className="bg-zinc-900/50 rounded-2xl border border-zinc-800 overflow-hidden flex-1 relative flex items-center justify-center">
              {/* Progress overlay */}
              {comfy.status === STATUS.GENERATING && (
                <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20 bg-black/80 backdrop-blur border border-zinc-700 rounded-full px-5 py-2 flex items-center gap-3">
                  <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <div>
                    <span className="text-[10px] font-bold text-white tracking-wider">GENERATING</span>
                    <div className="h-1 w-20 bg-zinc-800 rounded-full mt-1 overflow-hidden">
                      <div className="h-full bg-white transition-all duration-300 rounded-full"
                        style={{ width: `${progressPercent || 5}%` }} />
                    </div>
                  </div>
                </div>
              )}

              {/* Upload status overlay */}
              {comfy.status === STATUS.UPLOADING && (
                <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20 bg-black/80 backdrop-blur border border-zinc-700 rounded-full px-5 py-2 flex items-center gap-3">
                  <Upload className="w-3.5 h-3.5 text-white animate-pulse" />
                  <span className="text-[10px] font-bold text-white tracking-wider">UPLOADING FILES</span>
                </div>
              )}

              {comfy.previewUrl ? (
                <video ref={videoRef} src={comfy.previewUrl} controls autoPlay loop className="w-full h-full object-contain" />
              ) : (
                <div className="flex flex-col items-center gap-3 text-zinc-700 py-20">
                  <Monitor className="w-16 h-16 opacity-20 stroke-1" />
                  <p className="text-xs font-medium opacity-40 tracking-wider uppercase">Video Preview</p>
                  <p className="text-[10px] opacity-20">Press Space to play/pause</p>
                </div>
              )}
            </div>

            {/* Log panel */}
            {comfy.logs.length > 0 && (
              <div className="bg-zinc-900/30 rounded-xl border border-zinc-800/60 p-3 space-y-0.5 font-mono">
                {comfy.logs.map((log, i) => (
                  <div key={i} className="text-[10px] text-zinc-500">
                    {typeof log === 'string' ? log : log.message}
                  </div>
                ))}
              </div>
            )}

            {/* Gallery */}
            <Gallery
              history={history.history}
              onSelect={(item) => {
                setParams(item.params)
                toast.info('Settings restored from history')
              }}
              onRegenerate={(item) => {
                setParams(item.params)
                // Regenerate on next tick after params update
                setTimeout(handleGenerate, 50)
              }}
              onSavePreset={(item) => {
                const name = prompt('Preset name:')
                if (name) {
                  presets.savePreset(name, item.params, item.outputUrl)
                  toast.success(`Preset "${name}" saved`)
                }
              }}
              onDelete={history.deleteFromHistory}
              onClear={() => {
                history.clearHistory()
                toast.info('History cleared')
              }}
            />
          </div>
        </div>
      </main>
    </div>
  )
}
