/**
 * useURLState — Sync workflow parameters with the URL query string.
 *
 * Enables:
 *  - Share a URL → recipient gets the same settings
 *  - Bookmark a specific configuration
 *  - Copy link for forums / tutorials / sales pages
 *
 * How it works:
 *  - On mount: reads URL params and merges with defaults
 *  - On param change: updates URL via history.replaceState (no page reload)
 *  - On workflow switch: clears stale params, sets new defaults
 *
 * URL format:
 *  ?workflow=wan-lipsync&resolution_width=512&seed=42&steps=20
 *
 * Design decisions:
 *  - Uses replaceState (not pushState) to avoid polluting browser history
 *  - Only writes non-default values to keep URLs short
 *  - Coerces types based on manifest param definitions
 *  - Workflow ID is stored in ?workflow= so the URL is self-contained
 */

import { useState, useCallback, useEffect, useRef } from 'react'

// ── Read params from current URL ──
function readURLParams() {
    const params = new URLSearchParams(window.location.search)
    return Object.fromEntries(params.entries())
}

// ── Write params to URL without reload ──
function writeURLParams(params) {
    const url = new URL(window.location.href)
    // Clear existing params
    for (const key of [...url.searchParams.keys()]) {
        url.searchParams.delete(key)
    }
    // Set new params (skip empty/undefined values)
    for (const [key, value] of Object.entries(params)) {
        if (value !== undefined && value !== null && value !== '') {
            url.searchParams.set(key, String(value))
        }
    }
    window.history.replaceState({}, '', url.toString())
}

// ── Coerce a string value from URL to the correct type ──
function coerceValue(urlValue, paramDef) {
    if (urlValue === undefined || urlValue === null) return undefined

    switch (paramDef.type) {
        case 'int':
        case 'seed': {
            const n = parseInt(urlValue, 10)
            return isNaN(n) ? undefined : n
        }
        case 'float': {
            const n = parseFloat(urlValue)
            return isNaN(n) ? undefined : n
        }
        case 'select': {
            // Only accept if it's a valid option
            if (paramDef.options?.includes(urlValue)) return urlValue
            return undefined
        }
        case 'text':
        case 'string':
        case 'multiline':
        default:
            return urlValue
    }
}

// ── The Hook ──
export function useURLState({ manifest, defaults }) {
    const [params, setParamsState] = useState(() => {
        if (!manifest) return defaults || {}

        // Merge: defaults ← URL overrides
        const urlParams = readURLParams()
        const merged = { ...defaults }

        for (const paramDef of manifest.parameters) {
            const urlValue = urlParams[paramDef.id]
            if (urlValue !== undefined) {
                const coerced = coerceValue(urlValue, paramDef)
                if (coerced !== undefined) {
                    merged[paramDef.id] = coerced
                }
            }
        }

        return merged
    })

    const manifestRef = useRef(manifest)
    manifestRef.current = manifest

    // ── Backfill defaults when manifest/defaults change ──
    // This handles two cases:
    //  1. Initial async load (activeWorkflow arrives after first render)
    //  2. Workflow switch (new manifest with different params)
    const defaultsRef = useRef(null)
    useEffect(() => {
        if (!manifest || !defaults || Object.keys(defaults).length === 0) return
        // Avoid re-running if defaults haven't actually changed
        if (defaultsRef.current === defaults) return
        defaultsRef.current = defaults

        const urlParams = readURLParams()
        setParamsState(prev => {
            const merged = { ...defaults }
            // Overlay URL params (coerced to correct types)
            for (const paramDef of manifest.parameters) {
                const urlValue = urlParams[paramDef.id]
                if (urlValue !== undefined) {
                    const coerced = coerceValue(urlValue, paramDef)
                    if (coerced !== undefined) {
                        merged[paramDef.id] = coerced
                    }
                }
            }
            return merged
        })
    }, [manifest, defaults])

    // Write to URL whenever params change (debounced to avoid thrashing)
    useEffect(() => {
        if (!manifestRef.current) return

        const urlData = {}

        // Always include workflow ID
        if (manifestRef.current.id) {
            urlData.workflow = manifestRef.current.id
        }

        // Only include params that differ from defaults
        for (const paramDef of manifestRef.current.parameters) {
            const currentValue = params[paramDef.id]
            const defaultValue = paramDef.default

            // Skip seed (too long, changes every time)
            if (paramDef.type === 'seed') continue

            if (currentValue !== undefined && String(currentValue) !== String(defaultValue)) {
                urlData[paramDef.id] = currentValue
            }
        }

        writeURLParams(urlData)
    }, [params])

    // Update params with merge (preserves unrelated values)
    const setParams = useCallback((newParamsOrFn) => {
        setParamsState(prev => {
            const next = typeof newParamsOrFn === 'function'
                ? newParamsOrFn(prev)
                : { ...prev, ...newParamsOrFn }
            return next
        })
    }, [])

    // Reset to defaults and clear URL
    const resetToDefaults = useCallback(() => {
        setParamsState(defaults || {})
    }, [defaults])

    // Generate a shareable URL string (includes ALL params, not just changed ones)
    const getShareURL = useCallback(() => {
        if (!manifestRef.current) return window.location.href

        const url = new URL(window.location.origin + window.location.pathname)
        url.searchParams.set('workflow', manifestRef.current.id)

        for (const paramDef of manifestRef.current.parameters) {
            const value = params[paramDef.id]
            if (value !== undefined && value !== null) {
                url.searchParams.set(paramDef.id, String(value))
            }
        }

        return url.toString()
    }, [params])

    // Copy share URL to clipboard
    const copyShareURL = useCallback(async () => {
        const url = getShareURL()
        try {
            await navigator.clipboard.writeText(url)
            return true
        } catch (e) {
            // Fallback for older browsers
            const textarea = document.createElement('textarea')
            textarea.value = url
            document.body.appendChild(textarea)
            textarea.select()
            document.execCommand('copy')
            document.body.removeChild(textarea)
            return true
        }
    }, [getShareURL])

    // Get workflow ID from URL (for initial workflow selection)
    const getWorkflowIdFromURL = useCallback(() => {
        return readURLParams().workflow || null
    }, [])

    return {
        params,
        setParams,
        resetToDefaults,
        getShareURL,
        copyShareURL,
        getWorkflowIdFromURL,
    }
}
