'use client'

import React, { useState, useRef, useEffect, useCallback } from 'react'
import { Check, Loader2 } from 'lucide-react'

/* ============================================================================
   1. Pulse to Confirm (Hook + Wrapper)
   ============================================================================ */
export function usePulseConfirm(duration = 650) {
    const [pulsing, setPulsing] = useState(false)
    const timerRef = useRef(null)

    const trigger = useCallback(() => {
        if (timerRef.current) clearTimeout(timerRef.current)
        setPulsing(false)
        requestAnimationFrame(() => {
            setPulsing(true)
            timerRef.current = setTimeout(() => setPulsing(false), duration)
        })
    }, [duration])

    useEffect(() => () => {
        if (timerRef.current) clearTimeout(timerRef.current)
    }, [])

    return { pulsing, trigger }
}

export function PulseConfirm({ active, tone = 'emerald', className = '', children }) {
    const pulseClass = active
        ? tone === 'indigo'
            ? 'motion-pulse-confirm-indigo'
            : 'motion-pulse-confirm'
        : ''
    return <span className={`inline-flex ${pulseClass} ${className}`}>{children}</span>
}

/* ============================================================================
   2. Crossfade Icons with Blur
   ============================================================================ */
export function CrossfadeIcon({
    iconKey,
    children,
    className = '',
}) {
    return (
        <span
            key={String(iconKey)}
            className={`inline-flex items-center justify-center motion-icon-blur-in ${className}`}
        >
            {children}
        </span>
    )
}

/* ============================================================================
   3. Toggle Squash
   ============================================================================ */
export function ToggleSquash({
    checked = false,
    onChange,
    disabled = false,
    size = 'md',
    activeColor = 'bg-emerald-500',
    inactiveColor = 'bg-slate-200',
    ariaLabel = 'Toggle',
    className = '',
}) {
    const [squashing, setSquashing] = useState(false)
    const timerRef = useRef(null)

    const dims = size === 'sm'
        ? { track: 'w-9 h-5', thumb: 'w-3.5 h-3.5', translate: checked ? 'translate-x-4' : 'translate-x-0.5' }
        : size === 'lg'
            ? { track: 'w-12 h-7', thumb: 'w-5 h-5', translate: checked ? 'translate-x-6' : 'translate-x-1' }
            : { track: 'w-11 h-6', thumb: 'w-4 h-4', translate: checked ? 'translate-x-6' : 'translate-x-1' }

    const handleClick = (e) => {
        if (disabled) return
        if (timerRef.current) clearTimeout(timerRef.current)
        setSquashing(false)
        requestAnimationFrame(() => {
            setSquashing(true)
            timerRef.current = setTimeout(() => setSquashing(false), 260)
        })
        onChange?.(!checked, e)
    }

    useEffect(() => () => {
        if (timerRef.current) clearTimeout(timerRef.current)
    }, [])

    return (
        <button
            type="button"
            role="switch"
            aria-checked={Boolean(checked)}
            aria-label={ariaLabel}
            disabled={disabled}
            onClick={handleClick}
            className={`relative inline-flex items-center shrink-0 rounded-full transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 ${dims.track} ${checked ? activeColor : inactiveColor} ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'} ${className}`}
        >
            <span
                className={`inline-block rounded-full bg-white shadow-sm transition-transform duration-200 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${dims.thumb} ${dims.translate} ${squashing ? 'motion-toggle-squash' : ''}`}
            />
        </button>
    )
}

/* ============================================================================
   4. Hold to Confirm (for destructive / high-impact actions)
   ============================================================================ */
