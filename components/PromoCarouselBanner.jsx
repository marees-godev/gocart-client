'use client'

import React, { useState, useEffect } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, ChevronLeft, ChevronRight, Sparkles } from 'lucide-react'

/**
 * PromoCarouselBanner
 * Compact, photo-matched auto-sliding editorial banner for catalog,
 * best-selling, merchant, and delivery dashboards.
 */
export default function PromoCarouselBanner({
    slides = [],
    rightStat = null,
    intervalMs = 4200,
    variant = 'editorial',
    className = '',
}) {
    const isBriefing = variant === 'briefing'
    const [activeIdx, setActiveIdx] = useState(0)

    useEffect(() => {
        if (slides.length <= 1) return
        const timer = setInterval(() => {
            setActiveIdx((prev) => (prev + 1) % slides.length)
        }, intervalMs)
        return () => clearInterval(timer)
    }, [slides.length, intervalMs, activeIdx])

    const handlePrev = () => {
        setActiveIdx((prev) => (prev - 1 + slides.length) % slides.length)
    }

    const handleNext = () => {
        setActiveIdx((prev) => (prev + 1) % slides.length)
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
        : 'min-h-[225px] sm:min-h-[260px] lg:min-h-[280px] rounded-3xl shadow-lg'

    return (
        <div
            className={`relative overflow-hidden border transition-colors duration-500 ${baseMinHeight} ${current.containerClass || defaultBg} ${className}`}
        >
            {slides.map((slide, idx) => {
                const isActive = idx === activeIdx
                const isLight = Boolean(slide.isLight)
                const offset = idx - activeIdx
                const slideTransform = isActive
                    ? 'opacity-100 translate-x-0 z-10'
                    : offset < 0
                        ? 'opacity-0 -translate-x-8 z-0 pointer-events-none'
                        : 'opacity-0 translate-x-8 z-0 pointer-events-none'

                return (
                    <div
                        key={slide.id || idx}
                        aria-hidden={!isActive}
                        className={`absolute inset-0 transition-all duration-700 ease-out ${slideTransform}`}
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
                            slide.naturalFit ? (
                                <div
                                    className="hidden sm:block absolute right-0 top-0 bottom-0 h-full aspect-[16/9] overflow-hidden pointer-events-none"
                                    style={{
                                        maskImage: slide.fadeMask || 'linear-gradient(to right, transparent 0%, black 34%)',
                                        WebkitMaskImage: slide.fadeMask || 'linear-gradient(to right, transparent 0%, black 34%)',
                                    }}
                                >
                                    <Image
                                        src={slide.image}
                                        alt={slide.alt || slide.title || 'Featured Collection'}
                                        fill
                                        priority={idx === 0}
                                        sizes="(max-width: 1280px) 55vw, 620px"
                                        className={`object-cover object-center ${slide.imageClass || ''}`}
                                    />
                                </div>
                            ) : (
                                <div
                                    className={`hidden sm:block absolute right-0 top-0 bottom-0 overflow-hidden pointer-events-none ${slide.imageContainerClass || 'sm:w-[54%] lg:w-[50%]'}`}
                                    style={{
                                        maskImage: slide.fadeMask || 'linear-gradient(to right, transparent 0%, black 22%)',
                                        WebkitMaskImage: slide.fadeMask || 'linear-gradient(to right, transparent 0%, black 22%)',
                                    }}
                                >
                                    <Image
                                        src={slide.image}
                                        alt={slide.alt || slide.title || 'Featured Collection'}
                                        fill
                                        priority={idx === 0}
                                        sizes="(max-width: 1280px) 55vw, 760px"
                                        className={slide.imageClass || 'object-cover object-[center_20%]'}
                                    />
                                </div>
                            )
                        )}

                        <div className={`relative z-10 h-full ${
                            isBriefing
                                ? `grid grid-cols-1 lg:grid-cols-12 items-center gap-4 lg:gap-5 ${slides.length > 1 ? 'pl-11 pr-11 sm:pl-14 sm:pr-14 pt-4 pb-8 sm:pb-7' : 'px-5 sm:px-7 py-4'}`
                                : `flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${slides.length > 1 ? 'pl-12 pr-12 sm:pl-16 sm:pr-16 pt-6 pb-10 sm:pb-9' : 'px-6 sm:px-10 pt-6 pb-6'}`
                        }`}>
                            <div className={`${isBriefing ? (slide.chart ? 'lg:col-span-5' : 'lg:col-span-8') : 'max-w-xl lg:max-w-2xl'} space-y-1.5 sm:space-y-2`}>
                                {slide.badge && (
                                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-bold uppercase tracking-wider ${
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
                                <h2 className={`${isBriefing ? 'text-lg sm:text-xl' : 'text-2xl sm:text-3xl'} font-extrabold tracking-tight leading-tight ${isLight || isBriefing ? 'text-slate-900' : 'text-white'}`}>
                                    {slide.title}
                                </h2>
                                {slide.subtitle && (
                                    <p className={`text-xs sm:text-sm line-clamp-2 max-w-xl ${isLight || isBriefing ? 'text-slate-600' : 'text-slate-200/90'}`}>
                                        {slide.subtitle}
                                    </p>
                                )}
                                {slide.ctaHref && slide.ctaLabel && (
                                    <div className="pt-0.5">
                                        <Link
                                            href={slide.ctaHref}
                                            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all active:scale-95 ${
                                                slide.ctaClass || (isBriefing
                                                    ? 'bg-slate-900 hover:bg-emerald-700 text-white shadow-2xs'
                                                    : isLight
                                                        ? 'bg-stone-900 hover:bg-emerald-700 text-white shadow-sm'
                                                        : 'bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-sm')
                                            }`}
                                        >
                                            {slide.ctaLabel} <ArrowRight size={13} />
                                        </Link>
                                    </div>
                                )}
                            </div>

                            {/* Optional Middle Data Visualization Panel (fills middle on desktop) */}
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

                            {Array.isArray(slide.metrics) && slide.metrics.length > 0 ? (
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
                            ) : (slide.rightStat || rightStat) && (
                                <div className={`hidden md:flex items-center gap-3 backdrop-blur-md border rounded-2xl px-5 py-3.5 shrink-0 ${
                                    isLight
                                        ? 'bg-white/80 border-stone-200 text-stone-900'
                                        : 'bg-white/10 border-white/15 text-white'
                                }`}>
                                    <div>
                                        <p className={`text-[10px] uppercase tracking-wider font-semibold ${isLight ? 'text-emerald-700' : 'text-emerald-300'}`}>
                                            {(slide.rightStat || rightStat).label}
                                        </p>
                                        <p className="text-2xl font-extrabold tabular-nums">
                                            {(slide.rightStat || rightStat).value}
                                        </p>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                )
            })}

            {slides.length > 1 && (
                <>
                    <button
                        type="button"
                        onClick={handlePrev}
                        aria-label="Previous slide"
                        className={`absolute left-3 top-1/2 -translate-y-1/2 z-20 flex h-8 w-8 items-center justify-center rounded-full border backdrop-blur-md transition-all cursor-pointer active:scale-95 ${
                            current.isLight
                                ? 'bg-white/80 hover:bg-white border-stone-300/80 text-stone-800 shadow-xs'
                                : 'bg-black/30 hover:bg-black/50 border-white/20 text-white'
                        }`}
                    >
                        <ChevronLeft size={16} />
                    </button>
                    <button
                        type="button"
                        onClick={handleNext}
                        aria-label="Next slide"
                        className={`absolute right-3 top-1/2 -translate-y-1/2 z-20 flex h-8 w-8 items-center justify-center rounded-full border backdrop-blur-md transition-all cursor-pointer active:scale-95 ${
                            current.isLight
                                ? 'bg-white/80 hover:bg-white border-stone-300/80 text-stone-800 shadow-xs'
                                : 'bg-black/30 hover:bg-black/50 border-white/20 text-white'
                        }`}
                    >
                        <ChevronRight size={16} />
                    </button>
                    <div className="absolute bottom-3.5 left-12 sm:left-16 z-20 flex items-center gap-1.5">
                        {slides.map((_, idx) => (
                            <button
                                key={idx}
                                type="button"
                                onClick={() => setActiveIdx(idx)}
                                aria-label={`Slide ${idx + 1}`}
                                className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                                    idx === activeIdx
                                        ? (current.isLight ? 'w-6 bg-stone-900' : 'w-6 bg-amber-400')
                                        : (current.isLight ? 'w-1.5 bg-stone-900/25 hover:bg-stone-900/50' : 'w-1.5 bg-white/35 hover:bg-white/60')
                                }`}
                            />
                        ))}
                    </div>
                </>
            )}
        </div>
    )
}
