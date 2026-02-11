/**
 * useComfyUI — ComfyUI communication hook with state machine.
 *
 * Status lifecycle:
 *   idle → uploading → queuing → generating → complete
 *                                    ↓
 *                                  error
 *
 * Key design decisions:
 *  - previewUrl is NEVER cleared until a NEW output arrives (no flicker)
 *  - status is a finite state machine, not scattered booleans
 *  - outputConfigRef stores what we're looking for BEFORE we start generating
 *  - logs carry timestamps for debugging latency issues
 */

import { useState, useEffect, useRef, useCallback } from 'react'
import { v4 as uuidv4 } from 'uuid'

// ── Status enum ──
export const STATUS = Object.freeze({
    IDLE: 'idle',
    UPLOADING: 'uploading',
    QUEUING: 'queuing',
    GENERATING: 'generating',
    COMPLETE: 'complete',
    ERROR: 'error',
})

// ── URL helpers ──
function resolveApiUrl(comfyUrl, path) {
    // In dev with Vite proxy, use relative paths. Otherwise, full URL.
    if (comfyUrl === 'localhost:8188') return path
    return `http://${comfyUrl}${path}`
}

function resolveWsUrl(comfyUrl, clientId) {
    // If running on localhost and target is localhost:8188, use relative path to leverage Vite proxy
    // because direct connection (ws://localhost:8188) often fails due to CORS/Origin checks.
    if (comfyUrl === 'localhost:8188' || comfyUrl === '127.0.0.1:8188') {
        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
        return `${protocol}//${window.location.host}/ws?clientId=${clientId}`
    }
    // Remote URLs
    const host = comfyUrl.replace(/^https?:\/\//, '')
    return `ws://${host}/ws?clientId=${clientId}`
}

// ── The Hook ──
export function useComfyUI({ comfyUrl = 'localhost:8188' } = {}) {
    const [status, setStatus] = useState(STATUS.IDLE)
    const [isConnected, setIsConnected] = useState(false)
    const [progress, setProgress] = useState(null)
    const [previewUrl, setPreviewUrl] = useState(null)
    const [logs, setLogs] = useState([])
    const [error, setError] = useState(null)

    const clientIdRef = useRef(uuidv4())
    const wsRef = useRef(null)
    const outputConfigRef = useRef(null)
    const promptIdRef = useRef(null) // Track which prompt we're waiting for

    const clientId = clientIdRef.current

    // ── Derived state (convenience) ──
    const isGenerating = status === STATUS.GENERATING
    const isUploading = status === STATUS.UPLOADING
    const isBusy = status !== STATUS.IDLE && status !== STATUS.COMPLETE && status !== STATUS.ERROR

    // ── Logging ──
    const addLog = useCallback((msg) => {
        setLogs(prev => [...prev.slice(-12), { time: Date.now(), message: msg }])
    }, [])

    const clearLogs = useCallback(() => setLogs([]), [])

    // ── WebSocket Connection ──
    useEffect(() => {
        let reconnectTimer = null
        let ws = null

        function connect() {
            const url = resolveWsUrl(comfyUrl, clientId)
            ws = new WebSocket(url)
            wsRef.current = ws

            ws.onopen = () => {
                setIsConnected(true)
                addLog('● Connected to ComfyUI')
            }

            ws.onclose = (e) => {
                setIsConnected(false)
                // Auto-reconnect after 3 seconds (unless we intentionally closed)
                if (e.code !== 1000) {
                    reconnectTimer = setTimeout(connect, 3000)
                }
            }

            ws.onerror = () => {
                setIsConnected(false)
            }

            ws.onmessage = (event) => {
                try {
                    const msg = JSON.parse(event.data)
                    handleWsMessage(msg)
                } catch (e) { /* binary or non-JSON, ignore */ }
            }
        }

        function handleWsMessage(msg) {
            switch (msg.type) {
                case 'status': {
                    // ComfyUI sends queue status — could be used for queue position display
                    break
                }

                case 'executing': {
                    if (msg.data.node) {
                        addLog(`⏳ Node ${msg.data.node}`)
                    }
                    // msg.data.node === null means execution finished for this prompt
                    // But we wait for 'executed' to get the output, not this.
                    break
                }

                case 'progress': {
                    setProgress({ value: msg.data.value, max: msg.data.max })
                    break
                }

                case 'executed': {
                    const outputConfig = outputConfigRef.current
                    if (!outputConfig) break

                    // Only process if this is the node we're watching
                    if (msg.data.node === outputConfig.nodeId) {
                        const outputData = msg.data.output?.[outputConfig.field]
                        const item = outputData?.[outputConfig.index ?? 0]

                        if (item) {
                            const { filename, subfolder, type } = item
                            const url = resolveApiUrl(
                                comfyUrl,
                                `/view?filename=${encodeURIComponent(filename)}&subfolder=${encodeURIComponent(subfolder || '')}&type=${encodeURIComponent(type || 'output')}`
                            )
                            // Key: Set URL BEFORE clearing generating state = no flicker
                            setPreviewUrl(url)
                            setProgress(null)
                            setStatus(STATUS.COMPLETE)
                            addLog('✅ Generation complete!')
                        }
                    }
                    break
                }

                case 'execution_error': {
                    const errMsg = msg.data.exception_message || 'Unknown ComfyUI error'
                    const nodeId = msg.data.node_id || '?'
                    const nodeType = msg.data.node_type || ''
                    setError(errMsg)
                    setStatus(STATUS.ERROR)
                    setProgress(null)
                    addLog(`✗ Error in node ${nodeId} (${nodeType}): ${errMsg}`)
                    break
                }

                case 'execution_interrupted': {
                    setStatus(STATUS.IDLE)
                    setProgress(null)
                    addLog('⚠ Generation interrupted')
                    break
                }
            }
        }

        connect()

        return () => {
            clearTimeout(reconnectTimer)
            if (ws) {
                ws.onclose = null // Prevent reconnect on intentional close
                ws.close(1000)
            }
        }
    }, [comfyUrl, clientId, addLog])

    // ── File Upload ──
    const uploadFile = useCallback(async (file) => {
        const formData = new FormData()
        formData.append('image', file)
        formData.append('type', 'input')
        formData.append('overwrite', 'true')

        try {
            const res = await fetch(resolveApiUrl(comfyUrl, '/upload/image'), {
                method: 'POST',
                body: formData
            })
            if (!res.ok) {
                const errText = await res.text().catch(() => '')
                throw new Error(`Upload failed (${res.status}): ${errText}`)
            }
            const data = await res.json()
            addLog(`✓ Uploaded ${data.name}`)
            return data.name
        } catch (e) {
            addLog(`✗ Upload: ${e.message}`)
            throw e // Re-throw so the caller can handle
        }
    }, [comfyUrl, addLog])

    // ── Generate: Full lifecycle (upload files → build workflow → queue) ──
    // This is the main entry point for generation.
    const generate = useCallback(async ({ files, manifest, workflowData, params, buildWorkflowFn }) => {
        // Guard: don't start if already busy
        if (isBusy) return null

        setError(null)
        setProgress(null)
        clearLogs()

        // ── Phase 1: Upload ──
        setStatus(STATUS.UPLOADING)
        const uploadedFiles = {}

        try {
            for (const [inputType, inputConfig] of Object.entries(manifest.inputs || {})) {
                const file = files[inputType]
                if (!file) {
                    if (inputConfig.required) {
                        throw new Error(`Missing required input: ${inputConfig.label}`)
                    }
                    continue
                }
                uploadedFiles[inputType] = await uploadFile(file)
            }
        } catch (e) {
            setStatus(STATUS.ERROR)
            setError(e.message)
            return null
        }

        // ── Phase 2: Build & Queue ──
        setStatus(STATUS.QUEUING)

        // Store output config so WS handler knows what node to watch
        outputConfigRef.current = manifest.output

        const workflow = buildWorkflowFn({
            workflowData,
            manifest,
            files: uploadedFiles,
            params
        })

        try {
            const res = await fetch(resolveApiUrl(comfyUrl, '/prompt'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ client_id: clientId, prompt: workflow })
            })

            if (!res.ok) {
                const errData = await res.json().catch(() => ({}))
                throw new Error(errData.error?.message || `HTTP ${res.status}`)
            }

            const data = await res.json()
            promptIdRef.current = data.prompt_id
            addLog(`⚡ Queued: ${data.prompt_id?.slice(0, 8)}...`)

            // ── Phase 3: Generating (waiting for WS events) ──
            setStatus(STATUS.GENERATING)
            return data.prompt_id
        } catch (e) {
            setStatus(STATUS.ERROR)
            setError(e.message)
            addLog(`✗ Queue: ${e.message}`)
            return null
        }
    }, [comfyUrl, clientId, isBusy, uploadFile, addLog, clearLogs])

    // ── Interrupt ──
    const interrupt = useCallback(async () => {
        try {
            await fetch(resolveApiUrl(comfyUrl, '/interrupt'), { method: 'POST' })
            addLog('⚠ Interrupt requested')
        } catch (e) {
            addLog(`✗ Interrupt failed: ${e.message}`)
        }
    }, [comfyUrl, addLog])

    // ── Reset ──
    const reset = useCallback(() => {
        setStatus(STATUS.IDLE)
        setError(null)
        setProgress(null)
    }, [])

    // ── Public API ──
    return {
        // State
        status,
        isConnected,
        isGenerating,
        isUploading,
        isBusy,
        progress,
        previewUrl,
        logs,
        error,
        clientId,

        // Actions
        generate,
        interrupt,
        reset,
        uploadFile,
        addLog,

        // Helpers
        getApiUrl: (path) => resolveApiUrl(comfyUrl, path),
    }
}