export function HoldToConfirmButton({
    onConfirm,
    duration = 650,
    idleLabel = 'Hold to confirm',
    holdingLabel = 'Keep holding...',
    confirmedLabel = 'Confirmed',
    loading = false,
    loadingLabel = 'Processing...',
    disabled = false,
    variant = 'danger',
    className = '',
    children,
}) {
    const [progress, setProgress] = useState(0)
    const [status, setStatus] = useState('idle') // 'idle' | 'holding' | 'confirmed'
    const rafRef = useRef(null)
    const startRef = useRef(0)
    const confirmedRef = useRef(false)

    const stopHold = useCallback(() => {
        if (rafRef.current) {
            cancelAnimationFrame(rafRef.current)
            rafRef.current = null
        }
        if (!confirmedRef.current) {
            setProgress(0)
            setStatus('idle')
        }
    }, [])

    const startHold = useCallback((e) => {
        if (disabled || loading || confirmedRef.current) return
        if (e?.button !== undefined && e.button !== 0) return
        e?.preventDefault?.()
        startRef.current = performance.now()
        setStatus('holding')

        const tick = (now) => {
            const elapsed = now - startRef.current
            const pct = Math.min(100, (elapsed / duration) * 100)
            setProgress(pct)
            if (pct >= 100) {
                confirmedRef.current = true
                setStatus('confirmed')
                Promise.resolve(onConfirm?.()).finally(() => {
                    setTimeout(() => {
                        confirmedRef.current = false
                        setProgress(0)
                        setStatus('idle')
                    }, 900)
                })
                return
            }
            rafRef.current = requestAnimationFrame(tick)
        }
        rafRef.current = requestAnimationFrame(tick)
    }, [disabled, duration, onConfirm])

    useEffect(() => () => {
        if (rafRef.current) cancelAnimationFrame(rafRef.current)
    }, [])

    const palette = variant === 'warning'
        ? {
            base: 'border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100',
            fill: 'bg-amber-500/25',
            done: 'border-emerald-300 bg-emerald-50 text-emerald-700',
        }
        : variant === 'primary'
            ? {
                base: 'border-slate-800 bg-slate-900 text-white hover:bg-slate-800',
                fill: 'bg-emerald-500/35',
                done: 'border-emerald-600 bg-emerald-600 text-white',
            }
            : {
                base: 'border-rose-700 bg-rose-600 text-white hover:bg-rose-700 dark:border-rose-500 dark:bg-rose-600 dark:hover:bg-rose-500 shadow-xs shadow-rose-900/20',
                fill: 'bg-rose-950/45',
                done: 'border-rose-800 bg-rose-800 text-white',
            }

    return (
        <button
            type="button"
            disabled={disabled || loading}
            onPointerDown={startHold}
            onPointerUp={stopHold}
            onPointerLeave={stopHold}
            onPointerCancel={stopHold}
            onKeyDown={(e) => {
                if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) startHold(e)
            }}
            onKeyUp={(e) => {
                if (e.key === ' ' || e.key === 'Enter') stopHold()
            }}
            className={`relative overflow-hidden select-none inline-flex items-center justify-center gap-1.5 border font-semibold transition-transform duration-150 ${status === 'holding' ? 'scale-[0.97]' : ''} ${status === 'confirmed' ? `${palette.done} motion-pulse-confirm` : palette.base} ${(disabled || loading) ? 'opacity-65 cursor-not-allowed' : 'cursor-pointer'} ${className}`}
            title={idleLabel}
        >
            <span
                aria-hidden="true"
                className={`absolute inset-y-0 left-0 pointer-events-none transition-none ${palette.fill}`}
                style={{ width: `${progress}%` }}
            />
            <span className="relative z-10 inline-flex items-center gap-1.5">
                {loading ? (
                    <>
                        <Loader2 size={15} className="animate-spin" />
                        <span>{loadingLabel}</span>
                    </>
                ) : status === 'confirmed' ? (
                    <>
                        <CrossfadeIcon iconKey="done"><Check size={14} /></CrossfadeIcon>
                        <span>{confirmedLabel}</span>
                    </>
                ) : status === 'holding' ? (
                    <span>{holdingLabel}</span>
                ) : (
                    children || <span>{idleLabel}</span>
                )}
            </span>
        </button>
    )
}

/* ============================================================================
   5. Magnetic Button (subtle cursor attraction on fine pointers)
   ============================================================================ */
