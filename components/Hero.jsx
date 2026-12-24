'use client'

import React, { useMemo, useState, useEffect, useRef } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useSelector } from 'react-redux'
import {
    ArrowRight,
    ChevronLeft,
    ChevronRight,
    Music,
    Music2,
    Headphones,
    Monitor,
    Lamp,
    Laptop,
    Watch,
    Activity,
    Heart,
    Volume2,
} from 'lucide-react'
import { assets } from '@/assets/assets'
import CategoriesMarquee from './CategoriesMarquee'
import { useCurrency } from '@/lib/features/currency/useCurrency'

const Hero = () => {
    const { formatPrice } = useCurrency()
    const products = useSelector((state) => state.product?.list || [])
    const [activeSlide, setActiveSlide] = useState(0)
    const [isPaused, setIsPaused] = useState(false)
    const [dragOffset, setDragOffset] = useState(0)
    const [isDragging, setIsDragging] = useState(false)
    const dragRef = useRef({ active: false, startX: 0, dx: 0, startTime: 0, moved: false })

    const { minAudioPrice, maxDiscount } = useMemo(() => {
        if (!Array.isArray(products) || products.length === 0) {
            return { minAudioPrice: null, maxDiscount: null }
        }
        const inStock = products.filter(
            (p) =>
                p &&
                p.inStock !== false &&
                String(p.status || '').toUpperCase() !== 'OUT_OF_STOCK' &&
                Number(p.price) > 0
        )

        const audioPrices = inStock
            .filter((p) => {
                const hay = `${p.name || ''} ${p.category?.name || p.category || ''}`.toLowerCase()
                return hay.includes('headphone') || hay.includes('earbud') || hay.includes('audio') || hay.includes('speaker')
            })
            .map((p) => Number(p.price) || 0)
            .filter((v) => v > 0)

        const validDiscounts = inStock
            .map((p) => {
                const pPrice = Number(p.price) || 0
                const pMrp = Number(p.mrp) || 0
                return pMrp > pPrice ? Math.round(((pMrp - pPrice) / pMrp) * 100) : 0
            })
            .filter((d) => d > 0)

        return {
            minAudioPrice: audioPrices.length > 0 ? Math.min(...audioPrices) : null,
            maxDiscount: validDiscounts.length > 0 ? Math.max(...validDiscounts) : null,
        }
    }, [products])

    const slides = useMemo(() => [
        {
            id: 'editorial-audio',
            isCutout: true,
            isDark: true,
            bgClass: 'bg-[#1E2939] text-white',
            blendFrom: 'from-[#1E2939]',
            eyebrow: 'GoCart Audio · Shopkeeper’s Pick',
            titleLine1: 'Sound you’ll',
            titleLine2: 'actually reach for.',
            subtitle: minAudioPrice
                ? `Wireless headphones and earbuds we’d recommend to a friend—starting at ${formatPrice(minAudioPrice)}.`
                : 'Wireless headphones and earbuds we’d recommend to a friend, from verified merchants.',
            ctaLabel: 'Shop Audio',
            ctaHref: '/shop?category=Headphones',
            secondaryLabel: 'Browse Catalog',
            secondaryHref: '/shop',
            image: assets.hero_model_green_headphones,
            alt: 'Listener wearing studio wireless headphones',
            themeType: 'audio',
        },
        {
            id: 'minimal-workspace',
            isCutout: false,
            isDark: false,
            bgClass: 'bg-[var(--gc-paper)] text-[var(--gc-ink)]',
            blendFrom: 'from-[var(--gc-paper)]',
            eyebrow: `Workspace · Free Delivery Above ${formatPrice(499)}`,
            titleLine1: 'A desk setup you’ll',
            titleLine2: 'love sitting at.',
            subtitle: 'Crisp 4K displays, warm lamps, and quiet accessories built for calm, focused days.',
            ctaLabel: 'Explore Setup Gear',
            ctaHref: '/shop?search=monitor',
            secondaryLabel: 'Best Sellers',
            secondaryHref: '/best-selling',
            image: assets.hero_slide_workspace,
            alt: 'Woman at modern wooden desk with 4K monitor and desk lamp',
            themeType: 'workspace',
        },
        {
            id: 'wearables-model',
            isCutout: false,
            isDark: true,
            bgClass: 'bg-[#1E2939] text-white',
            blendFrom: 'from-[#1E2939]',
            eyebrow: maxDiscount ? `Wearables · Up to ${maxDiscount}% Off` : 'Smart Wearables',
            titleLine1: 'Keep track,',
            titleLine2: 'stay light.',
            subtitle: 'Minimalist smartwatches with honest battery life, clear displays, and 7-day easy returns.',
            ctaLabel: 'Explore Watches',
            ctaHref: '/shop?category=Watch',
            secondaryLabel: 'Shop All',
            secondaryHref: '/shop',
            image: assets.hero_slide_women_watch,
            alt: 'Woman showcasing minimalist smartwatch',
            themeType: 'watch',
        },
        {
            id: 'everyday-audio-light',
            isCutout: false,
            isDark: false,
            bgClass: 'bg-[#F0FDF4] dark:bg-[#1E293B] text-[var(--gc-ink)]',
            blendFrom: 'from-[#F0FDF4] dark:from-[#1E293B]',
            eyebrow: 'Everyday Listening',
            titleLine1: 'Better sound.',
            titleLine2: 'Less clutter.',
            subtitle: 'Lightweight wireless audio and daily tech curated from trusted neighbourhood stores.',
            ctaLabel: 'Shop Headphones',
            ctaHref: '/shop?category=Headphones',
            secondaryLabel: 'Top Deals',
            secondaryHref: '/best-selling',
            image: assets.hero_slide_women_audio,
            alt: 'Woman listening to wireless headphones',
            themeType: 'listening',
        },
    ], [minAudioPrice, maxDiscount, formatPrice])

    useEffect(() => {
        if (isPaused || isDragging || slides.length <= 1) return
        const timer = setInterval(() => {
            setActiveSlide((prev) => (prev + 1) % slides.length)
        }, 5600)
        return () => clearInterval(timer)
    }, [isPaused, isDragging, slides.length])

    const goPrev = () => setActiveSlide((prev) => (prev - 1 + slides.length) % slides.length)
    const goNext = () => setActiveSlide((prev) => (prev + 1) % slides.length)

    const handlePointerDown = (e) => {
        if (slides.length <= 1) return
        if (e.button !== undefined && e.button !== 0) return
        if (e.target.closest('a, button')) return
        dragRef.current = { active: true, startX: e.clientX, startY: e.clientY, dx: 0, dy: 0, startTime: performance.now(), moved: false }
        try { e.currentTarget.setPointerCapture?.(e.pointerId) } catch {}
        setIsDragging(true)
        setDragOffset(0)
    }

    const handlePointerMove = (e) => {
        if (!dragRef.current.active) return
        const rawDx = e.clientX - dragRef.current.startX
        const rawDy = e.clientY - dragRef.current.startY
        const dominant = Math.abs(rawDy) > Math.abs(rawDx) ? rawDy : rawDx
        if (Math.abs(dominant) > 5) dragRef.current.moved = true
        const clamped = Math.max(-180, Math.min(180, dominant))
        dragRef.current.dx = clamped
        setDragOffset(clamped)
    }

    const handlePointerEnd = (e) => {
        if (!dragRef.current.active) return
        if (e?.pointerId !== undefined) {
            try { e.currentTarget?.releasePointerCapture?.(e.pointerId) } catch {}
        }
        const finalDelta = dragRef.current.dx
        const elapsed = Math.max(1, performance.now() - dragRef.current.startTime)
        const velocity = Math.abs(finalDelta) / elapsed
        const threshold = velocity > 0.25 ? 24 : 50
        if (finalDelta < -threshold) goNext()
        else if (finalDelta > threshold) goPrev()
        dragRef.current.active = false
        dragRef.current.dx = 0
        setIsDragging(false)
        setDragOffset(0)
    }

    const renderModelIcons = (themeType, isDark) => {
        const badgeStyle = isDark
            ? 'bg-white/15 border-white/25 text-[#22C55E] shadow-[0_10px_26px_rgba(0,0,0,0.32)] transition-all duration-300 group-hover:scale-110 group-hover:border-[#22C55E]/60'
            : 'bg-white/95 dark:bg-[#1E293B]/90 border-[#E5E7EB] dark:border-slate-700 text-[#008236] dark:text-[#22C55E] shadow-[0_10px_26px_rgba(30,41,57,0.12)] transition-all duration-300 group-hover:scale-110 group-hover:border-[#00A63E]/50'
        const secondaryStyle = isDark
            ? 'bg-white/12 border-white/20 text-white shadow-[0_10px_26px_rgba(0,0,0,0.28)] transition-all duration-300 group-hover:scale-110 group-hover:border-white/40'
            : 'bg-white/95 dark:bg-[#1E293B]/90 border-[#E5E7EB] dark:border-slate-700 text-[#1E2939] dark:text-white shadow-[0_10px_26px_rgba(30,41,57,0.10)] transition-all duration-300 group-hover:scale-110 group-hover:border-[#00A63E]/40'

        if (themeType === 'audio') {
            return (
                <>
                    <span
                        className={`hidden sm:flex size-10 items-center justify-center rounded-full border backdrop-blur-md absolute top-14 left-12 z-20 gc-float-orbit ${badgeStyle}`}
                        style={{ '--gc-rot': '-6deg', animationDelay: '0s' }}
                    >
                        <Music size={17} />
                    </span>
                    <span
                        className={`hidden sm:flex size-8 items-center justify-center rounded-full border backdrop-blur-md absolute top-20 right-14 z-20 gc-float-orbit ${secondaryStyle}`}
                        style={{ '--gc-rot': '12deg', animationDelay: '1.2s' }}
                    >
                        <Music2 size={14} />
                    </span>
                    <span
                        className={`hidden sm:flex size-10 items-center justify-center rounded-full border backdrop-blur-md absolute bottom-24 left-10 z-20 gc-float-orbit ${secondaryStyle}`}
                        style={{ '--gc-rot': '6deg', animationDelay: '2.4s' }}
                    >
                        <Headphones size={17} />
                    </span>
                    <div
                        className={`hidden sm:flex items-end gap-1 px-3 py-2 rounded-full border backdrop-blur-md absolute bottom-28 right-12 z-20 gc-float-orbit ${secondaryStyle}`}
                        style={{ '--gc-rot': '-3deg', animationDelay: '0.8s' }}
                    >
                        <span className='w-0.5 h-3 rounded-full bg-[#22C55E] gc-eq-bar' style={{ animationDelay: '0ms' }} />
                        <span className='w-0.5 h-4 rounded-full bg-white gc-eq-bar' style={{ animationDelay: '180ms' }} />
                        <span className='w-0.5 h-3.5 rounded-full bg-[#22C55E] gc-eq-bar' style={{ animationDelay: '340ms' }} />
                        <span className='w-0.5 h-4.5 rounded-full bg-white gc-eq-bar' style={{ animationDelay: '520ms' }} />
                    </div>
                </>
            )
        }

        if (themeType === 'workspace') {
            return (
                <>
                    <span
                        className={`hidden sm:flex size-10 items-center justify-center rounded-full border backdrop-blur-md absolute top-10 left-16 z-20 gc-float-orbit ${badgeStyle}`}
                        style={{ '--gc-rot': '-6deg', animationDelay: '0s' }}
                    >
                        <Monitor size={17} />
                    </span>
                    <span
                        className={`hidden sm:flex size-8 items-center justify-center rounded-full border backdrop-blur-md absolute top-16 right-12 z-20 gc-float-orbit ${secondaryStyle}`}
                        style={{ '--gc-rot': '6deg', animationDelay: '1.4s' }}
                    >
                        <Lamp size={15} />
                    </span>
                    <span
                        className={`hidden sm:flex size-9 items-center justify-center rounded-full border backdrop-blur-md absolute bottom-14 left-14 z-20 gc-float-orbit ${secondaryStyle}`}
                        style={{ '--gc-rot': '3deg', animationDelay: '2.6s' }}
                    >
                        <Laptop size={16} />
                    </span>
                </>
            )
        }

        if (themeType === 'watch') {
            return (
                <>
                    <span
                        className={`hidden sm:flex size-10 items-center justify-center rounded-full border backdrop-blur-md absolute top-12 left-16 z-20 gc-float-orbit ${badgeStyle}`}
                        style={{ '--gc-rot': '-6deg', animationDelay: '0s' }}
                    >
                        <Watch size={17} />
                    </span>
                    <span
                        className={`hidden sm:flex size-8 items-center justify-center rounded-full border backdrop-blur-md absolute top-16 right-12 z-20 gc-float-orbit ${secondaryStyle}`}
                        style={{ '--gc-rot': '12deg', animationDelay: '1.5s' }}
                    >
                        <Activity size={15} />
                    </span>
                    <span
                        className={`hidden sm:flex size-9 items-center justify-center rounded-full border backdrop-blur-md absolute bottom-16 left-16 z-20 gc-float-orbit ${secondaryStyle}`}
                        style={{ '--gc-rot': '6deg', animationDelay: '2.8s' }}
                    >
                        <Heart size={15} />
                    </span>
                </>
            )
        }

        return (
            <>
                <span
                    className={`hidden sm:flex size-10 items-center justify-center rounded-full border backdrop-blur-md absolute top-12 left-16 z-20 gc-float-orbit ${badgeStyle}`}
                    style={{ '--gc-rot': '-6deg', animationDelay: '0s' }}
                >
                    <Headphones size={17} />
                </span>
                <span
                    className={`hidden sm:flex size-8 items-center justify-center rounded-full border backdrop-blur-md absolute top-16 right-12 z-20 gc-float-orbit ${secondaryStyle}`}
                    style={{ '--gc-rot': '6deg', animationDelay: '1.4s' }}
                >
                    <Volume2 size={15} />
                </span>
                <span
                    className={`hidden sm:flex size-9 items-center justify-center rounded-full border backdrop-blur-md absolute bottom-16 left-16 z-20 gc-float-orbit ${secondaryStyle}`}
                    style={{ '--gc-rot': '3deg', animationDelay: '2.6s' }}
                >
                    <Music size={15} />
                </span>
            </>
        )
    }

    return (
        <section className='gc-container pt-3 sm:pt-5'>
            <div
                className='w-full min-w-0 relative rounded-3xl shadow-[var(--gc-shadow-md)] border border-[var(--gc-border)] overflow-hidden group select-none cursor-grab active:cursor-grabbing touch-pan-y bg-[var(--gc-white)]'
                onDragStart={(e) => e.preventDefault()}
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
            >
                <div className='relative min-h-[440px] md:min-h-[450px] lg:min-h-[470px]'>
                    {slides.map((slide, idx) => {
                        const isActive = idx === activeSlide
                        const prevIdx = (activeSlide - 1 + slides.length) % slides.length
                        const isPrev = idx === prevIdx

                        let stackStyle
                        if (isActive) {
                            stackStyle = {
                                transform: isDragging
                                    ? `translate3d(0, ${dragOffset * 0.35}px, 0) scale(${1 - Math.min(0.03, Math.abs(dragOffset) / 4000)})`
                                    : 'translate3d(0, 0, 0) scale(1)',
                                opacity: 1,
                                zIndex: 20,
                            }
                        } else if (isPrev) {
                            stackStyle = {
                                transform: 'translate3d(0, -14%, 0) scale(0.95)',
                                opacity: 0,
                                zIndex: 10,
                            }
                        } else {
                            stackStyle = {
                                transform: 'translate3d(0, 100%, 0) scale(0.98)',
                                opacity: 0,
                                zIndex: 15,
                            }
                        }

                        return (
                            <div
                                key={slide.id}
                                aria-hidden={!isActive}
                                style={stackStyle}
                                className={`absolute inset-0 w-full h-full grid grid-cols-1 md:grid-cols-12 overflow-hidden motion-reduce:transition-none ${
                                    isDragging ? 'transition-none' : 'transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]'
                                } ${isActive ? 'pointer-events-auto' : 'pointer-events-none'} ${slide.bgClass}`}
                            >
                                {/* Uniform Left Copy Panel (Exact Same Grid & Padding Across Every Slide) */}
                                <div className='md:col-span-6 relative z-10 flex flex-col justify-center px-6 sm:px-10 lg:px-14 py-8 sm:py-12 pb-14 md:pb-12 order-2 md:order-1 space-y-5'>
                                    <div className={`inline-flex items-center gap-2 self-start text-[11px] font-semibold uppercase tracking-[0.14em] ${
                                        slide.isDark ? 'text-slate-300' : 'text-[#008236] dark:text-[#22C55E]'
                                    }`}>
                                        <span className='size-2 rounded-full bg-[#00A63E]' aria-hidden='true' />
                                        <span>{slide.eyebrow}</span>
                                    </div>

                                    <h1 className={`font-heading text-4xl sm:text-5xl lg:text-[56px] font-bold leading-[1.0] tracking-[-0.03em] ${
                                        slide.isDark ? 'text-white' : 'text-[var(--gc-ink)]'
                                    }`}>
                                        {slide.titleLine1}
                                        <br />
                                        <span className={slide.isDark ? 'text-[#22C55E]' : 'text-[#008236] dark:text-[#22C55E]'}>
                                            {slide.titleLine2}
                                        </span>
                                    </h1>

                                    <p className={`text-sm sm:text-base max-w-md leading-relaxed ${
                                        slide.isDark ? 'text-slate-300' : 'text-[var(--gc-muted)]'
                                    }`}>
                                        {slide.subtitle}
                                    </p>

                                    <div className='flex items-center gap-3 pt-1 flex-wrap'>
                                        <Link
                                            href={slide.ctaHref}
                                            className='inline-flex items-center gap-2 font-semibold text-sm py-3 px-6 rounded-xl bg-[#00A63E] hover:bg-[#008236] text-white shadow-sm transition-colors'
                                        >
                                            <span>{slide.ctaLabel}</span>
                                            <ArrowRight size={16} />
                                        </Link>
                                        <Link
                                            href={slide.secondaryHref}
                                            className={`inline-flex items-center gap-1.5 border font-semibold text-sm py-3 px-5 rounded-xl transition-colors ${
                                                slide.isDark
                                                    ? 'border-white/20 bg-white/5 hover:bg-white/15 text-white'
                                                    : 'border-[var(--gc-border)] bg-[var(--gc-white)] hover:bg-[var(--gc-surface)] text-[var(--gc-ink)]'
                                            }`}
                                        >
                                            {slide.secondaryLabel}
                                        </Link>
                                    </div>
                                </div>

                                {/* Uniform Right Model Stage with Theme-Matched Icon Elements */}
                                {slide.isCutout ? (
                                    <div className='md:col-span-6 relative flex items-end justify-center min-h-[250px] md:min-h-full pt-4 md:pt-8 px-4 order-1 md:order-2 overflow-hidden pointer-events-none'>
                                        <div
                                            className='absolute bottom-4 size-72 sm:size-88 rounded-full border border-dashed border-[#00A63E]/35 bg-[#00A63E]/10 gc-spin-slow'
                                            aria-hidden='true'
                                        />
                                        {renderModelIcons(slide.themeType, slide.isDark)}
                                        <Image
                                            src={slide.image}
                                            alt={slide.alt}
                                            draggable={false}
                                            priority={idx === 0}
                                            className='relative z-10 max-h-[260px] sm:max-h-[380px] lg:max-h-[440px] w-auto object-contain object-bottom transition-transform duration-700 group-hover:scale-[1.03]'
                                        />
                                    </div>
                                ) : (
                                    <div className='md:col-span-6 relative min-h-[250px] md:min-h-full order-1 md:order-2 overflow-hidden pointer-events-none'>
                                        <Image
                                            src={slide.image}
                                            alt={slide.alt}
                                            fill
                                            draggable={false}
                                            sizes='(max-width: 768px) 100vw, 50vw'
                                            className='object-cover object-center transition-transform duration-700 group-hover:scale-[1.03]'
                                        />
                                        <div className={`hidden md:block absolute inset-y-0 left-0 w-20 bg-gradient-to-r ${slide.blendFrom} to-transparent`} />
                                        {renderModelIcons(slide.themeType, slide.isDark)}
                                    </div>
                                )}
                            </div>
                        )
                    })}
                </div>

                {/* Hover-Only Prev / Next Navigation Buttons (Bottom-Right) */}
                <div className='opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto focus-within:opacity-100 focus-within:pointer-events-auto transition-opacity duration-200 absolute bottom-4 right-6 sm:right-10 lg:right-14 z-30 flex items-center gap-2'>
                    <button
                        type='button'
                        onClick={goPrev}
                        aria-label='Previous slide'
                        className='size-9 rounded-full border border-[var(--gc-border)] bg-white/95 dark:bg-[#1E293B]/95 hover:bg-white dark:hover:bg-[#1E293B] text-[#1E2939] dark:text-white shadow-md flex items-center justify-center transition cursor-pointer'
                    >
                        <ChevronLeft size={18} />
                    </button>
                    <button
                        type='button'
                        onClick={goNext}
                        aria-label='Next slide'
                        className='size-9 rounded-full border border-[var(--gc-border)] bg-white/95 dark:bg-[#1E293B]/95 hover:bg-white dark:hover:bg-[#1E293B] text-[#1E2939] dark:text-white shadow-md flex items-center justify-center transition cursor-pointer'
                    >
                        <ChevronRight size={18} />
                    </button>
                </div>

                {/* Slide Indicator Pills */}
                <div className='absolute bottom-4 left-6 sm:left-10 lg:left-14 z-20 flex items-center gap-1.5'>
                    {slides.map((s, idx) => (
                        <button
                            key={s.id}
                            type='button'
                            onClick={() => setActiveSlide(idx)}
                            aria-label={`Go to slide ${idx + 1}`}
                            className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                                idx === activeSlide
                                    ? 'w-7 bg-[#00A63E]'
                                    : 'w-1.5 bg-slate-400/50 hover:bg-slate-400/80'
                            }`}
                        />
                    ))}
                </div>
            </div>

            <CategoriesMarquee />
        </section>
    )
}

export default Hero
