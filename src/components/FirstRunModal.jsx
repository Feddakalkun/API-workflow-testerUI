/**
 * FirstRunModal — Onboarding flow for new users.
 *
 * Shows on first launch (detected via localStorage 'fk_onboarded').
 * 4 steps: Welcome → Workflows → Presets & Sharing → Ready
 *
 * Design:
 *  - Full-screen backdrop with centered modal
 *  - Step indicator dots at the bottom
 *  - Keyboard navigation (← → Escape Enter)
 *  - Animated transitions between steps
 *  - "Skip" always visible, "Let's Go" on final step
 *  - Illustrations are inline SVG (no external images to load)
 */

import { useState, useEffect, useCallback } from 'react'
import {
    Upload, Sliders, Share2, FolderDown, Play,
    ArrowRight, ArrowLeft, X, Sparkles, Keyboard,
    Monitor, Bookmark, Link, Package
} from 'lucide-react'
import { cn } from '../lib/utils'

const STORAGE_KEY = 'fk_onboarded'

export function useFirstRun() {
    const [showModal, setShowModal] = useState(false)

    useEffect(() => {
        if (!localStorage.getItem(STORAGE_KEY)) {
            // Small delay so the app renders first
            const timer = setTimeout(() => setShowModal(true), 600)
            return () => clearTimeout(timer)
        }
    }, [])

    const complete = useCallback(() => {
        localStorage.setItem(STORAGE_KEY, Date.now().toString())
        setShowModal(false)
    }, [])

    // Allow re-showing from help menu
    const reset = useCallback(() => {
        setShowModal(true)
    }, [])

    return { showFirstRun: showModal, completeFirstRun: complete, resetFirstRun: reset }
}

// ── Step illustrations (inline SVG scenes) ──

function WelcomeIllustration() {
    return (
        <div className="relative w-full h-48 flex items-center justify-center">
            {/* Animated glow rings */}
            <div className="absolute w-32 h-32 rounded-full border border-zinc-700/30 animate-ping" style={{ animationDuration: '3s' }} />
            <div className="absolute w-24 h-24 rounded-full border border-zinc-600/40 animate-ping" style={{ animationDuration: '2s', animationDelay: '0.5s' }} />
            <div className="relative flex items-center justify-center w-20 h-20 rounded-2xl bg-white/5 border border-zinc-700/50 backdrop-blur">
                <Sparkles className="w-10 h-10 text-white/80" />
            </div>
        </div>
    )
}

function WorkflowIllustration() {
    return (
        <div className="relative w-full h-48 flex items-center justify-center gap-6">
            {/* Two workflow "cards" */}
            <div className="flex flex-col items-center gap-2 p-4 rounded-xl bg-white/5 border border-zinc-700/50 transition-transform hover:scale-105">
                <Monitor className="w-8 h-8 text-zinc-400" />
                <span className="text-[10px] font-bold text-zinc-500 tracking-wider">WAN 2.1</span>
                <div className="flex gap-1">
                    <div className="w-1.5 h-1.5 rounded-full bg-emerald-500/60" />
                    <div className="w-1.5 h-1.5 rounded-full bg-zinc-600" />
                </div>
            </div>
            <div className="text-zinc-700">
                <ArrowRight className="w-5 h-5" />
            </div>
            <div className="flex flex-col items-center gap-2 p-4 rounded-xl bg-white/5 border border-zinc-700/50 transition-transform hover:scale-105">
                <Monitor className="w-8 h-8 text-zinc-400" />
                <span className="text-[10px] font-bold text-zinc-500 tracking-wider">LTX-2</span>
                <div className="flex gap-1">
                    <div className="w-1.5 h-1.5 rounded-full bg-zinc-600" />
                    <div className="w-1.5 h-1.5 rounded-full bg-emerald-500/60" />
                </div>
            </div>
            <div className="text-zinc-700">
                <ArrowRight className="w-5 h-5" />
            </div>
            <div className="flex flex-col items-center gap-2 p-4 rounded-xl bg-white/[0.03] border border-dashed border-zinc-700/40">
                <Package className="w-8 h-8 text-zinc-600" />
                <span className="text-[10px] font-medium text-zinc-600">+ More</span>
            </div>
        </div>
    )
}