export function MagneticButton({
    children,
    strength = 0.2,
    maxOffset = 6,
    className = '',
    as: Component = 'button',
    disabled = false,
    ...props
}) {
    const ref = useRef(null)
    const [offset, setOffset] = useState({ x: 0, y: 0 })
    const isFinePointerRef = useRef(true)

    useEffect(() => {
        if (typeof window !== 'undefined' && window.matchMedia) {
            isFinePointerRef.current = window.matchMedia('(pointer: fine)').matches
        }
    }, [])

    const handleMouseMove = (e) => {
        if (disabled || !isFinePointerRef.current || !ref.current) return
        const rect = ref.current.getBoundingClientRect()
        const cx = rect.left + rect.width / 2
        const cy = rect.top + rect.height / 2
        const dx = Math.max(-maxOffset, Math.min(maxOffset, (e.clientX - cx) * strength))
        const dy = Math.max(-maxOffset, Math.min(maxOffset, (e.clientY - cy) * strength))
        setOffset({ x: dx, y: dy })
    }

    const handleMouseLeave = () => {
        setOffset({ x: 0, y: 0 })
    }

    return (
        <Component
            ref={ref}
            disabled={Component === 'button' ? disabled : undefined}
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
            style={{
                transform: `translate3d(${offset.x}px, ${offset.y}px, 0)`,
                transition: offset.x === 0 && offset.y === 0
                    ? 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)'
                    : 'transform 60ms linear',
            }}
            className={`motion-press ${className}`}
            {...props}
        >
            {children}
        </Component>
    )
}

/* ============================================================================
   6. Tap Pill Glide (Gliding selection indicator across tabs/pills)
   ============================================================================ */
export function TapPillGlide({
    items = [],
    activeId,
    onChange,
    orientation = 'horizontal',
    className = '',
    pillClassName = 'bg-slate-900 shadow-sm',
    itemClassName = '',
    activeTextClass = 'text-white',
    inactiveTextClass = 'text-slate-600 hover:text-slate-900',
}) {
    const containerRef = useRef(null)
    const itemRefs = useRef({})
    const [pillStyle, setPillStyle] = useState({ opacity: 0 })

    const updatePill = useCallback(() => {
        const activeEl = itemRefs.current[activeId]
        const containerEl = containerRef.current
        if (!activeEl || !containerEl) {
            setPillStyle((prev) => (prev.opacity === 0 ? prev : { opacity: 0 }))
            return
        }
        if (orientation === 'vertical') {
            setPillStyle({
                opacity: 1,
                top: activeEl.offsetTop,
                height: activeEl.offsetHeight,
                left: activeEl.offsetLeft,
                width: activeEl.offsetWidth,
            })
        } else {
            setPillStyle({
                opacity: 1,
                left: activeEl.offsetLeft,
                width: activeEl.offsetWidth,
                top: activeEl.offsetTop,
                height: activeEl.offsetHeight,
            })
        }
    }, [activeId, orientation])

    useEffect(() => {
        updatePill()
        if (typeof window === 'undefined') return
        window.addEventListener('resize', updatePill)
        return () => window.removeEventListener('resize', updatePill)
    }, [updatePill, items])

    return (
        <div
            ref={containerRef}
            className={`relative inline-flex ${orientation === 'vertical' ? 'flex-col' : 'flex-row items-center'} ${className}`}
        >
            <span
                aria-hidden="true"
                className={`absolute rounded-full pointer-events-none transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${pillClassName}`}
                style={{
                    opacity: pillStyle.opacity ?? 0,
                    left: pillStyle.left ?? 0,
                    width: pillStyle.width ?? 0,
                    top: pillStyle.top ?? 0,
                    height: pillStyle.height ?? 0,
                }}
            />
            {items.map((item) => {
                const isActive = item.id === activeId
                return (
                    <button
                        key={item.id}
                        ref={(el) => {
                            if (el) itemRefs.current[item.id] = el
                        }}
                        type="button"
                        onClick={() => onChange?.(item.id, item)}
                        className={`relative z-10 inline-flex items-center justify-center gap-1.5 transition-colors duration-150 ${isActive ? activeTextClass : inactiveTextClass} ${itemClassName}`}
                    >
                        {item.icon && <span className="shrink-0">{item.icon}</span>}
                        <span>{item.label}</span>
                        {item.badge !== undefined && item.badge !== null && (
                            <span
                                className={`text-[10px] leading-none font-bold px-1.5 py-0.5 rounded-full min-w-[18px] text-center ${
                                    isActive
                                        ? 'bg-[#1E2939] text-[#FAF8F4] dark:bg-[#00A63E] dark:text-white'
                                        : 'bg-[#E4DFD6] text-[var(--gc-ink)] dark:bg-[#393630] dark:text-[var(--gc-ink)]'
                                }`}
                            >
                                {item.badge}
                            </span>
                        )}
                    </button>
                )
            })}
        </div>
    )
}

/* ============================================================================
   7. Skeleton Handoff (Smooth skeleton -> content transition)
   ============================================================================ */
