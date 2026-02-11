/**
 * Toast — Lightweight notification system. Zero dependencies.
 *
 * Why not Sonner? Because:
 *  - Zero extra dependency (this is ~80 lines)
 *  - Fully styled to match our dark theme
 *  - No React portal needed (just render <Toaster /> at the bottom of App)
 *
 * API mirrors Sonner so we can swap later if needed:
 *   toast.success('Done!')
 *   toast.error('Failed')
 *   toast.info('Uploading...')
 *   toast.loading('Generating...')  → returns ID for dismiss
 *   toast.dismiss(id)
 */

import { useState, useEffect, useCallback, createContext, useContext, useRef } from 'react'
import { CheckCircle, XCircle, Info, Loader2, X } from 'lucide-react'
import { cn } from '../lib/utils'

const ToastContext = createContext(null)

let toastIdCounter = 0

const ICONS = {
    success: CheckCircle,
    error: XCircle,
    info: Info,
    loading: Loader2,
}

const COLORS = {
    success: 'border-emerald-800/50 bg-emerald-950/80 text-emerald-200',
    error: 'border-red-800/50 bg-red-950/80 text-red-200',
    info: 'border-zinc-700/50 bg-zinc-900/90 text-zinc-200',
    loading: 'border-zinc-700/50 bg-zinc-900/90 text-zinc-300',
}

const DURATIONS = {
    success: 3000,
    error: 6000,
    info: 4000,
    loading: Infinity, // Must be dismissed manually
}

function ToastItem({ toast, onDismiss }) {
    const [exiting, setExiting] = useState(false)
    const Icon = ICONS[toast.type] || Info

    useEffect(() => {
        if (toast.duration === Infinity) return
        const timer = setTimeout(() => {
            setExiting(true)
            setTimeout(() => onDismiss(toast.id), 300)
        }, toast.duration)
        return () => clearTimeout(timer)
    }, [toast, onDismiss])

    return (
        <div className={cn(
            'flex items-center gap-3 px-4 py-3 rounded-xl border backdrop-blur-xl shadow-xl',
            'transition-all duration-300 min-w-[280px] max-w-[420px]',
            exiting ? 'opacity-0 translate-x-8' : 'opacity-100 translate-x-0',
            COLORS[toast.type],
        )}>
            <Icon className={cn(
                'w-4 h-4 flex-shrink-0',
                toast.type === 'loading' && 'animate-spin'
            )} />
            <span className="text-xs font-medium flex-1">{toast.message}</span>
            {toast.type !== 'loading' && (
                <button
                    onClick={() => { setExiting(true); setTimeout(() => onDismiss(toast.id), 300) }}
                    className="p-0.5 rounded hover:bg-white/10 transition-colors flex-shrink-0"
                >
                    <X className="w-3 h-3 opacity-50" />
                </button>
            )}
        </div>
    )
}

export function Toaster() {
    const { toasts, dismiss } = useContext(ToastContext)

    if (toasts.length === 0) return null

    return (
        <div className="fixed bottom-5 right-5 z-[100] flex flex-col gap-2 items-end">
            {toasts.map(t => (
                <ToastItem key={t.id} toast={t} onDismiss={dismiss} />
            ))}
        </div>
    )
}

export function ToastProvider({ children }) {
    const [toasts, setToasts] = useState([])

    const dismiss = useCallback((id) => {
        setToasts(prev => prev.filter(t => t.id !== id))
    }, [])

    const addToast = useCallback((type, message, duration) => {
        const id = ++toastIdCounter
        setToasts(prev => [...prev.slice(-4), { id, type, message, duration: duration ?? DURATIONS[type] }])
        return id
    }, [])

    // Build the toast API object (stable reference)
    const toastRef = useRef(null)
    if (!toastRef.current) {
        toastRef.current = {
            success: (msg, dur) => addToast('success', msg, dur),
            error: (msg, dur) => addToast('error', msg, dur),
            info: (msg, dur) => addToast('info', msg, dur),
            loading: (msg) => addToast('loading', msg, Infinity),
            dismiss: (id) => dismiss(id),
        }
    }
    // Keep callbacks up to date
    toastRef.current.success = (msg, dur) => addToast('success', msg, dur)
    toastRef.current.error = (msg, dur) => addToast('error', msg, dur)
    toastRef.current.info = (msg, dur) => addToast('info', msg, dur)
    toastRef.current.loading = (msg) => addToast('loading', msg, Infinity)
    toastRef.current.dismiss = (id) => dismiss(id)

    return (
        <ToastContext.Provider value={{ toasts, dismiss, toast: toastRef.current }}>
            {children}
        </ToastContext.Provider>
    )
}

// ── Hook to access toast API ──
export function useToast() {
    const ctx = useContext(ToastContext)
    if (!ctx) throw new Error('useToast must be used within <ToastProvider>')
    return ctx.toast
}
