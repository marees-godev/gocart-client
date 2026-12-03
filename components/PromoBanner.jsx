'use client'

import React, { useState, useEffect, useMemo } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { useSelector } from 'react-redux'
import { ArrowRight, Flame, Clock, Zap, Truck, Star, ChevronLeft, ChevronRight } from 'lucide-react'
import { assets } from '@/assets/assets'
import { useCurrency } from '@/lib/features/currency/useCurrency'

function getTimeUntilMidnight() {
    const now = new Date()
    const midnight = new Date(now)
    midnight.setHours(24, 0, 0, 0)
    const diffSec = Math.max(0, Math.floor((midnight.getTime() - now.getTime()) / 1000))
    return {
        hours: Math.floor(diffSec / 3600),
        minutes: Math.floor((diffSec % 3600) / 60),
        seconds: diffSec % 60,
    }
}

export default function PromoBanner() {
    const { formatPrice } = useCurrency()
    const products = useSelector((state) => state.product?.list || [])
    const [timeLeft, setTimeLeft] = useState({ hours: 8, minutes: 42, seconds: 15 })
    const [pageIndex, setPageIndex] = useState(0)
    const [isPaused, setIsPaused] = useState(false)

    // Build dynamic list of top discounted & trending products from catalog
    const { maxDiscount, flashDeals, topCategories } = useMemo(() => {
        if (!Array.isArray(products) || products.length === 0) {
            return { maxDiscount: null, flashDeals: [], topCategories: [] }
        }

        const enriched = products
            .filter((p) => p && (p.inStock !== false))
            .map((p) => {
                const pPrice = typeof p.price === 'number' ? p.price : parseFloat(p.price) || 0
                const pMrp = typeof p.mrp === 'number' ? p.mrp : parseFloat(p.mrp) || 0
                const discount = pMrp > pPrice && pMrp > 0 ? Math.round(((pMrp - pPrice) / pMrp) * 100) : 0
                const ratingVal = typeof p.avgRating === 'number' && p.avgRating > 0
                    ? p.avgRating
                    : (Array.isArray(p.rating) && p.rating.length > 0
                        ? p.rating.reduce((acc, r) => acc + (Number(r.rating) || 0), 0) / p.rating.length
                        : 0)
                return {
                    ...p,
                    pPrice,
                    pMrp,
                    discount,
                    ratingVal: ratingVal ? Number(ratingVal.toFixed(1)) : null,
                    thumb: p.images?.[0] || p.imageUrl || assets.hero_product_img1,
                }
            })
            .filter((p) => p.pPrice > 0)

        // Sort highest discount first, then highest rating
        const sorted = [...enriched].sort((a, b) => {
            if (b.discount !== a.discount) return b.discount - a.discount
            return (b.ratingVal || 0) - (a.ratingVal || 0)
        })

        const deals = sorted.slice(0, 9)
        const bestDisc = deals.length > 0 && deals[0].discount > 0 ? deals[0].discount : null

        const cats = []
        deals.forEach((d) => {
            const catName = typeof d.category === 'string' ? d.category : d.category?.name
            if (catName && !cats.includes(catName)) cats.push(catName)
        })

        return {
            maxDiscount: bestDisc,
            flashDeals: deals,
            topCategories: cats.slice(0, 3),
        }
    }, [products])

    const pageSize = 3
    const totalPages = Math.max(1, Math.ceil(flashDeals.length / pageSize))
    const safePage = pageIndex % totalPages

    const visibleDeals = useMemo(() => {
        if (flashDeals.length === 0) return []
        const start = safePage * pageSize
        const slice = flashDeals.slice(start, start + pageSize)
        if (slice.length < pageSize && flashDeals.length >= pageSize) {
            return [...slice, ...flashDeals.slice(0, pageSize - slice.length)]
        }
        return slice
    }, [flashDeals, safePage])

    // Real daily countdown to midnight
    useEffect(() => {
        setTimeLeft(getTimeUntilMidnight())
        const timer = setInterval(() => {
            setTimeLeft(getTimeUntilMidnight())
        }, 1000)
        return () => clearInterval(timer)
    }, [])

    // Auto-rotate through flash deal batches when multiple pages exist
    useEffect(() => {
        if (totalPages <= 1 || isPaused) return
        const rot = setInterval(() => {
            setPageIndex((prev) => (prev + 1) % totalPages)
        }, 5000)
        return () => clearInterval(rot)
    }, [totalPages, isPaused])

    const pad = (n) => String(n).padStart(2, '0')

    return (
        <div
            className="max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8 select-none"
            onMouseEnter={() => setIsPaused(true)}
            onMouseLeave={() => setIsPaused(false)}
        >
            <div className="relative bg-gradient-to-r from-green-900 via-green-950 to-black text-white rounded-3xl p-5 sm:p-7 overflow-hidden shadow-lg border border-green-700/40">
                {/* Subtle Dot Grid & Ambient Glow */}
                <div
                    className="absolute inset-0 opacity-30 pointer-events-none"
                    style={{
                        backgroundImage: 'radial-gradient(circle at 1px 1px, rgba(34,197,94,0.22) 1px, transparent 0)',
                        backgroundSize: '24px 24px',
                    }}
                />
                <div className="absolute top-0 right-1/4 w-96 h-96 bg-green-600/15 rounded-full blur-3xl pointer-events-none" />
                <div className="absolute bottom-0 left-10 w-80 h-80 bg-green-500/10 rounded-full blur-3xl pointer-events-none" />

                <div className="relative z-10 flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-6">
                    {/* Left: Dynamic Deal Copy */}
                    <div className="xl:max-w-md min-w-0 space-y-3">
                        <div className="flex items-center gap-2 flex-wrap">
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-green-600 text-white text-xs font-bold tracking-wider uppercase shadow-2xs">
                                <Flame size={13} className="text-white fill-white" />
                                Limited-Time Drop
                            </span>
                            {flashDeals.length > 0 && (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-green-300 text-[11px] font-semibold">
                                    <span className="size-1.5 rounded-full bg-green-400 animate-pulse" />
                                    {flashDeals.length} Live Deals
                                </span>
                            )}
                        </div>

                        <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-[1.15] text-white">
                            Level Up Your Everyday Setup. <br />
                            <span className="text-green-400">
                                {maxDiscount ? `Up to ${maxDiscount}% OFF Trending Picks.` : 'Up to 20% OFF Trending Picks.'}
                            </span>
                        </h2>

                        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                            {topCategories.length > 0
                                ? `Live markdowns across ${topCategories.join(', ')} and more verified catalog picks.`
                                : 'Small-batch stock on verified audio, smartwatches, and desk gear with express delivery.'}
                        </p>

                        <div className="flex flex-wrap items-center gap-2 pt-0.5 text-xs font-medium text-slate-200">
                            <span className="inline-flex items-center gap-1.5 bg-white/10 border border-white/10 px-3 py-1 rounded-full">
                                <Zap size={13} className="text-green-400" /> Instant Checkout
                            </span>
                            <span className="inline-flex items-center gap-1.5 bg-white/10 border border-white/10 px-3 py-1 rounded-full">
                                <Truck size={13} className="text-green-400" /> Free Express Shipping
                            </span>
                        </div>
                    </div>

                    {/* Center: Dynamic Multi-Product Flash Deals Deck */}
                    <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between mb-2.5">
                            <span className="text-[11px] uppercase tracking-wider font-bold text-green-300">
                                Featured Flash Picks
                            </span>
                            {totalPages > 1 && (
                                <div className="flex items-center gap-1.5">
                                    <button
                                        type="button"
                                        onClick={() => setPageIndex((prev) => (prev - 1 + totalPages) % totalPages)}
                                        aria-label="Previous deals"
                                        className="p-1 rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/10 transition cursor-pointer"
                                    >
                                        <ChevronLeft size={14} />
                                    </button>
                                    <div className="flex items-center gap-1 px-1">
                                        {Array.from({ length: totalPages }).map((_, idx) => (
                                            <button
                                                key={idx}
                                                type="button"
                                                onClick={() => setPageIndex(idx)}
                                                aria-label={`Deal batch ${idx + 1}`}
                                                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                                                    idx === safePage ? 'w-4 bg-green-400' : 'w-1.5 bg-white/30 hover:bg-white/50'
                                                }`}
                                            />
                                        ))}
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setPageIndex((prev) => (prev + 1) % totalPages)}
                                        aria-label="Next deals"
                                        className="p-1 rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/10 transition cursor-pointer"
                                    >
                                        <ChevronRight size={14} />
                                    </button>
                                </div>
                            )}
                        </div>

                        {visibleDeals.length > 0 ? (
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                {visibleDeals.map((item) => (
                                    <Link
                                        key={item.id}
                                        href={`/product/${item.id}`}
                                        className="group relative flex flex-col justify-between bg-white/10 hover:bg-white/15 backdrop-blur-md border border-white/15 hover:border-green-400/60 rounded-2xl p-3 transition-all duration-300 hover:-translate-y-0.5 shadow-sm"
                                    >
                                        <div className="relative h-24 sm:h-28 w-full rounded-xl bg-white p-2 flex items-center justify-center overflow-hidden">
                                            {item.discount > 0 && (
                                                <span className="absolute top-1.5 right-1.5 px-2 py-0.5 rounded-full bg-green-600 text-white text-[10px] font-extrabold shadow-xs z-10">
                                                    -{item.discount}%
                                                </span>
                                            )}
                                            {item.ratingVal ? (
                                                <span className="absolute top-1.5 left-1.5 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-neutral-950/90 text-white text-[10px] font-bold z-10">
                                                    <Star size={9} className="fill-green-400 text-green-400" /> {item.ratingVal}
                                                </span>
                                            ) : null}
                                            <Image
                                                src={item.thumb}
                                                alt={item.name || 'Flash Deal Product'}
                                                width={120}
                                                height={120}
                                                unoptimized
                                                className="w-full h-full object-contain mix-blend-multiply group-hover:scale-105 transition-transform duration-300"
                                            />
                                        </div>

                                        <div className="mt-2.5 space-y-1">
                                            <p className="text-xs font-bold text-white line-clamp-1 group-hover:text-green-300 transition-colors">
                                                {item.name}
                                            </p>
                                            <div className="flex items-baseline gap-1.5 flex-wrap">
                                                <span className="text-sm font-extrabold text-green-400">
                                                    {formatPrice(item.pPrice)}
                                                </span>
                                                {item.pMrp > item.pPrice && (
                                                    <span className="text-[11px] text-slate-400 line-through">
                                                        {formatPrice(item.pMrp)}
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    </Link>
                                ))}
                            </div>
                        ) : (
                            <Link
                                href="/shop"
                                className="flex items-center justify-center h-36 rounded-2xl bg-white/10 border border-white/15 p-4"
                            >
                                <Image
                                    src={assets.hero_product_img1}
                                    alt="Featured Deal"
                                    width={130}
                                    height={130}
                                    className="object-contain"
                                />
                            </Link>
                        )}
                    </div>

                    {/* Right: Live Countdown & CTA Card */}
                    <div className="w-full xl:w-64 shrink-0 flex flex-col justify-between gap-3.5 bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl p-4 sm:p-5 shadow-sm">
                        <div className="flex items-center justify-between text-xs text-slate-200 font-semibold">
                            <span className="inline-flex items-center gap-1.5">
                                <Clock size={14} className="text-green-400 animate-pulse" />
                                Today&apos;s Drop Ends
                            </span>
                            <span className="text-[10px] uppercase tracking-wider text-green-400 font-bold">Live</span>
                        </div>

                        <div className="grid grid-cols-3 gap-2 font-mono font-bold text-center">
                            <div className="bg-neutral-950/75 px-2 py-2 rounded-xl border border-white/10">
                                <span className="text-white text-xl block leading-none">{pad(timeLeft.hours)}</span>
                                <span className="text-[10px] text-slate-400 uppercase font-sans mt-1 block">Hrs</span>
                            </div>
                            <div className="bg-neutral-950/75 px-2 py-2 rounded-xl border border-white/10">
                                <span className="text-white text-xl block leading-none">{pad(timeLeft.minutes)}</span>
                                <span className="text-[10px] text-slate-400 uppercase font-sans mt-1 block">Min</span>
                            </div>
                            <div className="bg-green-950/80 px-2 py-2 rounded-xl border border-green-500/40">
                                <span className="text-green-400 text-xl block leading-none">{pad(timeLeft.seconds)}</span>
                                <span className="text-[10px] text-slate-300 uppercase font-sans mt-1 block">Sec</span>
                            </div>
                        </div>

                        <Link
                            href="/shop"
                            className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-green-600 hover:bg-green-500 active:scale-95 transition-all text-white font-bold text-sm rounded-xl shadow-sm hover:shadow-md"
                        >
                            Shop Flash Deals <ArrowRight size={16} />
                        </Link>
                    </div>
                </div>
            </div>
        </div>
    )
}