export function SkeletonHandoff({ loading, skeleton, children, className = '' }) {
    if (loading) {
        return <div className={className}>{skeleton}</div>
    }
    return <div className={`motion-skeleton-handoff ${className}`}>{children}</div>
}

/* ============================================================================
   8. Button to Progress (Click -> inline progress -> pulse confirm)
   ============================================================================ */
export function ButtonToProgress({
    loading = false,
    success = false,
    loadingLabel = 'Processing...',
    successLabel = 'Done!',
    disabled = false,
    magnetic = true,
    children,
    className = '',
    onClick,
    type = 'button',
    ...props
}) {
    const stateKey = success ? 'success' : loading ? 'loading' : 'idle'
    const Comp = magnetic ? MagneticButton : 'button'

    return (
        <Comp
            type={type}
            disabled={disabled || loading}
            onClick={onClick}
            className={`relative overflow-hidden inline-flex items-center justify-center gap-2 motion-press ${success ? 'motion-pulse-confirm' : ''} ${className}`}
            {...props}
        >
            {loading && (
                <span
                    aria-hidden="true"
                    className="absolute bottom-0 left-0 right-0 h-0.5 bg-white/30 overflow-hidden"
                >
                    <span
                        className="block h-full w-1/2 bg-white/90"
                        style={{ animation: 'loading-bar 0.9s ease-in-out infinite' }}
                    />
                </span>
            )}
            <CrossfadeIcon iconKey={stateKey} className="gap-2">
                {success ? (
                    <>
                        <Check size={16} />
                        <span>{successLabel}</span>
                    </>
                ) : loading ? (
                    <>
                        <Loader2 size={16} className="animate-spin" />
                        <span>{loadingLabel}</span>
                    </>
                ) : (
                    children
                )}
            </CrossfadeIcon>
        </Comp>
    )
}

/* ============================================================================
   9. Origin Aware Menu (Animates outward from trigger corner)
   ============================================================================ */
export function OriginAwareMenu({
    open,
    onClose,
    origin = 'top-right',
    className = '',
    children,
}) {
    const menuRef = useRef(null)

    useEffect(() => {
        if (!open) return
        const handleKey = (e) => {
            if (e.key === 'Escape') onClose?.()
        }
        window.addEventListener('keydown', handleKey)
        return () => window.removeEventListener('keydown', handleKey)
    }, [open, onClose])

    if (!open) return null

    const originMap = {
        'top-right': 'origin-top-right',
        'top-left': 'origin-top-left',
        'bottom-right': 'origin-bottom-right',
        'bottom-left': 'origin-bottom-left',
        'top': 'origin-top',
        'center': 'origin-center',
    }

    return (
        <div
            ref={menuRef}
            className={`motion-origin-menu ${originMap[origin] || 'origin-top-right'} ${className}`}
        >
            {children}
        </div>
    )
}

/* ============================================================================
   10. Velocity Tilt Card (3D tilt proportional to pointer velocity)
   ============================================================================ */
export function VelocityTiltCard({
    children,
    maxTilt = 6,
    className = '',
    disabled = false,
}) {
    const cardRef = useRef(null)
    const lastPosRef = useRef({ x: 0, y: 0, t: 0 })
    const decayTimerRef = useRef(null)
    const [tilt, setTilt] = useState({ rx: 0, ry: 0 })
    const isFinePointerRef = useRef(true)

    useEffect(() => {
        if (typeof window !== 'undefined' && window.matchMedia) {
            isFinePointerRef.current = window.matchMedia('(pointer: fine)').matches
        }
        return () => {
            if (decayTimerRef.current) clearTimeout(decayTimerRef.current)
        }
    }, [])

    const handleMouseMove = (e) => {
        if (disabled || !isFinePointerRef.current) return
        const now = performance.now()
        const prev = lastPosRef.current
        const dt = Math.max(8, now - prev.t)

        if (prev.t > 0 && dt < 120) {
            const vx = (e.clientX - prev.x) / dt // px/ms
            const vy = (e.clientY - prev.y) / dt
            const ry = Math.max(-maxTilt, Math.min(maxTilt, vx * 3.2))
            const rx = Math.max(-maxTilt, Math.min(maxTilt, -vy * 3.2))
            setTilt({ rx, ry })
        }

        lastPosRef.current = { x: e.clientX, y: e.clientY, t: now }

        if (decayTimerRef.current) clearTimeout(decayTimerRef.current)
        decayTimerRef.current = setTimeout(() => {
            setTilt({ rx: 0, ry: 0 })
        }, 120)
    }

    const handleMouseLeave = () => {
        lastPosRef.current = { x: 0, y: 0, t: 0 }
        setTilt({ rx: 0, ry: 0 })
    }

    return (
        <div
            ref={cardRef}
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
            style={{
                transform: `perspective(900px) rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg)`,
                transition: tilt.rx === 0 && tilt.ry === 0
                    ? 'transform 280ms cubic-bezier(0.22, 1, 0.36, 1)'
                    : 'transform 80ms linear',
                willChange: 'transform',
            }}
            className={className}
        >
            {children}
        </div>
    )
}