function PresetIllustration() {
    return (
        <div className="relative w-full h-48 flex items-center justify-center gap-8">
            <div className="flex flex-col gap-3 items-center">
                <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/5 border border-zinc-700/50">
                    <Bookmark className="w-4 h-4 text-zinc-400" />
                    <span className="text-xs text-zinc-300">My Preset</span>
                </div>
                <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/5 border border-zinc-700/50">
                    <Bookmark className="w-4 h-4 text-zinc-400" />
                    <span className="text-xs text-zinc-300">Fast Draft</span>
                </div>
                <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/[0.03] border border-dashed border-zinc-700/40">
                    <Bookmark className="w-4 h-4 text-zinc-600" />
                    <span className="text-xs text-zinc-600">+ Save New</span>
                </div>
            </div>
            <div className="flex flex-col gap-2 items-center">
                <div className="w-px h-6 bg-zinc-800" />
                <Link className="w-5 h-5 text-zinc-600" />
                <div className="px-3 py-1.5 rounded-lg bg-white/5 border border-zinc-700/50">
                    <span className="text-[9px] font-mono text-zinc-500">?workflow=wan&steps=20</span>
                </div>
                <span className="text-[9px] text-zinc-600">Share via URL</span>
            </div>
        </div>
    )
}

function ReadyIllustration() {
    return (
        <div className="relative w-full h-48 flex items-center justify-center">
            <div className="flex items-center gap-4">
                {/* Upload */}
                <div className="flex flex-col items-center gap-1.5 p-3 rounded-xl bg-white/5 border border-zinc-700/50">
                    <Upload className="w-6 h-6 text-zinc-400" />
                    <span className="text-[9px] text-zinc-600">Upload</span>
                </div>
                <ArrowRight className="w-4 h-4 text-zinc-700" />
                {/* Tune */}
                <div className="flex flex-col items-center gap-1.5 p-3 rounded-xl bg-white/5 border border-zinc-700/50">
                    <Sliders className="w-6 h-6 text-zinc-400" />
                    <span className="text-[9px] text-zinc-600">Tune</span>
                </div>
                <ArrowRight className="w-4 h-4 text-zinc-700" />
                {/* Generate */}
                <div className="flex flex-col items-center gap-1.5 p-3 rounded-xl bg-white/10 border border-white/20 scale-110">
                    <Play className="w-6 h-6 text-white fill-white" />
                    <span className="text-[9px] text-white font-bold">Generate</span>
                </div>
                <ArrowRight className="w-4 h-4 text-zinc-700" />
                {/* Preview */}
                <div className="flex flex-col items-center gap-1.5 p-3 rounded-xl bg-white/5 border border-zinc-700/50">
                    <Monitor className="w-6 h-6 text-zinc-400" />
                    <span className="text-[9px] text-zinc-600">Preview</span>
                </div>
            </div>
        </div>
    )
}

// ── Step definitions ──

const STEPS = [
    {
        title: 'Welcome to feddakalkun.com',
        subtitle: 'Workflow Tester',
        content: 'The simplest way to run powerful ComfyUI workflows — no node editing required. Upload your media, tweak parameters, and generate.',
        Illustration: WelcomeIllustration,
    },
    {
        title: 'Multiple Workflows, One UI',
        subtitle: 'Switch instantly',
        content: 'Swap between different ComfyUI pipelines with a single click. Each workflow brings its own parameters, inputs, and output type. Install more by dragging .zip packs onto the app.',
        Illustration: WorkflowIllustration,
    },
    {
        title: 'Save, Share & Reuse',
        subtitle: 'Presets & URL sharing',
        content: 'Found the perfect settings? Save them as a preset. Want to share with someone? Copy a URL that encodes your exact configuration — they open it and get your settings instantly.',
        Illustration: PresetIllustration,
    },
    {
        title: 'Ready to Generate',
        subtitle: 'Three steps to your first output',
        content: 'Upload an image + audio file, adjust settings if you want, and hit Generate. Your video appears in the preview panel. It\'s that simple.',
        Illustration: ReadyIllustration,
        isFinal: true,
    },
]

// ── Modal Component ──

