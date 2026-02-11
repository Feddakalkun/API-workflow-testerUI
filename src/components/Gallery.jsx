/**
 * Gallery — Generation history grid with actions.
 *
 * Shows thumbnails of past generations in a responsive grid.
 * Supports: click to preview, re-generate, save as preset, delete, download.
 *
 * Thumbnail strategy:
 *  - Video outputs: show a poster frame via the outputUrl with &frame=1
 *  - Image outputs: show the image directly
 *  - Failed: show error icon
 *
 * Collapse behavior: starts collapsed to save space, expand on click.
 */

import { useState } from 'react'
import { Trash2, RotateCcw, Bookmark, Download, ChevronDown, ChevronUp, Clock, AlertCircle } from 'lucide-react'
import { cn } from '../lib/utils'

function formatTime(timestamp) {
    const d = new Date(timestamp)
    const now = Date.now()
    const diff = now - timestamp

    if (diff < 60000) return 'Just now'
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`
    return d.toLocaleDateString()
}

function formatParams(params) {
    // Show a compact summary of key params
    const keys = ['steps', 'cfg', 'denoise', 'width', 'height', 'resolution_width']
    const parts = []
    for (const key of keys) {
        if (params[key] !== undefined) {
            parts.push(`${key}: ${params[key]}`)
        }
    }
    return parts.join(' · ') || 'Default settings'
}

function HistoryItem({ item, onSelect, onRegenerate, onSavePreset, onDelete }) {
    const [showActions, setShowActions] = useState(false)
    const isFailed = item.status === 'failed'

    return (
        <div
            className={cn(
                'group relative rounded-xl overflow-hidden border transition-all cursor-pointer',
                'hover:border-zinc-600 hover:scale-[1.02]',
                isFailed ? 'border-red-900/40 bg-red-950/20' : 'border-zinc-800 bg-zinc-900/60'
            )}
            onClick={() => !isFailed && onSelect(item)}
            onMouseEnter={() => setShowActions(true)}
            onMouseLeave={() => setShowActions(false)}
        >
            {/* Thumbnail */}
            <div className="aspect-square relative bg-zinc-900 flex items-center justify-center overflow-hidden">
                {isFailed ? (
                    <div className="flex flex-col items-center gap-1.5 text-red-500/60">
                        <AlertCircle className="w-6 h-6" />
                        <span className="text-[9px]">Failed</span>
                    </div>
                ) : item.outputUrl ? (
                    item.outputType === 'video' ? (
                        <video
                            src={item.outputUrl}
                            className="w-full h-full object-cover"
                            muted
                            preload="metadata"
                            onMouseEnter={(e) => e.target.play?.()}
                            onMouseLeave={(e) => { e.target.pause?.(); e.target.currentTime = 0 }}
                        />
                    ) : (
                        <img src={item.outputUrl} className="w-full h-full object-cover" alt="" />
                    )
                ) : (
                    <div className="text-zinc-700 text-xs">No preview</div>
                )}

                {/* Hover overlay with actions */}
                {showActions && (
                    <div className="absolute inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center gap-2 transition-opacity">
                        <button
                            onClick={(e) => { e.stopPropagation(); onRegenerate(item) }}
                            className="p-2 rounded-lg bg-white/10 hover:bg-white/20 transition-colors"
                            title="Re-generate with these settings"
                        >
                            <RotateCcw className="w-3.5 h-3.5 text-white" />
                        </button>
                        <button
                            onClick={(e) => { e.stopPropagation(); onSavePreset(item) }}
                            className="p-2 rounded-lg bg-white/10 hover:bg-white/20 transition-colors"
                            title="Save as preset"
                        >
                            <Bookmark className="w-3.5 h-3.5 text-white" />
                        </button>
                        {item.outputUrl && (
                            <a
                                href={item.outputUrl}
                                download
                                onClick={(e) => e.stopPropagation()}
                                className="p-2 rounded-lg bg-white/10 hover:bg-white/20 transition-colors"
                                title="Download"
                            >
                                <Download className="w-3.5 h-3.5 text-white" />
                            </a>
                        )}
                        <button
                            onClick={(e) => { e.stopPropagation(); onDelete(item.id) }}
                            className="p-2 rounded-lg bg-red-500/20 hover:bg-red-500/40 transition-colors"
                            title="Delete"
                        >
                            <Trash2 className="w-3.5 h-3.5 text-red-400" />
                        </button>
                    </div>
                )}
            </div>

            {/* Info bar */}
            <div className="px-2.5 py-2 border-t border-zinc-800/60">
                <div className="flex items-center justify-between">
                    <span className="text-[9px] text-zinc-600 flex items-center gap-1">
                        <Clock className="w-2.5 h-2.5" />
                        {formatTime(item.timestamp)}
                    </span>
                    {isFailed && (
                        <span className="text-[9px] text-red-500 truncate max-w-[80px]">{item.error}</span>
                    )}
                </div>
                <p className="text-[9px] text-zinc-600 mt-0.5 truncate">{formatParams(item.params)}</p>
            </div>
        </div>
    )
}

export function Gallery({ history, onSelect, onRegenerate, onSavePreset, onDelete, onClear }) {
    const [expanded, setExpanded] = useState(false)

    if (history.length === 0) return null

    const visibleItems = expanded ? history : history.slice(0, 4)

    return (
        <div className="bg-zinc-900/30 rounded-2xl border border-zinc-800 overflow-hidden">
            {/* Header */}
            <div
                onClick={() => setExpanded(!expanded)}
                className="w-full px-4 py-2.5 flex items-center justify-between hover:bg-white/[0.02] transition-colors cursor-pointer select-none"
            >
                <div className="flex items-center gap-2">
                    <h3 className="text-[11px] font-bold text-zinc-500 uppercase tracking-widest">
                        History
                    </h3>
                    <span className="text-[10px] text-zinc-700 bg-zinc-800 px-1.5 py-0.5 rounded">
                        {history.length}
                    </span>
                </div>
                <div className="flex items-center gap-2">
                    {history.length > 0 && (
                        <button
                            onClick={(e) => { e.stopPropagation(); onClear() }}
                            className="text-[9px] text-zinc-700 hover:text-red-400 transition-colors"
                        >
                            Clear
                        </button>
                    )}
                    {expanded ? (
                        <ChevronUp className="w-3.5 h-3.5 text-zinc-600" />
                    ) : (
                        <ChevronDown className="w-3.5 h-3.5 text-zinc-600" />
                    )}
                </div>
            </div>

            {/* Grid */}
            <div className={cn(
                'grid grid-cols-4 gap-2 px-3 pb-3 transition-all',
                !expanded && history.length > 4 && 'mask-gradient'
            )}>
                {visibleItems.map(item => (
                    <HistoryItem
                        key={item.id}
                        item={item}
                        onSelect={onSelect}
                        onRegenerate={onRegenerate}
                        onSavePreset={onSavePreset}
                        onDelete={onDelete}
                    />
                ))}
            </div>

            {!expanded && history.length > 4 && (
                <button
                    onClick={() => setExpanded(true)}
                    className="w-full py-1.5 text-[10px] text-zinc-600 hover:text-zinc-400 transition-colors border-t border-zinc-800/40"
                >
                    Show {history.length - 4} more
                </button>
            )}
        </div>
    )
}
