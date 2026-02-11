/**
 * useKeyboardShortcuts — Global keyboard shortcut manager.
 *
 * Design decisions:
 *  - Ignores shortcuts when user is typing in input/textarea/select
 *  - Supports modifier keys (Ctrl/Cmd + key)
 *  - Actions map is stable (uses ref to avoid re-registering)
 *  - Returns the shortcut definitions for display in ShortcutsPanel
 *
 * Anti-conflicts:
 *  - Space: only intercepts if not in an input (native scroll preserved)
 *  - Ctrl+K: prevents browser's address bar shortcut
 *  - Single letters (g, r, s): only fire outside inputs
 */

import { useEffect, useRef, useCallback } from 'react'

// ── Shortcut definitions ──
// Each shortcut has: key, modifiers, label, description, category
export const SHORTCUT_DEFINITIONS = [
    // Generation
    { key: 'g', label: 'G', description: 'Generate', category: 'Generation' },
    { key: 'r', label: 'R', description: 'Randomize seed', category: 'Generation' },
    { key: 'Escape', label: 'Esc', description: 'Interrupt generation', category: 'Generation' },

    // Presets & Sharing
    { key: 's', label: 'S', description: 'Save as preset', category: 'Presets' },
    { key: 'k', ctrl: true, label: 'Ctrl+K', description: 'Copy share link', category: 'Presets' },
    { key: 'd', ctrl: true, label: 'Ctrl+D', description: 'Reset to defaults', category: 'Presets' },

    // Navigation
    { key: 'ArrowLeft', label: '←', description: 'Previous history item', category: 'Navigation' },
    { key: 'ArrowRight', label: '→', description: 'Next history item', category: 'Navigation' },
    { key: '1', label: '1-9', description: 'Switch workflow (by position)', category: 'Navigation' },

    // Playback
    { key: ' ', label: 'Space', description: 'Play / Pause preview', category: 'Playback' },

    // UI
    { key: '?', label: '?', description: 'Show keyboard shortcuts', category: 'UI' },
    { key: 'h', label: 'H', description: 'Show / hide help', category: 'UI' },
]

// ── Check if user is typing in a form field ──
function isTyping(e) {
    const tag = e.target.tagName
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true
    if (e.target.isContentEditable) return true
    return false
}

// ── The Hook ──
export function useKeyboardShortcuts(actions) {
    // Use ref so the event handler always sees latest actions without re-registering
    const actionsRef = useRef(actions)
    actionsRef.current = actions

    useEffect(() => {
        const handler = (e) => {
            const a = actionsRef.current
            if (!a) return

            const ctrl = e.ctrlKey || e.metaKey
            const typing = isTyping(e)

            // ── Ctrl combos (work even when typing) ──
            if (ctrl) {
                switch (e.key.toLowerCase()) {
                    case 'k':
                        e.preventDefault()
                        a.copyShareLink?.()
                        return
                    case 'd':
                        e.preventDefault()
                        a.resetDefaults?.()
                        return
                }
            }

            // ── Don't intercept when user is typing in a form field ──
            if (typing) return

            switch (e.key) {
                case 'g':
                    a.generate?.()
                    break
                case 'r':
                    a.randomizeSeed?.()
                    break
                case 's':
                    e.preventDefault()
                    a.savePreset?.()
                    break
                case ' ':
                    e.preventDefault()
                    a.togglePreview?.()
                    break
                case 'Escape':
                    a.interrupt?.()
                    break
                case '?':
                case 'h':
                    a.toggleHelp?.()
                    break
                case 'ArrowLeft':
                    a.previousHistory?.()
                    break
                case 'ArrowRight':
                    a.nextHistory?.()
                    break
                default:
                    // Number keys 1-9 for workflow switching
                    if (e.key >= '1' && e.key <= '9' && !ctrl) {
                        const index = parseInt(e.key) - 1
                        a.switchWorkflow?.(index)
                    }
                    break
            }
        }

        window.addEventListener('keydown', handler)
        return () => window.removeEventListener('keydown', handler)
    }, []) // Empty deps — handler uses ref

    return SHORTCUT_DEFINITIONS
}
