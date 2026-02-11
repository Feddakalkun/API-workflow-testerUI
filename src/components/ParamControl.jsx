/**
 * ParamControl — Registry-based parameter input router.
 *
 * Architecture: Each input type is a standalone component with the same contract:
 *   ({ param, value, onChange }) => JSX
 *
 * To add a new type:
 *   1. Create the component function
 *   2. Add it to CONTROL_TYPES
 *   3. Done — no other files need to change
 *
 * When a type exceeds ~40 lines (e.g. model picker, color chooser),
 * extract it to components/inputs/ModelPicker.jsx and import here.
 */

import {
    Minus, Plus, Info, ChevronsUpDown, Check,
    Camera, Sparkles, Clock, Trash2, Film, PlayCircle, Dice5
} from 'lucide-react'
import { cn } from '../lib/utils'

// ─── Individual Input Types ───────────────────────────────────────────

function IntInput({ param, value, onChange }) {
    return (
        <input
            type="number"
            value={value ?? ''}
            step={param.step || 1}
            min={param.min}
            max={param.max}
            onChange={(e) => onChange(e.target.value)}
            className="bg-black/40 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-zinc-200 focus:outline-none focus:border-zinc-600 font-mono text-right w-24"
        />
    )
}

function FloatInput({ param, value, onChange }) {
    return (
        <input
            type="number"
            value={value ?? ''}
            step={param.step || 0.1}
            min={param.min}
            max={param.max}
            onChange={(e) => onChange(e.target.value)}
            className="bg-black/40 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-zinc-200 focus:outline-none focus:border-zinc-600 font-mono text-right w-24"
        />
    )
}

function SeedInput({ param, value, onChange }) {
    const randomize = () => onChange(Math.floor(Math.random() * 1e13))
    return (
        <div className="flex items-center gap-2">
            <input
                type="number"
                value={value ?? ''}
                onChange={(e) => onChange(e.target.value)}
                className="bg-black/40 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-zinc-200 focus:outline-none focus:border-zinc-600 font-mono text-right w-40"
            />
            <button
                onClick={randomize}
                className="p-1.5 rounded-lg hover:bg-zinc-800 text-zinc-500 hover:text-white transition-colors"
                title="Randomize seed"
            >
                <Dice5 className="w-3.5 h-3.5" />
            </button>
        </div>
    )
}

function SelectInput({ param, value, onChange }) {
    return (
        <select
            value={value ?? param.default}
            onChange={(e) => onChange(e.target.value)}
            className="bg-black/40 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-zinc-200 focus:outline-none focus:border-zinc-600 font-mono min-w-[110px]"
        >
            {param.options?.map(opt => (
                <option key={opt} value={opt}>{opt}</option>
            ))}
        </select>
    )
}

function TextInput({ param, value, onChange }) {
    return (
        <input
            type="text"
            value={value ?? ''}
            onChange={(e) => onChange(e.target.value)}
            className="bg-black/40 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-zinc-200 focus:outline-none focus:border-zinc-600 font-mono w-40"
        />
    )
}

function TextareaInput({ param, value, onChange }) {
    return (
        <textarea
            rows={2}
            value={value ?? ''}
            onChange={(e) => onChange(e.target.value)}
            className="w-full bg-black/40 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-200 focus:outline-none focus:border-zinc-600 resize-none font-mono"
        />
    )
}

