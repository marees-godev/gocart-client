'use client'

import { useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import ProductCardSkeleton from './ProductCardSkeleton'

const DEFAULT_STAGES = [
    { delayMs: 0, title: 'Loading storefront...', upcoming: 'Live prices & stock next' },
    { delayMs: 1600, title: 'Checking live availability...', upcoming: 'Almost ready' },
    { delayMs: 4000, title: 'Taking a moment longer — hanging tight...', upcoming: 'Finishing up' },
]

const STAGE_PRESETS = {
    shop: [
        { delayMs: 0, title: 'Loading catalog...', upcoming: 'Live prices & filters next' },
        { delayMs: 1600, title: 'Checking live availability...', upcoming: 'Almost ready' },
        { delayMs: 4000, title: 'Still syncing the catalog...', upcoming: 'Finishing up' },
    ],
    'best-selling': [
        { delayMs: 0, title: 'Curating best sellers...', upcoming: 'Top-rated picks next' },
        { delayMs: 1600, title: 'Verifying trending stock...', upcoming: 'Almost ready' },
        { delayMs: 4000, title: 'Almost there...', upcoming: 'Finishing up' },
    ],
    product: [
        { delayMs: 0, title: 'Loading product details...', upcoming: 'Live stock & reviews next' },
        { delayMs: 1600, title: 'Checking live stock & reviews...', upcoming: 'Almost ready' },
        { delayMs: 4000, title: 'Still loading full details...', upcoming: 'Finishing up' },
    ],
    orders: [
        { delayMs: 0, title: 'Fetching your orders...', upcoming: 'Tracking & returns next' },
        { delayMs: 1600, title: 'Syncing delivery updates...', upcoming: 'Almost ready' },
        { delayMs: 4000, title: 'Still retrieving order history...', upcoming: 'Finishing up' },
    ],
    cart: [
        { delayMs: 0, title: 'Loading your cart...', upcoming: 'Live totals next' },
        { delayMs: 1600, title: 'Verifying item availability...', upcoming: 'Almost ready' },
    ],
    profile: [
        { delayMs: 0, title: 'Loading your account...', upcoming: 'Addresses & settings next' },
        { delayMs: 1600, title: 'Syncing saved addresses...', upcoming: 'Almost ready' },
    ],
    merchant: [
        { delayMs: 0, title: 'Loading merchant workspace...', upcoming: 'Inventory & orders next' },
        { delayMs: 1600, title: 'Syncing store records...', upcoming: 'Almost ready' },
        { delayMs: 4000, title: 'Still compiling store data...', upcoming: 'Finishing up' },
    ],
    analytics: [
        { delayMs: 0, title: 'Compiling store analytics...', upcoming: 'Charts & insights next' },
        { delayMs: 1600, title: 'Crunching sales trends...', upcoming: 'Almost ready' },
        { delayMs: 4000, title: 'Finishing chart data...', upcoming: 'Almost ready' },
    ],
    delivery: [
        { delayMs: 0, title: 'Loading logistics hub...', upcoming: 'Active dispatches next' },
        { delayMs: 1600, title: 'Syncing assigned shipments...', upcoming: 'Almost ready' },
        { delayMs: 4000, title: 'Still syncing routes...', upcoming: 'Finishing up' },
    ],
}

/**
 * DynamicLoader
 * Minimal, fluid staged status bar paired with page-matched skeletons.
 */
export default function DynamicLoader({
    preset = 'default',
    stages: customStages,
    variant = 'grid', // 'grid' | 'product' | 'list' | 'profile' | 'analytics' | 'dashboard' | 'banner-only'
    count = 8,
    className = '',
}) {
    const stages = customStages || STAGE_PRESETS[preset] || DEFAULT_STAGES
    const [stageIdx, setStageIdx] = useState(0)

    useEffect(() => {
        setStageIdx(0)
        const timers = stages.slice(1).map((stage, idx) =>
            setTimeout(() => {
                setStageIdx(idx + 1)
            }, stage.delayMs)
        )
        return () => timers.forEach(clearTimeout)
    }, [preset, stages])

    const current = stages[Math.min(stageIdx, stages.length - 1)]

    return (
        <div className={`w-full space-y-5 ${className}`}>
            {/* Compact Fluid Status Bar */}
            <div className="rounded-2xl border border-slate-200/80 bg-white/90 backdrop-blur-sm px-4 py-3 shadow-2xs">
                <div className="flex items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <span className="relative flex h-2.5 w-2.5 shrink-0">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
                        </span>
                        <span className="font-semibold text-slate-800 truncate">{current.title}</span>
                    </div>
                    {current.upcoming && (
                        <span className="text-[11px] font-medium text-slate-400 shrink-0 hidden sm:inline">
                            {current.upcoming}
                        </span>
                    )}
                </div>

                {/* Continuous Fluid Progress Beam (never freezes) */}
                <div className="mt-2.5 h-1 w-full overflow-hidden rounded-full bg-[#E4DFD6] dark:bg-[var(--gc-surface)]">
                    <div className="h-full w-1/2 rounded-full bg-gradient-to-r from-[#9A7D52] via-[#B49A70] to-[#9A7D52] animate-[loading-bar_1.4s_ease-in-out_infinite]" />
                </div>
            </div>

            {/* Tailored Skeleton Layout */}
            {variant === 'grid' && (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
                    {Array.from({ length: count }).map((_, idx) => (
                        <ProductCardSkeleton key={idx} />
                    ))}
                </div>
            )}

            {variant === 'product' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12">
                    <div className="space-y-3">
                        <div className="aspect-square w-full rounded-2xl bg-slate-100 overflow-hidden relative">
                            <div className="absolute inset-0 -translate-x-full animate-[shimmer_1.6s_infinite] bg-gradient-to-r from-transparent via-white/60 to-transparent" />
                        </div>
                        <div className="grid grid-cols-4 gap-3">
                            {[0, 1, 2, 3].map((i) => (
                                <div key={i} className="aspect-square rounded-xl bg-slate-100" />
                            ))}
                        </div>
                    </div>
                    <div className="space-y-5 pt-2">
                        <div className="h-4 w-28 rounded-full bg-slate-100" />
                        <div className="h-8 w-3/4 rounded-xl bg-slate-100" />
                        <div className="h-5 w-40 rounded-lg bg-slate-100" />
                        <div className="h-10 w-44 rounded-xl bg-slate-100" />
                        <div className="space-y-2.5 pt-2">
                            <div className="h-4 w-full rounded bg-slate-100" />
                            <div className="h-4 w-5/6 rounded bg-slate-100" />
                            <div className="h-4 w-2/3 rounded bg-slate-100" />
                        </div>
                        <div className="flex gap-3 pt-4">
                            <div className="h-12 flex-1 rounded-xl bg-slate-100" />
                            <div className="h-12 w-36 rounded-xl bg-slate-100" />
                        </div>
                    </div>
                </div>
            )}

            {variant === 'list' && (
                <div className="space-y-4">
                    {Array.from({ length: Math.min(count, 4) }).map((_, idx) => (
                        <div
                            key={idx}
                            className="rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 space-y-4 overflow-hidden relative"
                        >
                            <div className="flex items-center justify-between gap-4">
                                <div className="h-5 w-40 rounded-lg bg-slate-100" />
                                <div className="h-6 w-24 rounded-full bg-slate-100" />
                            </div>
                            <div className="flex items-center gap-4">
                                <div className="h-16 w-16 rounded-xl bg-slate-100 shrink-0" />
                                <div className="flex-1 space-y-2">
                                    <div className="h-4 w-2/3 rounded bg-slate-100" />
                                    <div className="h-3.5 w-1/3 rounded bg-slate-100" />
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {variant === 'profile' && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <div className="rounded-2xl border border-slate-200/80 bg-white p-6 space-y-4">
                        <div className="h-20 w-20 rounded-full bg-slate-100 mx-auto" />
                        <div className="h-5 w-36 rounded bg-slate-100 mx-auto" />
                        <div className="h-4 w-48 rounded bg-slate-100 mx-auto" />
                    </div>
                    <div className="lg:col-span-2 rounded-2xl border border-slate-200/80 bg-white p-6 space-y-4">
                        <div className="h-6 w-48 rounded bg-slate-100" />
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div className="h-12 rounded-xl bg-slate-100" />
                            <div className="h-12 rounded-xl bg-slate-100" />
                            <div className="h-12 rounded-xl bg-slate-100" />
                            <div className="h-12 rounded-xl bg-slate-100" />
                        </div>
                    </div>
                </div>
            )}

            {variant === 'analytics' && (
                <div className="space-y-6">
                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                        {[0, 1, 2, 3].map((i) => (
                            <div key={i} className="rounded-2xl border border-slate-200/80 bg-white p-5 space-y-3">
                                <div className="flex items-center justify-between">
                                    <div className="h-3.5 w-24 rounded bg-slate-100" />
                                    <div className="h-9 w-9 rounded-xl bg-slate-100" />
                                </div>
                                <div className="h-7 w-32 rounded-lg bg-slate-100" />
                                <div className="h-3 w-28 rounded bg-slate-100" />
                            </div>
                        ))}
                    </div>
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        <div className="lg:col-span-2 h-72 rounded-2xl border border-slate-200/80 bg-white p-5">
                            <div className="h-5 w-44 rounded bg-slate-100 mb-4" />
                            <div className="h-52 w-full rounded-xl bg-slate-50" />
                        </div>
                        <div className="h-72 rounded-2xl border border-slate-200/80 bg-white p-5">
                            <div className="h-5 w-36 rounded bg-slate-100 mb-4" />
                            <div className="h-44 w-44 rounded-full bg-slate-50 mx-auto" />
                        </div>
                    </div>
                </div>
            )}

            {variant === 'dashboard' && (
                <div className="space-y-6">
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                        {[0, 1, 2, 3].map((i) => (
                            <div key={i} className="rounded-2xl border border-slate-200/80 bg-white p-5 space-y-3">
                                <div className="h-3.5 w-24 rounded bg-slate-100" />
                                <div className="h-7 w-28 rounded-lg bg-slate-100" />
                                <div className="h-3 w-20 rounded bg-slate-100" />
                            </div>
                        ))}
                    </div>
                    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 space-y-3">
                        <div className="h-5 w-48 rounded bg-slate-100" />
                        <div className="h-48 w-full rounded-xl bg-slate-50" />
                    </div>
                </div>
            )}
        </div>
    )
}

/**
 * SectionLoader
 * Dedicated, lightweight loader for individual sections whose API is still
 * loading while the rest of the page is already visible.
 */
export function SectionLoader({
    label = 'Loading section...',
    rows = 3,
    variant = 'rows', // 'rows' | 'cards' | 'inline'
    className = '',
}) {
    if (variant === 'inline') {
        return (
            <div className={`inline-flex items-center gap-2.5 rounded-full border border-emerald-200/80 bg-white/90 px-3.5 py-1.5 text-xs shadow-2xs ${className}`}>
                <span className="relative flex h-2 w-2 shrink-0">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                </span>
                <span className="font-semibold text-slate-700">{label}</span>
            </div>
        )
    }

    return (
        <div className={`w-full space-y-4 ${className}`}>
            <div className="flex items-center justify-between gap-3">
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
                    <span className="relative flex h-2 w-2 shrink-0">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                    </span>
                    <span>{label}</span>
                </div>
                <div className="h-1 w-24 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full w-1/2 rounded-full bg-gradient-to-r from-emerald-400 to-teal-500 animate-[loading-bar_1.4s_ease-in-out_infinite]" />
                </div>
            </div>

            {variant === 'cards' ? (
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 sm:gap-5">
                    {Array.from({ length: rows }).map((_, i) => (
                        <ProductCardSkeleton key={i} />
                    ))}
                </div>
            ) : (
                <div className="space-y-2.5">
                    {Array.from({ length: rows }).map((_, i) => (
                        <div key={i} className="rounded-xl border border-slate-100 bg-slate-50/60 p-3.5 space-y-2 overflow-hidden relative">
                            <div className="h-3.5 w-1/3 rounded bg-slate-200/70" />
                            <div className="h-3 w-4/5 rounded bg-slate-200/50" />
                        </div>
                    ))}
                </div>
            )}
        </div>
    )
}

const AUTH_STAGE_MESSAGES = {
    login: [
        { delayMs: 0, title: 'Signing you in...' },
        { delayMs: 1300, title: 'Syncing profile & cart...' },
        { delayMs: 3200, title: 'Almost ready — hanging tight...' },
    ],
    register: [
        { delayMs: 0, title: 'Creating your account...' },
        { delayMs: 1300, title: 'Sending verification code...' },
        { delayMs: 3200, title: 'Finalizing setup...' },
    ],
    verify: [
        { delayMs: 0, title: 'Verifying your code...' },
        { delayMs: 1300, title: 'Activating your session...' },
    ],
    forgot: [
        { delayMs: 0, title: 'Sending reset instructions...' },
        { delayMs: 1300, title: 'Generating reset code...' },
    ],
    reset: [
        { delayMs: 0, title: 'Updating your password...' },
        { delayMs: 1300, title: 'Securing your account...' },
    ],
}

/**
 * Renders dynamic staged status text directly inside auth submit buttons.
 */
export function AuthButtonLabel({ active, mode = 'login', idleLabel }) {
    const stages = AUTH_STAGE_MESSAGES[mode] || AUTH_STAGE_MESSAGES.login
    const [idx, setIdx] = useState(0)

    useEffect(() => {
        if (!active) {
            setIdx(0)
            return
        }
        setIdx(0)
        const timers = stages.slice(1).map((s, i) =>
            setTimeout(() => setIdx(i + 1), s.delayMs)
        )
        return () => timers.forEach(clearTimeout)
    }, [active, mode, stages])

    if (!active) return <>{idleLabel}</>
    const current = stages[Math.min(idx, stages.length - 1)]

    return (
        <span className="inline-flex items-center gap-2">
            <Loader2 className="h-4 w-4 animate-spin shrink-0" />
            <span>{current.title}</span>
        </span>
    )
}