/* ============================================================================
   11. Reveal with Masks
   ============================================================================ */
export function RevealMask({
    children,
    direction = 'up',
    delay = 0,
    className = '',
}) {
    const animClass = direction === 'right' ? 'motion-reveal-mask-x' : 'motion-reveal-mask'
    return (
        <div
            className={`${animClass} ${className}`}
            style={delay ? { animationDelay: `${delay}ms` } : undefined}
        >
            {children}
        </div>
    )
}

/* ============================================================================
   12. Expand the Same Element (In-place grid accordion)
   ============================================================================ */
export function ExpandableSurface({ open, children, className = '' }) {
    return (
        <div className={`motion-expand-grid ${className}`} data-open={open ? 'true' : 'false'}>
            <div>{children}</div>
        </div>
    )
}

/* ============================================================================
   13. Stage the Focus (Group + Item)
   ============================================================================ */
export function StageFocusGroup({ children, className = '' }) {
    return <div className={`motion-stage-group ${className}`}>{children}</div>
}

export function StageFocusItem({ children, className = '' }) {
    return <div className={`motion-stage-item ${className}`}>{children}</div>
}

/* ============================================================================
   14. Confetti Burst (Celebratory micro-particles for coupon / checkout)
   ============================================================================ */
const CONFETTI_PARTICLES = [
    { tx: '-42px', ty: '-38px', rot: '-140deg', color: 'bg-emerald-500', size: 'w-2 h-2 rounded-full' },
    { tx: '-24px', ty: '-52px', rot: '110deg', color: 'bg-amber-400', size: 'w-2 h-1.5 rounded-xs' },
    { tx: '0px',   ty: '-58px', rot: '190deg', color: 'bg-emerald-400', size: 'w-1.5 h-2.5 rounded-xs' },
    { tx: '26px',  ty: '-50px', rot: '-120deg', color: 'bg-indigo-500', size: 'w-2 h-2 rounded-full' },
    { tx: '44px',  ty: '-36px', rot: '160deg', color: 'bg-rose-400', size: 'w-2 h-1.5 rounded-xs' },
    { tx: '-54px', ty: '-14px', rot: '-90deg', color: 'bg-teal-400', size: 'w-1.5 h-1.5 rounded-full' },
    { tx: '54px',  ty: '-12px', rot: '95deg', color: 'bg-amber-500', size: 'w-2 h-1.5 rounded-xs' },
    { tx: '-32px', ty: '14px',  rot: '140deg', color: 'bg-emerald-600', size: 'w-1.5 h-1.5 rounded-full' },
    { tx: '34px',  ty: '16px',  rot: '-160deg', color: 'bg-sky-400', size: 'w-2 h-1.5 rounded-xs' },
    { tx: '-14px', ty: '-34px', rot: '75deg', color: 'bg-yellow-400', size: 'w-1.5 h-1.5 rounded-full' },
    { tx: '16px',  ty: '-32px', rot: '-85deg', color: 'bg-emerald-300', size: 'w-2 h-1.5 rounded-xs' },
]

export function ConfettiBurst({ active, className = '' }) {
    if (!active) return null
    return (
        <span
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 flex items-center justify-center overflow-visible z-30 ${className}`}
        >
            {CONFETTI_PARTICLES.map((p, idx) => (
                <span
                    key={idx}
                    className={`absolute motion-confetti-piece ${p.color} ${p.size}`}
                    style={{
                        '--tx': p.tx,
                        '--ty': p.ty,
                        '--rot': p.rot,
                        animationDelay: `${(idx % 4) * 25}ms`,
                    }}
                />
            ))}
        </span>
    )
}
