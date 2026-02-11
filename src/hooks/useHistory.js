/**
 * useHistory — Generation history with localStorage persistence.
 *
 * Stores completed (and failed) generations with their params,
 * output URLs, and metadata. FIFO eviction at MAX_ITEMS.
 *
 * Key format: `fk_history_{workflowId}`
 *
 * Design decisions:
 *  - Output URLs point to ComfyUI /view endpoint (only valid while ComfyUI has the file)
 *  - For permanent storage, we'd need to download + store in IndexedDB (future)
 *  - Failed generations are kept (useful for debugging which settings broke)
 *  - Thumbnails from video outputs use the first frame via canvas capture
 */

import { useState, useCallback, useEffect } from 'react'

const STORAGE_PREFIX = 'fk_history_'
const MAX_ITEMS = 50

function getStorageKey(workflowId) {
    return `${STORAGE_PREFIX}${workflowId}`
}

function readHistory(workflowId) {
    try {
        const raw = localStorage.getItem(getStorageKey(workflowId))
        return raw ? JSON.parse(raw) : []
    } catch (e) {
        console.error('Failed to read history:', e)
        return []
    }
}

function writeHistory(workflowId, items) {
    try {
        localStorage.setItem(getStorageKey(workflowId), JSON.stringify(items))
    } catch (e) {
        if (e.name === 'QuotaExceededError') {
            // Drop oldest half if storage is full
            const trimmed = items.slice(0, Math.floor(items.length / 2))
            localStorage.setItem(getStorageKey(workflowId), JSON.stringify(trimmed))
        }
    }
}

function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7)
}

export function useHistory(workflowId) {
    const [history, setHistory] = useState([])

    useEffect(() => {
        if (workflowId) {
            setHistory(readHistory(workflowId))
        }
    }, [workflowId])

    const persist = useCallback((updated) => {
        setHistory(updated)
        if (workflowId) writeHistory(workflowId, updated)
    }, [workflowId])

    // ── Add a completed/failed generation to history ──
    const addToHistory = useCallback((item) => {
        const entry = {
            id: uid(),
            workflowId,
            params: { ...item.params },
            outputUrl: item.outputUrl || null,
            outputType: item.outputType || 'video',
            status: item.status || 'complete',
            error: item.error || null,
            timestamp: Date.now(),
        }
        const updated = [entry, ...history].slice(0, MAX_ITEMS)
        persist(updated)
        return entry
    }, [workflowId, history, persist])

    // ── Delete a single item ──
    const deleteFromHistory = useCallback((id) => {
        persist(history.filter(h => h.id !== id))
    }, [history, persist])

    // ── Clear all history for this workflow ──
    const clearHistory = useCallback(() => {
        persist([])
    }, [persist])

    // ── Get params from a history item (for "re-generate") ──
    const getParams = useCallback((id) => {
        const item = history.find(h => h.id === id)
        return item ? { ...item.params } : null
    }, [history])

    return {
        history,
        addToHistory,
        deleteFromHistory,
        clearHistory,
        getParams,
    }
}
