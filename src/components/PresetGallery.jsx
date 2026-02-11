import { useState, useEffect } from 'react'
import { Sparkles, Zap, Clapperboard, Film, Music, Check, X } from 'lucide-react'
import { cn } from '../lib/utils'

export function PresetGallery({ workflowId, onSelectPreset }) {
    const [presets, setPresets] = useState([])
    const [filter, setFilter] = useState('all')
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState(null)

    useEffect(() => {
        if (!workflowId) return

        setLoading(true)
        setError(null)
        setPresets([])

        // Determine which preset file to load based on workflow
        let jsonFile = null
        if (workflowId === 'wan-lipsync') jsonFile = '/presets/viral/wan-presets.json'
        if (workflowId === 'ltx-lipsync') jsonFile = '/presets/viral/ltx-presets.json'

        if (!jsonFile) {
            setLoading(false)
            return
        }

        fetch(jsonFile)
            .then(res => {
                if (!res.ok) throw new Error(`Failed to load presets for ${workflowId}`)
                return res.json()
            })
            .then(data => {
                setPresets(data)
                setLoading(false)
            })
            .catch(err => {
                console.warn('Preset load error:', err)
                setError(err.message)
                setLoading(false)
            })
    }, [workflowId])

    if (loading) return <div className="text-zinc-500 text-xs p-4 text-center">Loading viral presets...</div>
    if (error || presets.length === 0) return null

    const filteredPresets = filter === 'all'
        ? presets
        : presets.filter(p => p.tags.includes(filter))

    const filters = [
        { id: 'all', label: 'All', icon: Sparkles },
        { id: 'viral', label: 'Viral', icon: Zap },
        { id: 'tiktok', label: 'TikTok', icon: Music },
        { id: 'cinematic', label: 'Cinematic', icon: Film },
    ]

    return (
        <div className="mb-6 space-y-3">
            <div className="flex items-center justify-between px-1">
                <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-widest flex items-center gap-2">
                    <Sparkles className="w-3 h-3 text-yellow-500" />
                    Viral Presets
                </h3>

                <div className="flex gap-1">
                    {filters.map(f => (
                        <button
                            key={f.id}
                            onClick={() => setFilter(f.id)}
                            className={cn(
                                "text-[10px] px-2 py-1 rounded-full transition-colors flex items-center gap-1",
                                filter === f.id
                                    ? "bg-zinc-800 text-white font-medium"
                                    : "text-zinc-500 hover:text-zinc-300 hover:bg-zinc-900"
                            )}
                        >
                            {filter === f.id && <f.icon className="w-2.5 h-2.5" />}
                            {f.label}
                        </button>
                    ))}
                </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
                {filteredPresets.map(preset => (
                    <button
                        key={preset.id}
                        onClick={() => onSelectPreset(preset)}
                        className="group relative flex flex-col items-start text-left bg-zinc-900/40 border border-zinc-800/60 hover:border-zinc-700 hover:bg-zinc-900/80 rounded-xl p-3 transition-all active:scale-[0.98]"
                    >
                        <div className="flex items-start justify-between w-full mb-2">
                            <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-zinc-800 text-zinc-400 group-hover:text-white group-hover:bg-zinc-700 transition-colors">
                                {preset.tags.includes('cinematic') ? <Film className="w-4 h-4" /> :
                                    preset.tags.includes('quick') ? <Zap className="w-4 h-4" /> :
                                        <Sparkles className="w-4 h-4" />}
                            </div>
                            <span className="text-[9px] font-medium text-zinc-500 border border-zinc-800 rounded px-1.5 py-0.5">
                                {preset.params.steps || '?'} steps
                            </span>
                        </div>

                        <h4 className="text-xs font-semibold text-zinc-200 group-hover:text-white mb-0.5">
                            {preset.name}
                        </h4>
                        <p className="text-[10px] text-zinc-500 line-clamp-2 leading-tight">
                            {preset.description}
                        </p>
                    </button>
                ))}
            </div>
        </div>
    )
}
