/**
 * usePresets — Save/load/export/import parameter presets.
 *
 * Storage: localStorage, namespaced per workflow ID.
 * Key format: `fk_presets_{workflowId}`
 *
 * Design decisions:
 *  - Presets are workflow-scoped (switching workflow shows different presets)
 *  - localStorage is synchronous = no loading states needed
 *  - Export/import uses plain JSON (not compressed) for human readability
 *  - Thumbnails are stored as data URLs (max 100KB, auto-resized)
 *  - Max 50 presets per workflow to avoid localStorage limits (~5MB total)
 */

import { useState, useCallback, useEffect } from 'react'

const STORAGE_PREFIX = 'fk_presets_'
const MAX_PRESETS = 50
const MAX_THUMBNAIL_SIZE = 100 * 1024 // 100KB

// ── Storage helpers ──
function getStorageKey(workflowId) {
    return `${STORAGE_PREFIX}${workflowId}`
}

function readPresets(workflowId) {
    try {
        const raw = localStorage.getItem(getStorageKey(workflowId))
        return raw ? JSON.parse(raw) : []
    } catch (e) {
        console.error('Failed to read presets:', e)
        return []
    }
}

function writePresets(workflowId, presets) {
    try {
        localStorage.setItem(getStorageKey(workflowId), JSON.stringify(presets))
    } catch (e) {
        if (e.name === 'QuotaExceededError') {
            console.error('localStorage is full. Consider clearing old presets.')
        }
        throw e
    }
}

// ── Generate a short unique ID ──
function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7)
}

// ── Resize image to thumbnail (returns data URL) ──
async function createThumbnail(imageUrl) {
    return new Promise((resolve) => {
        if (!imageUrl) { resolve(null); return }

        const img = new Image()
        img.crossOrigin = 'anonymous'
        img.onload = () => {
            const canvas = document.createElement('canvas')
            const size = 200 // thumbnail size
            canvas.width = size
            canvas.height = size

            const ctx = canvas.getContext('2d')
            // Center-crop to square
            const srcSize = Math.min(img.width, img.height)
            const sx = (img.width - srcSize) / 2
            const sy = (img.height - srcSize) / 2
            ctx.drawImage(img, sx, sy, srcSize, srcSize, 0, 0, size, size)

            const dataUrl = canvas.toDataURL('image/jpeg', 0.6)
            // Check size limit
            if (dataUrl.length > MAX_THUMBNAIL_SIZE) {
                resolve(canvas.toDataURL('image/jpeg', 0.3))
            } else {
                resolve(dataUrl)
            }
        }
        img.onerror = () => resolve(null)
        img.src = imageUrl
    })
}

// ── The Hook ──
export function usePresets(workflowId) {
    const [presets, setPresets] = useState([])

    // Load presets when workflow changes
    useEffect(() => {
        if (workflowId) {
            setPresets(readPresets(workflowId))
        }
    }, [workflowId])

    // Sync internal state back to storage
    const persist = useCallback((updated) => {
        setPresets(updated)
        writePresets(workflowId, updated)
    }, [workflowId])

    // ── Save current params as a new preset ──
    const savePreset = useCallback(async (name, params, thumbnailUrl = null) => {
        const thumbnail = await createThumbnail(thumbnailUrl)

        const preset = {
            id: uid(),
            name: name.trim() || `Preset ${presets.length + 1}`,
            workflowId,
            params: { ...params },
            thumbnail,
            createdAt: Date.now(),
        }

        const updated = [preset, ...presets].slice(0, MAX_PRESETS)
        persist(updated)
        return preset
    }, [workflowId, presets, persist])

    // ── Load a preset's params ──
    const loadPreset = useCallback((presetId) => {
        const preset = presets.find(p => p.id === presetId)
        if (!preset) return null
        return { ...preset.params }
    }, [presets])

    // ── Delete a preset ──
    const deletePreset = useCallback((presetId) => {
        const updated = presets.filter(p => p.id !== presetId)
        persist(updated)
    }, [presets, persist])

    // ── Rename a preset ──
    const renamePreset = useCallback((presetId, newName) => {
        const updated = presets.map(p =>
            p.id === presetId ? { ...p, name: newName.trim() } : p
        )
        persist(updated)
    }, [presets, persist])

    // ── Export a single preset to JSON string ──
    const exportPreset = useCallback((presetId) => {
        const preset = presets.find(p => p.id === presetId)
        if (!preset) return null

        const exportData = {
            _type: 'feddakalkun-preset',
            _version: 1,
            name: preset.name,
            workflowId: preset.workflowId,
            params: preset.params,
            createdAt: preset.createdAt,
            // Exclude thumbnail from export (too large)
        }
        return JSON.stringify(exportData, null, 2)
    }, [presets])

    // ── Export ALL presets for a workflow ──
    const exportAll = useCallback(() => {
        const exportData = {
            _type: 'feddakalkun-preset-pack',
            _version: 1,
            workflowId,
            presets: presets.map(p => ({
                name: p.name,
                params: p.params,
                createdAt: p.createdAt,
            })),
        }
        return JSON.stringify(exportData, null, 2)
    }, [workflowId, presets])

    // ── Import a preset from JSON string ──
    const importPreset = useCallback((jsonString) => {
        try {
            const data = JSON.parse(jsonString)

            // Handle single preset
            if (data._type === 'feddakalkun-preset') {
                if (data.workflowId && data.workflowId !== workflowId) {
                    return { success: false, error: `Preset is for workflow "${data.workflowId}", not "${workflowId}"` }
                }
                const preset = {
                    id: uid(),
                    name: data.name || 'Imported Preset',
                    workflowId,
                    params: data.params || {},
                    thumbnail: null,
                    createdAt: data.createdAt || Date.now(),
                }
                const updated = [preset, ...presets].slice(0, MAX_PRESETS)
                persist(updated)
                return { success: true, imported: 1 }
            }

            // Handle preset pack
            if (data._type === 'feddakalkun-preset-pack') {
                const newPresets = (data.presets || []).map(p => ({
                    id: uid(),
                    name: p.name || 'Imported',
                    workflowId,
                    params: p.params || {},
                    thumbnail: null,
                    createdAt: p.createdAt || Date.now(),
                }))
                const updated = [...newPresets, ...presets].slice(0, MAX_PRESETS)
                persist(updated)
                return { success: true, imported: newPresets.length }
            }

            return { success: false, error: 'Unknown preset format' }
        } catch (e) {
            return { success: false, error: `Invalid JSON: ${e.message}` }
        }
    }, [workflowId, presets, persist])

    return {
        presets,
        savePreset,
        loadPreset,
        deletePreset,
        renamePreset,
        exportPreset,
        exportAll,
        importPreset,
    }
}
