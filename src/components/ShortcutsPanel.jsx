/**
 * ShortcutsPanel — Fullscreen help overlay showing keyboard shortcuts.
 *
 * Triggered by pressing ? or H, or clicking the help icon in the header.
 * Groups shortcuts by category with visual key badges.
 *
 * Design:
 *  - Centered modal over blurred backdrop
 *  - Each shortcut shows a styled "key cap" + description
 *  - Grouped by category (Generation, Presets, Navigation, Playback, UI)
 *  - Closes on Escape, click outside, or X button
 *  - Also shows link to re-run onboarding tutorial
 */

import { useEffect } from 'react'
import { X, HelpCircle, RotateCcw } from 'lucide-react'
import { SHORTCUT_DEFINITIONS } from '../hooks/useKeyboardShortcuts'

// ── Group shortcuts by category ──
function groupShortcuts() {
    const groups = {}
    for (const shortcut of SHORTCUT_DEFINITIONS) {
        if (!groups[shortcut.category]) groups[shortcut.category] = []
        groups[shortcut.category].push(shortcut)
    }
    return groups
}

// ── Key cap badge ──
function KeyBadge({ label }) {
    return (
        <span className="inline-flex items-center justify-center min-w-[28px] h-7 px-2 rounded-lg bg-zinc-800 border border-zinc-700 text-[11px] font-mono font-bold text-zinc-300 shadow-[0_2px_0_0_rgba(0,0,0,0.3)]">
            {label}
        </span>
    )
}

// ── Category group ──
function ShortcutGroup({ title, shortcuts }) {
    return (
        <div>
            <h3 className="text-[10px] font-bold text-zinc-600 uppercase tracking-widest mb-3">
                {title}
            </h3>
            <div className="space-y-2">
                {shortcuts.map((s, i) => (
                    <div key={i} className="flex items-center justify-between gap-4 py-1">
                        <span className="text-xs text-zinc-400">{s.description}</span>
                        <KeyBadge label={s.label} />
                    </div>
                ))}
            </div>
        </div>
    )
}

// ── Panel component ──
export function ShortcutsPanel({ onClose, onShowTutorial }) {
    const groups = groupShortcuts()

    // Close on Escape
    useEffect(() => {
        const handler = (e) => {
            if (e.key === 'Escape') onClose()
        }
        window.addEventListener('keydown', handler)
        return () => window.removeEventListener('keydown', handler)
    }, [onClose])

    return (
        <div className="fixed inset-0 z-[200] flex items-center justify-center">
            {/* Backdrop */}
            <div
                className="absolute inset-0 bg-black/70 backdrop-blur-sm"
                onClick={onClose}
            />

            {/* Panel */}
            <div className="relative w-full max-w-md mx-4 bg-zinc-900 border border-zinc-800 rounded-2xl shadow-2xl overflow-hidden">
                {/* Header */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-800">
                    <div className="flex items-center gap-2.5">
                        <HelpCircle className="w-4 h-4 text-zinc-500" />
                        <h2 className="text-sm font-bold text-white">Keyboard Shortcuts</h2>
                    </div>
                    <button
                        onClick={onClose}
                        className="p-1.5 rounded-lg text-zinc-600 hover:text-white hover:bg-white/5 transition-colors"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>

                {/* Shortcuts grid */}
                <div className="px-6 py-5 space-y-6 max-h-[60vh] overflow-y-auto">
                    {Object.entries(groups).map(([category, shortcuts]) => (
                        <ShortcutGroup key={category} title={category} shortcuts={shortcuts} />
                    ))}
                </div>

                {/* Footer with tutorial link */}
                <div className="px-6 py-3 border-t border-zinc-800/60 flex items-center justify-between">
                    {onShowTutorial && (
                        <button
                            onClick={() => { onShowTutorial(); onClose() }}
                            className="flex items-center gap-1.5 text-[10px] text-zinc-600 hover:text-zinc-300 transition-colors"
                        >
                            <RotateCcw className="w-3 h-3" />
                            Show tutorial again
                        </button>
                    )}
                    <span className="text-[9px] text-zinc-700 ml-auto">
                        Press <KeyBadge label="?" /> to toggle
                    </span>
                </div>
            </div>
        </div>
    )
}

// ── Header help icon (trigger button) ──
export function HelpButton({ onClick }) {
    return (
        <button
            onClick={onClick}
            className="p-2 rounded-lg text-zinc-600 hover:text-white hover:bg-white/5 transition-colors"
            title="Keyboard shortcuts (?)"
        >
            <HelpCircle className="w-4 h-4" />
        </button>
    )
}
