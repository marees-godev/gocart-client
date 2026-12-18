'use client'

import React, { useState, useEffect, useRef, useCallback } from 'react'

/**
 * 4-Stage Role-Switching Choreography:
 * 1. 0–250ms: Champagne spotlight + thin highlight glide to selected role
 * 2. 100–300ms: Old heading & description fade out upward
 * 3. 200–450ms: New heading & description enter from below
 * 4. 250–500ms: Form CTA & supporting text transition
 * Shared easing: cubic-bezier(0.22, 1, 0.36, 1)
 */
export function useRoleChoreography(activeRole) {
    const [displayedRole, setDisplayedRole] = useState(activeRole)
    const [phase, setPhase] = useState('idle') // 'idle' | 'exiting' | 'entering'
    const timersRef = useRef([])
    const prevRoleRef = useRef(activeRole)

    const clearTimers = useCallback(() => {
        timersRef.current.forEach((id) => clearTimeout(id))
        timersRef.current = []
    }, [])

    useEffect(() => {
        if (activeRole === prevRoleRef.current) return
        prevRoleRef.current = activeRole
        clearTimers()

        const reducedMotion =
            typeof window !== 'undefined' &&
            window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

        if (reducedMotion) {
            setDisplayedRole(activeRole)
            setPhase('idle')
            return
        }

        // Stage 2: Content exit (starts at ~80ms, fades out upward by ~240ms)
        const tExit = setTimeout(() => {
            setPhase('exiting')
        }, 60)

        // Stage 3 & 4: Swap content & enter from below (200–450ms content, 250–500ms CTA)
        const tEnter = setTimeout(() => {
            setDisplayedRole(activeRole)
            setPhase('entering')
        }, 210)

        const tDone = setTimeout(() => {
            setPhase('idle')
        }, 510)

        timersRef.current = [tExit, tEnter, tDone]

        return clearTimers
    }, [activeRole, clearTimers])

    useEffect(() => clearTimers, [clearTimers])

    return { displayedRole, phase }
}

export function getRoleContentMotionClass(phase) {
    const base = 'transition-all duration-250 ease-[cubic-bezier(0.22,1,0.36,1)]'
    if (phase === 'exiting') return `${base} opacity-0 -translate-y-2`
    if (phase === 'entering') return 'role-content-enter'
    return `${base} opacity-100 translate-y-0`
}

export function getRoleCtaMotionClass(phase) {
    const base = 'transition-all duration-250 ease-[cubic-bezier(0.22,1,0.36,1)]'
    if (phase === 'exiting') return `${base} opacity-0 translate-y-1`
    if (phase === 'entering') return 'role-cta-enter'
    return `${base} opacity-100 translate-y-0`
}

/**
 * Sliding Champagne Spotlight Role Tabs with thin active underline highlight.
 */
export function RoleSpotlightTabs({
    items = [],
    activeId,
    onChange,
    className = '',
}) {
    const containerRef = useRef(null)
    const itemRefs = useRef({})
    const [indicator, setIndicator] = useState({ left: 0, width: 0, top: 0, height: 0, ready: false })

    const measure = useCallback(() => {
        const activeEl = itemRefs.current[activeId]
        if (!activeEl) return
        setIndicator({
            left: activeEl.offsetLeft,
            width: activeEl.offsetWidth,
            top: activeEl.offsetTop,
            height: activeEl.offsetHeight,
            ready: true,
        })
    }, [activeId])

    useEffect(() => {
        measure()
        if (typeof window === 'undefined') return
        window.addEventListener('resize', measure)
        return () => window.removeEventListener('resize', measure)
    }, [measure, items])

    return (
        <div
            ref={containerRef}
            role="tablist"
            aria-label="Choose account role"
            className={`relative flex items-center p-1 rounded-xl bg-[#F3F0EA] dark:bg-[#2C2A26] border border-[#E4DFD6] dark:border-[#393630] gap-1 ${className}`}
        >
            {/* Sliding Subtle Champagne Spotlight Pill (0–250ms) */}
            <span
                aria-hidden="true"
                className="absolute rounded-lg bg-[#9A7D52]/14 dark:bg-[#B49A70]/16 border border-[#9A7D52]/35 dark:border-[#B49A70]/45 pointer-events-none transition-all duration-250 ease-[cubic-bezier(0.22,1,0.36,1)]"
                style={{
                    opacity: indicator.ready ? 1 : 0,
                    left: indicator.left,
                    width: indicator.width,
                    top: indicator.top,
                    height: indicator.height,
                }}
            />

            {/* Thin Champagne Highlight Following Active Selection */}
            <span
                aria-hidden="true"
                className="absolute bottom-0 h-[2px] rounded-full bg-[#9A7D52] dark:bg-[#B49A70] pointer-events-none transition-all duration-250 ease-[cubic-bezier(0.22,1,0.36,1)]"
                style={{
                    opacity: indicator.ready ? 1 : 0,
                    left: indicator.left + Math.min(14, indicator.width * 0.2),
                    width: Math.max(0, indicator.width - Math.min(28, indicator.width * 0.4)),
                }}
            />

            {items.map((item) => {
                const isActive = item.id === activeId
                const Icon = item.icon
                return (
                    <button
                        key={item.id}
                        ref={(el) => {
                            if (el) itemRefs.current[item.id] = el
                        }}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        onClick={() => onChange?.(item.id)}
                        className={`relative z-10 flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg text-xs whitespace-nowrap transition-colors duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer ${
                            isActive
                                ? 'text-[#1C1B19] dark:text-[#F0EEE9] font-semibold'
                                : 'text-[#66625B] dark:text-[#B8B4AB] hover:text-[#1C1B19] dark:hover:text-[#F0EEE9] font-medium'
                        }`}
                    >
                        {Icon && (
                            <Icon
                                size={14}
                                className={`shrink-0 transition-all duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                                    isActive ? 'scale-110 text-[#9A7D52] dark:text-[#B49A70]' : 'scale-100'
                                }`}
                            />
                        )}
                        <span>{item.label}</span>
                    </button>
                )
            })}
        </div>
    )
}
