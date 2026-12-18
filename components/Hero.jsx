'use client'

import React, { useMemo, useState, useEffect, useRef } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useSelector } from 'react-redux'
import { ArrowRight, ChevronLeft, ChevronRight, Sparkles } from 'lucide-react'
import { assets } from '@/assets/assets'
import CategoriesMarquee from './CategoriesMarquee'
import { useCurrency } from '@/lib/features/currency/useCurrency'
import { RevealMask, MagneticButton } from './motion'

const Hero = () => {
    const { formatPrice } = useCurrency()
    const products = useSelector((state) => state.product?.list || [])
    const [activeSlide, setActiveSlide] = useState(0)
    const [isPaused, setIsPaused] = useState(false)
    const [dragOffset, setDragOffset] = useState(0)
    const [isDragging, setIsDragging] = useState(false)
    const dragRef = useRef({ active: false, startX: 0, startTime: 0 })

    // Real dynamic catalog pricing & discounts derived from verified products
    const { minPrice, maxDiscount } = useMemo(() => {
        if (!Array.isArray(products) || products.length === 0) {
            return { minPrice: null, maxDiscount: null }
        }

        const validPrices = products
            .map(p => typeof p.price === 'number' ? p.price : parseFloat(p.price) || 0)
            .filter(p => p > 0)

        const minP = validPrices.length > 0 ? Math.min(...validPrices) : null

        const validDiscounts = products.map(p => {
            const pPrice = typeof p.price === 'number' ? p.price : parseFloat(p.price) || 0
            const pMrp = typeof p.mrp === 'number' ? p.mrp : parseFloat(p.mrp) || 0
            return pMrp > pPrice ? Math.round(((pMrp - pPrice) / pMrp) * 100) : 0
        }).filter(d => d > 0)

        const maxD = validDiscounts.length > 0 ? Math.max(...validDiscounts) : null

        return { minPrice: minP, maxDiscount: maxD }
    }, [products])

    const slides = useMemo(() => [
        {
            id: 'clothing',
            badge: 'New Apparel Drop',
            titleTop: 'Everyday Streetwear.',
            titleAccent: 'Effortless Fit.',
            subtitle: 'Breathable cotton tees, crewneck essentials, and tailored everyday layers built for comfort.',
            ctaLabel: 'Shop Clothing',
            ctaHref: '/shop?search=shirt',
            secondaryLabel: 'Best Sellers',
            secondaryHref: '/best-selling',
            image: assets.hero_slide_clothing,
            alt: 'Woman wearing sage-green crewneck sweatshirt',
            priceTag: `From ${minPrice !== null ? formatPrice(minPrice) : formatPrice(25)}`,
            isLight: true,
            containerBg: 'bg-[#f3f1ed]',
            scrimClass: 'from-[#f3f1ed] via-[#f3f1ed]/85 via-38% to-transparent',
            accentText: 'text-[#9A7D52]',
            badgeClass: 'bg-[#9A7D52]/10 text-[#1C1B19] border-[#9A7D52]/25',
            tagClass: 'bg-[#FAF8F4]/85 text-[#66625B] border-[#E4DFD6]',
            primaryBtn: 'bg-[#1C1B19] hover:bg-[#33312D] text-[#FAF8F4] shadow-black/15',
            secondaryBtn: 'bg-[#FAF8F4]/85 hover:bg-white text-[#1C1B19] border-[#E4DFD6]',
        },
        {
            id: 'workspace',
            badge: 'Workspace & Home',
            titleTop: '4K Displays &',
            titleAccent: 'Modern Desks.',
            subtitle: 'Ultra-sharp monitors, minimalist lamps, and ergonomic gear to elevate your home setup.',
            ctaLabel: 'Explore Setup Gear',
            ctaHref: '/shop?search=monitor',
            secondaryLabel: 'Browse All',
            secondaryHref: '/shop',
            image: assets.hero_slide_workspace,
            alt: 'Woman at modern wooden desk with 4K monitor and minimalist lamp',
            priceTag: maxDiscount ? `Save up to ${maxDiscount}%` : 'Verified Authentic',
            isLight: true,
            containerBg: 'bg-[#f5f0e8]',
            scrimClass: 'from-[#f5f0e8] via-[#f5f0e8]/85 via-38% to-transparent',
            accentText: 'text-[#9A7D52]',
            badgeClass: 'bg-[#9A7D52]/10 text-[#1C1B19] border-[#9A7D52]/25',
            tagClass: 'bg-[#FAF8F4]/85 text-[#66625B] border-[#E4DFD6]',
            primaryBtn: 'bg-[#1C1B19] hover:bg-[#9A7D52] text-[#FAF8F4] shadow-black/15',
            secondaryBtn: 'bg-[#FAF8F4]/85 hover:bg-white text-[#1C1B19] border-[#E4DFD6]',
        },
        {
            id: 'audio',
            badge: maxDiscount ? `Up to ${maxDiscount}% Off` : 'Studio Audio',
            titleTop: 'Pure Studio Sound.',
            titleAccent: 'Everyday Comfort.',
            subtitle: 'Wireless headphones and acoustic gear crafted for crystal-clear focus.',
            ctaLabel: 'Shop Audio',
            ctaHref: '/shop?category=Headphones',
            secondaryLabel: 'Best Sellers',
            secondaryHref: '/best-selling',
            image: assets.hero_slide_women_audio,
            alt: 'Woman wearing studio wireless headphones',
            priceTag: 'Same-Day Dispatch',
            isLight: true,
            containerBg: 'bg-[#e7dfd3]',
            scrimClass: 'from-[#e7dfd3] via-[#e7dfd3]/85 via-38% to-transparent',
            accentText: 'text-[#9A7D52]',
            badgeClass: 'bg-[#1C1B19]/10 text-[#1C1B19] border-[#1C1B19]/15',
            tagClass: 'bg-[#FAF8F4]/80 text-[#1C1B19] border-[#E4DFD6]',
            primaryBtn: 'bg-[#1C1B19] hover:bg-[#9A7D52] text-[#FAF8F4] shadow-black/15',
            secondaryBtn: 'bg-[#FAF8F4]/80 hover:bg-white text-[#1C1B19] border-[#E4DFD6]',
        },
        {
            id: 'lifestyle',
            badge: `Free Delivery Above ${formatPrice(499)}`,
            titleTop: 'Designed for',
            titleAccent: 'Modern Living.',
            subtitle: 'Curated smartphones, earbuds, and daily essentials from verified merchants.',
            ctaLabel: 'Shop Catalog',
            ctaHref: '/shop',
            secondaryLabel: 'Top Deals',
            secondaryHref: '/best-selling',
            image: assets.hero_slide_women_lifestyle,
            alt: 'Woman holding smartphone and wireless earbuds case',
            priceTag: '7-Day Easy Returns',
            isLight: true,
            containerBg: 'bg-[#f4eee6]',
            scrimClass: 'from-[#f4eee6] via-[#f4eee6]/85 via-38% to-transparent',
            accentText: 'text-[#9A7D52]',
            badgeClass: 'bg-[#9A7D52]/10 text-[#1C1B19] border-[#9A7D52]/25',
            tagClass: 'bg-[#FAF8F4]/85 text-[#66625B] border-[#E4DFD6]',
            primaryBtn: 'bg-[#1C1B19] hover:bg-[#33312D] text-[#FAF8F4] shadow-black/15',
            secondaryBtn: 'bg-[#FAF8F4]/85 hover:bg-white text-[#1C1B19] border-[#E4DFD6]',
        },
        {
            id: 'watch',
            badge: 'Smart Wearables',
            titleTop: 'Effortless Style.',
            titleAccent: 'Smart Precision.',
            subtitle: 'Minimalist smartwatches built to track every move and elevate your look.',
            ctaLabel: 'Explore Watches',
            ctaHref: '/shop?category=Watch',
            secondaryLabel: 'Browse All',
            secondaryHref: '/shop',
            image: assets.hero_slide_women_watch,
            alt: 'Woman showcasing minimalist smartwatch',
            priceTag: 'Verified Merchants',
            isLight: false,
            containerBg: 'bg-[#22211F]',
            scrimClass: 'from-[#171716] via-[#171716]/82 via-38% to-transparent',
            accentText: 'text-[#B49A70]',
            badgeClass: 'bg-[#B49A70]/15 text-[#F0EEE9] border-[#B49A70]/35',
            tagClass: 'bg-[#2C2A26]/80 text-[#B8B4AB] border-[#393630]',
            primaryBtn: 'bg-[#B49A70] hover:bg-[#c4aa80] text-[#171716] shadow-black/30',
            secondaryBtn: 'bg-[#2C2A26]/80 hover:bg-[#2C2A26] text-[#F0EEE9] border-[#393630]',
        },
        {
            id: 'men-tech',
            badge: 'Trending Tech',
            titleTop: 'Next-Level Gear.',
            titleAccent: 'Zero Compromise.',
            subtitle: 'Sleek wireless audio and smart accessories ready for work or travel.',
            ctaLabel: 'Discover Tech',
            ctaHref: '/shop?category=Earbuds',
            secondaryLabel: 'Best Sellers',
            secondaryHref: '/best-selling',
            image: assets.hero_slide_men_tech,
            alt: 'Man wearing wireless earbuds and smartwatch',
            priceTag: maxDiscount ? `Up to ${maxDiscount}% Off` : 'Fast Shipping',
            isLight: false,
            containerBg: 'bg-[#22211F]',
            scrimClass: 'from-[#171716] via-[#171716]/82 via-38% to-transparent',
            accentText: 'text-[#B49A70]',
            badgeClass: 'bg-[#B49A70]/15 text-[#F0EEE9] border-[#B49A70]/35',
            tagClass: 'bg-[#2C2A26]/80 text-[#B8B4AB] border-[#393630]',
            primaryBtn: 'bg-[#B49A70] hover:bg-[#c4aa80] text-[#171716] shadow-black/30',
            secondaryBtn: 'bg-[#2C2A26]/80 hover:bg-[#2C2A26] text-[#F0EEE9] border-[#393630]',
        },
    ], [maxDiscount, minPrice, formatPrice])

    useEffect(() => {
        if (isPaused || slides.length <= 1) return
        const timer = setInterval(() => {
            setActiveSlide((prev) => (prev + 1) % slides.length)
        }, 4800)
        return () => clearInterval(timer)
    }, [isPaused, slides.length])

    const goPrev = () => setActiveSlide((prev) => (prev - 1 + slides.length) % slides.length)
    const goNext = () => setActiveSlide((prev) => (prev + 1) % slides.length)
    const currentSlide = slides[activeSlide] || slides[0]

    const handlePointerDown = (e) => {
        if (slides.length <= 1) return
        if (e.button !== undefined && e.button !== 0) return
        if (e.target.closest('a, button')) return
        dragRef.current = { active: true, startX: e.clientX, startTime: performance.now(), moved: false }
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
        if (dragOffset < -threshold) goNext()
        else if (dragOffset > threshold) goPrev()
        dragRef.current.active = false
        setIsDragging(false)
        setDragOffset(0)
    }

    return (
        <div className='max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8'>
            <div className='my-3 sm:my-5'>
                {/* Full-Width Auto-Sliding Hero Carousel with Slick Horizontal Mouse Drag */}
                <div
                    className={`w-full min-w-0 relative ${currentSlide.containerBg} rounded-3xl shadow-lg border border-slate-200/80 overflow-hidden group min-h-[380px] sm:min-h-[450px] lg:min-h-[490px] transition-colors duration-500 select-none cursor-grab active:cursor-grabbing touch-pan-y`}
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
                    <div
                        className={`flex h-full ${
                            isDragging ? 'transition-none' : 'transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]'
                        }`}
                        style={{
                            transform: `translate3d(calc(-${activeSlide * 100}% + ${dragOffset}px), 0, 0)`,
                        }}
                    >
                    {slides.map((slide, idx) => {
                        const isActive = idx === activeSlide
                        return (
                            <div
                                key={slide.id}
                                aria-hidden={!isActive}
                                className={`relative w-full shrink-0 min-h-[380px] sm:min-h-[450px] lg:min-h-[490px] overflow-hidden ${slide.containerBg}`}
                            >
                                {/* Right-Anchored 16:9 Model Box (Matches Natural Aspect Ratio — No Over-Zoom, 100% Opacity) */}
                                <div
                                    className='hidden sm:block absolute right-0 top-0 bottom-0 sm:w-[58%] lg:w-[56%] overflow-hidden pointer-events-none'
                                    style={{
                                        maskImage: 'linear-gradient(to right, transparent 0%, black 24%)',
                                        WebkitMaskImage: 'linear-gradient(to right, transparent 0%, black 24%)',
                                    }}
                                >
                                    <Image
                                        src={slide.image}
                                        alt={slide.alt}
                                        fill
                                        priority={idx === 0}
                                        draggable={false}
                                        sizes='(max-width: 1480px) 58vw, 830px'
                                        className='object-cover object-[center_12%] transition-transform duration-[4500ms] ease-out group-hover:scale-[1.02]'
                                    />
                                </div>

                                {/* Mobile-Only Soft Background Image */}
                                <div className='sm:hidden absolute inset-0 pointer-events-none opacity-30'>
                                    <Image
                                        src={slide.image}
                                        alt={slide.alt}
                                        fill
                                        priority={idx === 0}
                                        draggable={false}
                                        sizes='100vw'
                                        className='object-cover object-[75%_15%]'
                                    />
                                </div>

                                {/* Left Copy & Clickable CTAs */}
                                <div className='relative z-20 h-full flex flex-col justify-center px-6 sm:px-12 lg:px-14 py-10 max-w-xl space-y-4'>
                                    <div className='flex items-center gap-2.5 flex-wrap'>
                                        <span className={`inline-flex items-center gap-1.5 backdrop-blur-md border px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider ${slide.badgeClass}`}>
                                            <Sparkles size={12} />
                                            {slide.badge}
                                        </span>
                                        <span className={`text-xs font-semibold backdrop-blur-md px-3 py-1 rounded-full border ${slide.tagClass}`}>
                                            {slide.priceTag}
                                        </span>
                                    </div>

                                    <RevealMask key={`mask-${slide.id}-${idx === activeSlide ? 'on' : 'off'}`}>
                                        <h1 className={`text-3xl sm:text-5xl lg:text-[50px] font-extrabold leading-[1.08] tracking-tight ${slide.isLight ? 'text-stone-900' : 'text-white'}`}>
                                            {slide.titleTop} <br />
                                            <span className={slide.accentText}>{slide.titleAccent}</span>
                                        </h1>
                                        <p className={`text-sm sm:text-base leading-relaxed max-w-md mt-3 ${slide.isLight ? 'text-stone-700' : 'text-slate-200/90'}`}>
                                            {slide.subtitle}
                                        </p>
                                    </RevealMask>

                                    <div className='flex items-center gap-3 pt-2 flex-wrap'>
                                        <MagneticButton
                                            as={Link}
                                            href={slide.ctaHref}
                                            className={`inline-flex items-center gap-2 font-bold text-sm py-3.5 px-7 rounded-2xl shadow-lg ${slide.primaryBtn}`}
                                        >
                                            {slide.ctaLabel} <ArrowRight size={16} />
                                        </MagneticButton>
                                        <Link
                                            href={slide.secondaryHref}
                                            className={`inline-flex items-center gap-1.5 border backdrop-blur-md font-semibold text-sm py-3.5 px-6 rounded-2xl motion-press ${slide.secondaryBtn}`}
                                        >
                                            {slide.secondaryLabel}
                                        </Link>
                                    </div>
                                </div>
                            </div>
                        )
                    })}
                    </div>

                    {/* Prev / Next Controls (Bottom-Right Corner so they never overlap text) */}
                    <div className='absolute bottom-4 right-6 sm:right-12 lg:right-14 z-20 flex items-center gap-2'>
                        <button
                            type='button'
                            onClick={goPrev}
                            aria-label='Previous slide'
                            className={`size-9 rounded-full border flex items-center justify-center transition cursor-pointer backdrop-blur-md ${currentSlide.isLight
                                ? 'bg-[#FAF8F4]/90 hover:bg-white border-[#E4DFD6] text-[#1C1B19] dark:bg-[#22211F]/90 dark:hover:bg-[#2C2A26] dark:border-[#393630] dark:text-[#F0EEE9] shadow-sm'
                                : 'bg-[#171716]/75 hover:bg-[#171716] border-[#393630] text-[#F0EEE9]'
                                }`}
                        >
                            <ChevronLeft size={18} />
                        </button>
                        <button
                            type='button'
                            onClick={goNext}
                            aria-label='Next slide'
                            className={`size-9 rounded-full border flex items-center justify-center transition cursor-pointer backdrop-blur-md ${currentSlide.isLight
                                ? 'bg-[#FAF8F4]/90 hover:bg-white border-[#E4DFD6] text-[#1C1B19] dark:bg-[#22211F]/90 dark:hover:bg-[#2C2A26] dark:border-[#393630] dark:text-[#F0EEE9] shadow-sm'
                                : 'bg-[#171716]/75 hover:bg-[#171716] border-[#393630] text-[#F0EEE9]'
                                }`}
                        >
                            <ChevronRight size={18} />
                        </button>
                    </div>

                    {/* Slide Indicator Pills */}
                    <div className='absolute bottom-5 left-6 sm:left-12 lg:left-14 z-20 flex items-center gap-2'>
                        {slides.map((s, idx) => (
                            <button
                                key={s.id}
                                type='button'
                                onClick={() => setActiveSlide(idx)}
                                aria-label={`Go to slide ${idx + 1}`}
                                className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${idx === activeSlide
                                    ? (currentSlide.isLight ? 'w-8 bg-[#1C1B19]' : 'w-8 bg-[#B49A70]')
                                    : (currentSlide.isLight ? 'w-2 bg-[#1C1B19]/25 hover:bg-[#1C1B19]/50' : 'w-2 bg-[#F0EEE9]/35 hover:bg-[#F0EEE9]/60')
                                    }`}
                            />
                        ))}
                    </div>
                </div>
            </div>

            {/* Categories Marquee Carousel */}
            <CategoriesMarquee />
        </div>
    )
}

export default Hero
