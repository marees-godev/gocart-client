'use client'

import React, { useState, useEffect, useRef } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, ChevronLeft, ChevronRight, Sparkles } from 'lucide-react'
import { RevealMask, MagneticButton } from './motion'

/**
 * PromoCarouselBanner
 * Photo-matched auto-sliding editorial banner with mouse drag-to-swipe,
 * touch swipe, and Hero-style bottom-right controls.
 */
export default function PromoCarouselBanner({
    slides = [],
    rightStat = null,
    intervalMs = 4800,
    variant = 'editorial',
    className = '',
}) {
    const isBriefing = variant === 'briefing'
    const [activeIdx, setActiveIdx] = useState(0)
    const [isPaused, setIsPaused] = useState(false)
    const [dragOffset, setDragOffset] = useState(0)
    const [isDragging, setIsDragging] = useState(false)
    const dragRef = useRef({ active: false, startX: 0, startTime: 0, moved: false })

    useEffect(() => {
        if (slides.length <= 1 || isPaused || isDragging) return
        const timer = setInterval(() => {
            setActiveIdx((prev) => (prev + 1) % slides.length)
        }, intervalMs)
        return () => clearInterval(timer)
    }, [slides.length, intervalMs, activeIdx, isPaused, isDragging])

    const handlePrev = () => {
        setActiveIdx((prev) => (prev - 1 + slides.length) % slides.length)
    }

    const handleNext = () => {
        setActiveIdx((prev) => (prev + 1) % slides.length)
    }

    // Mouse / Pointer drag-to-swipe handlers
    const handlePointerDown = (e) => {
        if (slides.length <= 1) return
        if (e.button !== undefined && e.button !== 0) return
        if (e.target.closest('a, button')) return
        dragRef.current = {
            active: true,
            startX: e.clientX,
            startTime: performance.now(),
            moved: false,
        }
        e.currentTarget.setPointerCapture?.(e.pointerId)
        setIsDragging(true)
        setDragOffset(0)
    }

    const handlePointerMove = (e) => {
        if (!dragRef.current.active) return
        const dx = e.clientX - dragRef.current.startX
        if (Math.abs(dx) > 6) dragRef.current.moved = true
        setDragOffset(Math.max(-320, Math.min(320, dx)))
    }

    const handlePointerEnd = (e) => {
        if (!dragRef.current.active) return
        if (e?.pointerId !== undefined) {
            try { e.currentTarget?.releasePointerCapture?.(e.pointerId) } catch {}
        }
        const elapsed = Math.max(1, performance.now() - dragRef.current.startTime)
        const velocity = Math.abs(dragOffset) / elapsed
        const threshold = velocity > 0.3 ? 28 : 65

        if (dragOffset < -threshold) {
            handleNext()
        } else if (dragOffset > threshold) {
            handlePrev()
        }

        dragRef.current.active = false
        setIsDragging(false)
        setDragOffset(0)
    }

    if (!slides || slides.length === 0) return null

    const current = slides[activeIdx] || slides[0]
    const defaultBg = isBriefing
        ? 'bg-white text-slate-900 border-slate-200/90 shadow-xs'
        : current.isLight
            ? 'bg-[#f4eee6] text-stone-900 border-stone-200/80'
            : 'bg-gradient-to-r from-[#0f2924] via-[#134e4a] to-[#0f172a] text-white border-teal-500/30'

    const baseMinHeight = isBriefing
        ? 'min-h-[175px] sm:min-h-[190px] rounded-2xl'
        : 'min-h-[250px] sm:min-h-[290px] lg:min-h-[310px] rounded-3xl shadow-lg'

    return (
        <div
            onMouseEnter={() => setIsPaused(true)}
            onMouseLeave={() => {
                setIsPaused(false)
                if (dragRef.current.active) handlePointerEnd()
            }}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerEnd}
            onPointerCancel={handlePointerEnd}
            onClickCapture={(e) => {
                if (dragRef.current.moved) {
                    e.preventDefault()
                    e.stopPropagation()
                    dragRef.current.moved = false
                }
            }}
            className={`relative overflow-hidden border transition-colors duration-500 select-none touch-pan-y ${
                slides.length > 1 ? 'cursor-grab active:cursor-grabbing' : ''
            } ${baseMinHeight} ${current.containerClass || defaultBg} ${className}`}
        >
            {/* Horizontal Sliding Track (matches Hero carousel) */}
            <div
                className={`flex h-full ${
                    isDragging ? 'transition-none' : 'transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]'
                }`}
                style={{
                    transform: `translate3d(calc(-${activeIdx * 100}% + ${dragOffset}px), 0, 0)`,
                }}
            >
                {slides.map((slide, idx) => {
                    const isActive = idx === activeIdx
                    const isLight = Boolean(slide.isLight)
                    const stat = slide.rightStat || rightStat

                    return (
                        <div
                            key={slide.id || idx}
                            aria-hidden={!isActive}
                            className={`relative w-full shrink-0 ${baseMinHeight} border-0 rounded-none overflow-hidden`}
                        >
                            {!slide.image && !isBriefing && (
                                <div
                                    className="absolute inset-0 pointer-events-none opacity-60"
                                    style={{
                                        background: isLight
                                            ? 'radial-gradient(circle at 85% 25%, rgba(16,185,129,0.12) 0%, transparent 50%)'
                                            : 'radial-gradient(circle at 82% 30%, rgba(52,211,153,0.18) 0%, transparent 52%), radial-gradient(circle at 18% 85%, rgba(251,191,36,0.10) 0%, transparent 45%)',
                                    }}
                                />
                            )}

                            {slide.image && (
                                <div
                                    className={`hidden sm:block absolute right-0 top-0 bottom-0 overflow-hidden pointer-events-none ${
                                        slide.naturalFit ? 'h-full aspect-[16/9]' : (slide.imageContainerClass || 'sm:w-[56%] lg:w-[52%]')
                                    }`}
                                    style={{
                                        maskImage: slide.fadeMask || 'linear-gradient(to right, transparent 0%, black 42%)',
                                        WebkitMaskImage: slide.fadeMask || 'linear-gradient(to right, transparent 0%, black 42%)',
                                    }}
                                >
                                    <Image
                                        src={slide.image}
                                        alt={slide.alt || slide.title || 'Featured Collection'}
                                        fill
                                        priority={idx === 0}
                                        draggable={false}
                                        sizes="(max-width: 1280px) 55vw, 760px"
                                        className={slide.imageClass || 'object-cover object-[center_20%]'}
                                    />
                                </div>
                            )}

                            <div className={`relative z-10 h-full ${
                                isBriefing
                                    ? 'grid grid-cols-1 lg:grid-cols-12 items-center gap-4 lg:gap-5 px-6 sm:px-10 pt-5 pb-12'
                                    : 'flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-6 sm:px-12 pt-7 pb-14'
                            }`}>
                                <div className={`${isBriefing ? (slide.chart ? 'lg:col-span-5' : 'lg:col-span-8') : 'max-w-xl lg:max-w-2xl'} space-y-2 sm:space-y-2.5`}>
                                    <div className="flex items-center gap-2 flex-wrap">
                                        {slide.badge && (
                                            <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[11px] font-bold uppercase tracking-wider ${
                                                slide.badgeClass || (isLight || isBriefing
                                                    ? 'bg-emerald-700/10 border-emerald-700/20 text-emerald-900'
                                                    : 'bg-white/15 border-white/25 text-emerald-200')
                                            }`}>
                                                {isBriefing ? (
                                                    <span className={`size-1.5 rounded-full ${slide.dotClass || 'bg-emerald-500'}`} />
                                                ) : (
                                                    <Sparkles size={11} />
                                                )}
                                                {slide.badge}
                                            </span>
                                        )}
                                        {!isBriefing && stat && (
                                            <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[11px] font-bold ${
                                                isLight
                                                    ? 'bg-white/80 border-stone-300/80 text-stone-800'
                                                    : 'bg-white/10 border-white/20 text-amber-300'
                                            }`}>
                                                <span className="opacity-75 font-semibold">{stat.label}:</span>
                                                <span className="tabular-nums font-extrabold">{stat.value}</span>
                                            </span>
                                        )}
                                    </div>

                                    <RevealMask key={`pcb-${slide.id || idx}-${isActive ? 'on' : 'off'}`}>
                                        <h2 className={`${isBriefing ? 'text-lg sm:text-xl' : 'text-2xl sm:text-4xl'} font-extrabold tracking-tight leading-[1.12] ${isLight || isBriefing ? 'text-slate-900' : 'text-white'}`}>
                                            {slide.title}
                                        </h2>
                                        {slide.subtitle && (
                                            <p className={`text-xs sm:text-sm line-clamp-2 max-w-lg mt-1.5 ${isLight || isBriefing ? 'text-slate-600' : 'text-slate-200/90'}`}>
                                                {slide.subtitle}
                                            </p>
                                        )}
                                    </RevealMask>

                                    {slide.ctaHref && slide.ctaLabel && (
                                        <div className="pt-1">
                                            <MagneticButton
                                                as={Link}
                                                href={slide.ctaHref}
                                                className={`inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-bold shadow-sm ${
                                                    slide.ctaClass || (isBriefing
                                                        ? 'bg-slate-900 hover:bg-emerald-700 text-white shadow-2xs'
                                                        : isLight
                                                            ? 'bg-stone-900 hover:bg-emerald-700 text-white'
                                                            : 'bg-amber-400 hover:bg-amber-300 text-slate-950')
                                                }`}
                                            >
                                                {slide.ctaLabel} <ArrowRight size={14} />
                                            </MagneticButton>
                                        </div>
                                    )}
                                </div>

                                {/* Optional Middle Data Visualization Panel (briefing variant) */}
                                {isBriefing && slide.chart && (
                                    <div className="hidden lg:flex lg:col-span-4 flex-col justify-center rounded-xl bg-slate-50/95 border border-slate-200/80 px-4 py-3">
                                        <div className="flex items-center justify-between mb-2">
                                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                                {slide.chart.title}
                                            </span>
                                            {slide.chart.caption && (
                                                <span className="text-[10px] font-semibold text-slate-500 tabular-nums">
                                                    {slide.chart.caption}
                                                </span>
                                            )}
                                        </div>

                                        {slide.chart.type === 'bars' && (
                                            <div className="flex items-end justify-between gap-2 h-16 pt-1">
                                                {(slide.chart.items || []).map((bar, bIdx) => (
                                                    <div key={bIdx} className="flex-1 flex flex-col items-center gap-1 min-w-0">
                                                        <span className="text-[10px] font-bold text-slate-700 tabular-nums leading-none">
                                                            {bar.displayValue ?? bar.value}
                                                        </span>
                                                        <div className="w-full h-9 bg-slate-200/70 rounded-md flex items-end overflow-hidden">
                                                            <div
                                                                className={`w-full rounded-md transition-all duration-500 ${bar.colorClass || 'bg-emerald-500'}`}
                                                                style={{ height: `${Math.max(12, Math.min(100, bar.percent || 0))}%` }}
                                                            />
                                                        </div>
                                                        <span className="text-[9px] font-semibold text-slate-500 truncate max-w-full leading-none">
                                                            {bar.label}
                                                        </span>
                                                    </div>
                                                ))}
                                            </div>
                                        )}

                                        {slide.chart.type === 'progress' && (
                                            <div className="space-y-1.5">
                                                {(slide.chart.items || []).map((row, rIdx) => (
                                                    <div key={rIdx} className="space-y-0.5">
                                                        <div className="flex items-center justify-between text-[10px] font-semibold">
                                                            <span className="text-slate-700 truncate max-w-[160px]">{row.label}</span>
                                                            <span className={`tabular-nums font-bold ${row.textClass || 'text-slate-700'}`}>
                                                                {row.displayValue}
                                                            </span>
                                                        </div>
                                                        <div className="h-1.5 w-full rounded-full bg-slate-200/80 overflow-hidden">
                                                            <div
                                                                className={`h-full rounded-full transition-all duration-500 ${row.colorClass || 'bg-emerald-500'}`}
                                                                style={{ width: `${Math.max(6, Math.min(100, row.percent || 0))}%` }}
                                                            />
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                )}

                                {Array.isArray(slide.metrics) && slide.metrics.length > 0 && (
                                    <div className={`${isBriefing ? 'lg:col-span-3 justify-self-end' : ''} hidden md:grid ${
                                        isBriefing ? 'grid-cols-3 lg:grid-cols-2 xl:grid-cols-3' : 'grid-cols-3'
                                    } gap-2 border rounded-xl p-2.5 shrink-0 ${
                                        isBriefing
                                            ? 'bg-slate-50/90 border-slate-200/80 text-slate-900'
                                            : isLight
                                                ? 'bg-white/80 backdrop-blur-md border-stone-200 text-stone-900'
                                                : 'bg-white/10 backdrop-blur-md border-white/15 text-white'
                                    }`}>
                                        {slide.metrics.slice(0, 3).map((metric, mIdx) => (
                                            <div
                                                key={mIdx}
                                                className={`px-2.5 py-1.5 rounded-lg ${
                                                    isBriefing
                                                        ? 'bg-white border border-slate-200/70'
                                                        : isLight
                                                            ? 'bg-stone-100/80'
                                                            : 'bg-black/20'
                                                }`}
                                            >
                                                <p className={`text-[10px] uppercase tracking-wider font-semibold whitespace-nowrap ${
                                                    isBriefing
                                                        ? 'text-slate-500'
                                                        : isLight
                                                            ? 'text-emerald-700'
                                                            : 'text-emerald-200/80'
                                                }`}>
                                                    {metric.label}
                                                </p>
                                                <p className={`mt-0.5 text-sm sm:text-base font-extrabold tabular-nums whitespace-nowrap ${metric.valueClass || ''}`}>
                                                    {metric.value}
                                                </p>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    )
                })}
            </div>

            {/* Bottom-Right Prev/Next Controls (Hero-style, clear of content) */}
            {slides.length > 1 && (
                <>
                    <div className="absolute bottom-4 right-6 sm:right-12 z-20 flex items-center gap-2">
                        <button
                            type="button"
                            onClick={handlePrev}
                            aria-label="Previous slide"
                            className={`size-9 rounded-full border flex items-center justify-center motion-press cursor-pointer backdrop-blur-md ${
                                current.isLight || isBriefing
                                    ? 'bg-white/90 hover:bg-white border-stone-300 text-stone-800 shadow-sm'
                                    : 'bg-black/45 hover:bg-black/70 border-white/25 text-white'
                            }`}
                        >
                            <ChevronLeft size={18} />
                        </button>
                        <button
                            type="button"
                            onClick={handleNext}
                            aria-label="Next slide"
                            className={`size-9 rounded-full border flex items-center justify-center motion-press cursor-pointer backdrop-blur-md ${
                                current.isLight || isBriefing
                                    ? 'bg-white/90 hover:bg-white border-stone-300 text-stone-800 shadow-sm'
                                    : 'bg-black/45 hover:bg-black/70 border-white/25 text-white'
                            }`}
                        >
                            <ChevronRight size={18} />
                        </button>
                    </div>

                    {/* Bottom-Left Slide Indicator Pills (Hero-style) */}
                    <div className="absolute bottom-5 left-6 sm:left-12 z-20 flex items-center gap-2">
                        {slides.map((_, idx) => (
                            <button
                                key={idx}
                                type="button"
                                onClick={() => setActiveIdx(idx)}
                                aria-label={`Slide ${idx + 1}`}
                                className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                                    idx === activeIdx
                                        ? (current.isLight || isBriefing ? 'w-8 bg-stone-900' : 'w-8 bg-amber-400')
                                        : (current.isLight || isBriefing ? 'w-2 bg-stone-900/25 hover:bg-stone-900/50' : 'w-2 bg-white/35 hover:bg-white/60')
                                }`}
                            />
                        ))}
                    </div>
                </>
            )}
        </div>
    )
}