export function FirstRunModal({ onComplete }) {
    const [step, setStep] = useState(0)
    const [direction, setDirection] = useState(1) // 1 = forward, -1 = back (for animation)
    const [animating, setAnimating] = useState(false)

    const currentStep = STEPS[step]
    const isLast = step === STEPS.length - 1
    const isFirst = step === 0

    const goTo = useCallback((newStep) => {
        if (animating) return
        setDirection(newStep > step ? 1 : -1)
        setAnimating(true)
        setTimeout(() => {
            setStep(newStep)
            setAnimating(false)
        }, 200)
    }, [step, animating])

    const next = () => isLast ? onComplete() : goTo(step + 1)
    const prev = () => !isFirst && goTo(step - 1)

    // Keyboard navigation
    useEffect(() => {
        const handler = (e) => {
            if (e.key === 'ArrowRight' || e.key === 'Enter') next()
            if (e.key === 'ArrowLeft') prev()
            if (e.key === 'Escape') onComplete()
        }
        window.addEventListener('keydown', handler)
        return () => window.removeEventListener('keydown', handler)
    }, [step])

    const Illustration = currentStep.Illustration

    return (
        <div className="fixed inset-0 z-[200] flex items-center justify-center">
            {/* Backdrop */}
            <div
                className="absolute inset-0 bg-black/80 backdrop-blur-md"
                onClick={onComplete}
            />

            {/* Modal */}
            <div className="relative w-full max-w-lg mx-4 bg-zinc-900 border border-zinc-800 rounded-3xl overflow-hidden shadow-2xl">
                {/* Skip button */}
                <button
                    onClick={onComplete}
                    className="absolute top-4 right-4 z-10 p-2 rounded-xl text-zinc-600 hover:text-white hover:bg-white/5 transition-colors"
                    title="Skip tutorial"
                >
                    <X className="w-4 h-4" />
                </button>

                {/* Content */}
                <div className={cn(
                    'transition-all duration-200',
                    animating ? 'opacity-0 scale-95' : 'opacity-100 scale-100'
                )}>
                    {/* Illustration area */}
                    <div className="pt-8 px-8">
                        <Illustration />
                    </div>

                    {/* Text */}
                    <div className="px-8 pb-2 text-center">
                        <p className="text-[10px] text-zinc-600 uppercase tracking-widest font-bold mb-1">
                            {currentStep.subtitle}
                        </p>
                        <h2 className="text-xl font-black text-white mb-3 tracking-tight">
                            {currentStep.title}
                        </h2>
                        <p className="text-sm text-zinc-400 leading-relaxed max-w-md mx-auto">
                            {currentStep.content}
                        </p>
                    </div>
                </div>

                {/* Navigation */}
                <div className="px-8 py-6 flex items-center justify-between">
                    {/* Back button */}
                    <button
                        onClick={prev}
                        disabled={isFirst}
                        className={cn(
                            'flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium transition-all',
                            isFirst
                                ? 'text-zinc-800 cursor-default'
                                : 'text-zinc-400 hover:text-white hover:bg-white/5'
                        )}
                    >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        Back
                    </button>

                    {/* Step dots */}
                    <div className="flex gap-2">
                        {STEPS.map((_, i) => (
                            <button
                                key={i}
                                onClick={() => goTo(i)}
                                className={cn(
                                    'transition-all duration-300 rounded-full',
                                    i === step
                                        ? 'w-6 h-2 bg-white'
                                        : 'w-2 h-2 bg-zinc-700 hover:bg-zinc-500'
                                )}
                            />
                        ))}
                    </div>

                    {/* Next / Let's Go button */}
                    <button
                        onClick={next}
                        className={cn(
                            'flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-bold transition-all',
                            isLast
                                ? 'bg-white text-black hover:bg-zinc-200 shadow-lg shadow-white/10'
                                : 'text-white bg-white/10 hover:bg-white/20'
                        )}
                    >
                        {isLast ? "Let's Go" : 'Next'}
                        {!isLast && <ArrowRight className="w-3.5 h-3.5" />}
                    </button>
                </div>

                {/* Keyboard hint */}
                <div className="px-8 pb-4 flex justify-center">
                    <span className="text-[9px] text-zinc-700 flex items-center gap-1.5">
                        <Keyboard className="w-3 h-3" />
                        Use arrow keys to navigate · Esc to skip
                    </span>
                </div>
            </div>
        </div>
    )
}