function LoraSelectInput({ param, value, onChange, allValues, onChangeAll }) {
    const handleChange = (newValue) => {
        onChange(newValue)

        const PROMPT_MAP = {
            'dolly-in': 'smooth dolly in camera movement, cinematic approach',
            'dolly-out': 'smooth dolly out camera movement, reveal shot',
            'jib-up': 'dramatic jib up crane shot, rising camera movement',
            'jib-down': 'dramatic jib down crane shot, lowering camera',
            'static': 'static camera shot, stable footage',
            'dolly-left': 'truck left camera movement',
            'dolly-right': 'truck right camera movement'
        }

        // BUG FIX #3: Sync Prompt
        if (onChangeAll && allValues && PROMPT_MAP[newValue]) {
            const current = allValues.prompt || ''
            const newPrompt = PROMPT_MAP[newValue]
            onChangeAll({
                ...allValues,
                [param.id]: newValue,
                prompt_template: 'custom',
                prompt: `${newPrompt}, ${current}`
            })
        }
    }

    return (
        <div className="flex items-center gap-2">
            <Camera className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
            <select
                value={value ?? param.default}
                onChange={(e) => handleChange(e.target.value)}
                className="bg-black/40 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-zinc-200 focus:outline-none focus:border-zinc-600 font-mono min-w-[160px] w-full"
            >
                {param.options?.map(opt => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
            </select>
        </div>
    )
}

function TimelineInput({ param, value, onChange }) {
    const segments = Array.isArray(value) ? value : (param.default || [])

    // Helper to update a segment
    const updateSegment = (index, field, val) => {
        const newSegments = [...segments]
        newSegments[index] = { ...newSegments[index], [field]: val }
        onChange(newSegments)
    }

    const addSegment = () => {
        const last = segments[segments.length - 1]
        const start = last ? (parseFloat(last.start) || 0) + (parseFloat(last.duration) || 5) : 0
        onChange([...segments, { start, duration: 5, lora: 'dolly-in', prompt: '' }])
    }

    const removeSegment = (index) => {
        const newSegments = segments.filter((_, i) => i !== index)
        onChange(newSegments)
    }

    const totalDuration = segments.reduce((acc, s) => acc + (parseFloat(s.duration) || 0), 0)

    return (
        <div className="space-y-3 p-3 bg-zinc-900/20 rounded-lg border border-zinc-800/50">
            {/* Timeline Visualizer */}
            <div className="h-8 w-full bg-zinc-900 rounded-md flex overflow-hidden border border-zinc-800 relative">
                {segments.map((seg, i) => (
                    <div
                        key={i}
                        style={{ width: `${(seg.duration / Math.max(totalDuration, 1)) * 100}%` }}
                        className={`h-full border-r border-black/50 text-[9px] flex items-center justify-center truncate px-1 cursor-help transition-all hover:brightness-110 ${i % 2 === 0 ? 'bg-indigo-600/30 text-indigo-200' : 'bg-purple-600/30 text-purple-200'
                            }`}
                        title={`${seg.lora} (${seg.duration}s)`}
                    >
                        <Film className="w-3 h-3 mr-1 opacity-50" />
                        {seg.lora}
                    </div>
                ))}
                {segments.length === 0 && <span className="text-[9px] text-zinc-600 w-full text-center self-center">No segments (Add one below)</span>}
            </div>

            <div className="flex justify-between items-end text-[10px] text-zinc-500 font-mono border-b border-zinc-800 pb-2">
                <span>0s</span>
                <span>Total: {totalDuration.toFixed(1)}s</span>
            </div>

            {/* Segment Editor */}
            <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1 custom-scrollbar">
                {segments.map((seg, i) => (
                    <div key={i} className="bg-zinc-900/40 border border-zinc-800 rounded p-2 flex flex-col gap-2 relative group hover:border-zinc-700 transition-colors">

                        {/* Header: Time + Delete */}
                        <div className="flex items-center justify-between">
                            <span className="text-[10px] font-bold text-zinc-400 bg-zinc-800 px-1.5 rounded flex items-center gap-2">
                                <Clock className="w-3 h-3 text-zinc-500" />
                                #{i + 1} • {seg.start}s - {(parseFloat(seg.start) + parseFloat(seg.duration)).toFixed(1)}s
                            </span>
                            <button onClick={() => removeSegment(i)} className="text-zinc-600 hover:text-red-400 transition-colors p-1 rounded hover:bg-zinc-800">
                                <Trash2 className="w-3 h-3" />
                            </button>
                        </div>

                        {/* Controls */}
                        <div className="grid grid-cols-2 gap-2">
                            {/* LoRA Select */}
                            <div>
                                <label className="text-[9px] text-zinc-500 block mb-0.5">Camera</label>
                                <select
                                    value={seg.lora}
                                    onChange={(e) => updateSegment(i, 'lora', e.target.value)}
                                    className="w-full bg-black/80 border border-zinc-800 rounded text-xs px-2 py-1.5 text-zinc-300 focus:border-zinc-600 focus:outline-none"
                                >
                                    <option value="none">None</option>
                                    <option value="dolly-in">Dolly In</option>
                                    <option value="jib-up">Jib Up</option>
                                    <option value="static">Static</option>
                                    <option value="dolly-out">Dolly Out</option>
                                    <option value="dolly-left">Dolly Left</option>
                                    <option value="dolly-right">Dolly Right</option>
                                    <option value="jib-down">Jib Down</option>
                                </select>
                            </div>
                            {/* Duration */}
                            <div>
                                <label className="text-[9px] text-zinc-500 block mb-0.5">Duration (s)</label>
                                <input
                                    type="number"
                                    value={seg.duration}
                                    onChange={(e) => updateSegment(i, 'duration', parseFloat(e.target.value))}
                                    className="w-full bg-black/80 border border-zinc-800 rounded text-xs px-2 py-1.5 text-zinc-300 focus:border-zinc-600 focus:outline-none"
                                />
                            </div>
                        </div>

                        {/* Prompt */}
                        <div>
                            <input
                                type="text"
                                placeholder="Segment prompt override..."
                                value={seg.prompt}
                                onChange={(e) => updateSegment(i, 'prompt', e.target.value)}
                                className="w-full bg-black/50 border border-zinc-800 rounded text-xs px-2 py-1.5 text-zinc-300 placeholder:text-zinc-700 focus:border-zinc-600 focus:outline-none"
                            />
                        </div>
                    </div>
                ))}

                <button
                    onClick={addSegment}
                    className="w-full py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-400 text-xs rounded border border-zinc-700 border-dashed flex items-center justify-center gap-2 hover:text-white transition-all active:scale-[0.99]"
                >
                    <Plus className="w-3.5 h-3.5" /> Add Video Segment
                </button>
            </div>
        </div>
    )
}

function PromptTemplateInput({ param, value, onChange, allValues, onChangeAll }) {
    const handleSelect = (e) => {
        const selected = e.target.value
        onChange(selected)

        // Auto-fill the prompt field when a template is selected
        if (selected !== 'custom' && onChangeAll) {
            const option = param.options?.find(o => o.value === selected)
            if (option?.prompt) {
                onChangeAll({ ...allValues, [param.id]: selected, prompt: option.prompt })
                return
            }
        }
    }

    return (
        <div className="flex items-center gap-2">
            <Sparkles className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
            <select
                value={value ?? param.default}
                onChange={handleSelect}
                className="bg-black/40 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-zinc-200 focus:outline-none focus:border-zinc-600 font-mono min-w-[160px]"
            >
                {param.options?.map(opt => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
            </select>
        </div>
    )
}

// ─── Type Registry ────────────────────────────────────────────────────

const CONTROL_TYPES = {
    int: IntInput,
    float: FloatInput,
    seed: SeedInput,
    select: SelectInput,
    text: TextInput,
    string: TextInput,
    multiline: TextareaInput,
    lora_select: LoraSelectInput,
    prompt_template: PromptTemplateInput,
    timeline: TimelineInput,
}

// ─── Router Component ─────────────────────────────────────────────────

export function ParamControl({ param, value, onChange, allValues, onChangeAll }) {
    const Component = CONTROL_TYPES[param.type]

    if (!Component) {
        console.warn(`Unknown param type: "${param.type}" for param "${param.id}"`)
        return (
            <span className="text-[10px] text-red-400">Unknown type: {param.type}</span>
        )
    }

    // Multiline gets full-width layout
    if (param.type === 'multiline' || param.multiline) {
        return (
            <div className="space-y-1.5 w-full">
                <label className="text-[11px] text-zinc-500 font-medium">{param.label || param.id}</label>
                <TextareaInput param={param} value={value} onChange={onChange} />
            </div>
        )
    }

    // All others get inline label + control layout
    return (
        <div className="flex items-center justify-between gap-4">
            <label className="text-[11px] text-zinc-500 font-medium whitespace-nowrap">
                {param.label || param.id}
            </label>
            <div className="flex items-center gap-2">
                <Component param={param} value={value} onChange={onChange} allValues={allValues} onChangeAll={onChangeAll} />
                {param.hint && <span className="text-[9px] text-zinc-600">{param.hint}</span>}
            </div>
        </div>
    )
}

// ─── Grouped Panel ────────────────────────────────────────────────────

export function ParameterPanel({ parameters = [], values = {}, onChange, onChangeAll }) {
    // Group params by 'group' property
    const groups = parameters.reduce((acc, p) => {
        const g = p.group || 'General'
        if (!acc[g]) acc[g] = []
        acc[g].push(p)
        return acc
    }, {})

    // Sort groups? 'resolution' -> 'sampler' -> 'camera' -> 'prompt' -> 'audio'
    // Or just rely on manifest order? Manifest order is safe.
    // But Object.keys might be random. We'll use order of appearance.
    const groupOrder = []
    parameters.forEach(p => {
        const g = p.group || 'General'
        if (!groupOrder.includes(g)) groupOrder.push(g)
    })

    return (
        <div className="space-y-6">
            {groupOrder.map(groupName => {
                const groupParams = groups[groupName]
                return (
                    <div key={groupName} className="space-y-3">
                        <div className="flex items-center gap-2 px-1">
                            <h3 className="text-[10px] uppercase font-bold text-zinc-600 tracking-wider">
                                {groupName}
                            </h3>
                            <div className="h-px bg-zinc-800 flex-1" />
                        </div>

                        <div className="space-y-2">
                            {groupParams.map(p => (
                                <ParamControl
                                    key={p.id}
                                    param={p}
                                    value={values[p.id]}
                                    onChange={(val) => onChange(p.id, val)}
                                    // Pass full state for advanced controls (like LoraSelectInput logic)
                                    allValues={values}
                                    onChangeAll={onChangeAll}
                                />
                            ))}
                        </div>
                    </div>
                )
            })}
        </div>
    )
}
