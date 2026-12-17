'use client'

import React, { useState, useEffect, useMemo } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { useSelector } from 'react-redux'
import { ArrowRight, Flame, Clock, Zap, Truck, Star, ChevronLeft, ChevronRight } from 'lucide-react'
import { assets } from '@/assets/assets'
import { useCurrency } from '@/lib/features/currency/useCurrency'
import { getCachedStock, requestBatchStock } from '@/lib/stockCache'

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
    const [dragOffset, setDragOffset] = useState(0)
    const [isDragging, setIsDragging] = useState(false)
    const dragRef = React.useRef({ active: false, startX: 0, startTime: 0 })
    const [liveStockMap, setLiveStockMap] = useState({})

    // Build dynamic list of top discounted & trending products from catalog
    const { maxDiscount, flashDeals, topCategories } = useMemo(() => {
        if (!Array.isArray(products) || products.length === 0) {
            return { maxDiscount: null, flashDeals: [], topCategories: [] }
        }

        const enriched = products
            .filter((p) => {
                if (!p) return false
                const st = String(p.status || '').toUpperCase()
                return st !== 'DRAFT' && st !== 'SUSPENDED' && st !== 'DISCONTINUED'
            })
            .map((p) => {
                const pPrice = typeof p.price === 'number' ? p.price : parseFloat(p.price) || 0
                const pMrp = typeof p.mrp === 'number' ? p.mrp : parseFloat(p.mrp) || 0
                const discount = pMrp > pPrice && pMrp > 0 ? Math.round(((pMrp - pPrice) / pMrp) * 100) : 0
                const ratingVal = typeof p.avgRating === 'number' && p.avgRating > 0
                    ? p.avgRating
                    : (Array.isArray(p.rating) && p.rating.length > 0
                        ? p.rating.reduce((acc, r) => acc + (Number(r.rating) || 0), 0) / p.rating.length
                        : 0)
                const cached = liveStockMap[String(p.id)] || getCachedStock(p.id, null)
                const activeVars = Array.isArray(p.variants)
                    ? p.variants.filter((v) => v && !v.deletedAt && String(v.status || '').toUpperCase() !== 'DELETED')
                    : []
                const availQty = cached && typeof cached.availableQuantity === 'number'
                    ? cached.availableQuantity
                    : activeVars.length > 0
                        ? activeVars.reduce((s, v) => s + (Number(v.stock) || 0), 0)
                        : (typeof p.stock === 'number' ? p.stock : null)
                const statusUpper = String(p.status || '').toUpperCase()
                const isOutOfStock =
                    p.inStock === false ||
                    statusUpper === 'OUT_OF_STOCK' ||
                    (typeof availQty === 'number' && availQty <= 0)
                return {
                    ...p,
                    pPrice,
                    pMrp,
                    discount,
                    availQty,
                    isOutOfStock,
                    ratingVal: ratingVal ? Number(ratingVal.toFixed(1)) : null,
                    thumb: p.images?.[0] || p.imageUrl || assets.hero_product_img1,
                }
            })
            .filter((p) => p.pPrice > 0)

        // Sort in-stock first, then highest discount, then highest rating
        const sorted = [...enriched].sort((a, b) => {
            if (a.isOutOfStock !== b.isOutOfStock) return a.isOutOfStock ? 1 : -1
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
    }, [products, liveStockMap])

    // Fetch authoritative live stock for top flash deal candidates so out-of-stock alerts stay accurate
    useEffect(() => {
        if (!Array.isArray(flashDeals) || flashDeals.length === 0) return
        let cancelled = false
        Promise.all(
            flashDeals.map(async (item) => {
                const st = await requestBatchStock(item.id).catch(() => null)
                return st ? [String(item.id), st] : null
            })
        ).then((entries) => {
            if (cancelled) return
            const next = {}
            entries.forEach((e) => {
                if (e) next[e[0]] = e[1]
            })
            if (Object.keys(next).length > 0) {
                setLiveStockMap((prev) => ({ ...prev, ...next }))
            }
        })
        return () => { cancelled = true }
    }, [products.length])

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

    const handlePointerDown = (e) => {
        if (totalPages <= 1) return
        if (e.button !== undefined && e.button !== 0) return
        if (e.target.closest('a, button')) return
        dragRef.current = { active: true, startX: e.clientX, startTime: performance.now() }
        setIsDragging(true)
        setDragOffset(0)
    }

    const handlePointerMove = (e) => {
        if (!dragRef.current.active) return
        const dx = e.clientX - dragRef.current.startX
        setDragOffset(Math.max(-180, Math.min(180, dx)))
    }

    const handlePointerEnd = () => {
        if (!dragRef.current.active) return
        const elapsed = Math.max(1, performance.now() - dragRef.current.startTime)
        const velocity = Math.abs(dragOffset) / elapsed
        const threshold = velocity > 0.35 ? 24 : 50
        if (dragOffset < -threshold) {
            setPageIndex((prev) => (prev + 1) % totalPages)
        } else if (dragOffset > threshold) {
            setPageIndex((prev) => (prev - 1 + totalPages) % totalPages)
        }
        dragRef.current.active = false
        setIsDragging(false)
        setDragOffset(0)
    }

    return (
        <div
            className="max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8 select-none"
            onMouseEnter={() => setIsPaused(true)}
            onMouseLeave={() => {
                setIsPaused(false)
                handlePointerEnd()
            }}
        >
            <div className="relative bg-gradient-to-r from-[#0f2924] via-[#134e4a] to-[#0f172a] text-white rounded-3xl p-6 sm:p-8 overflow-hidden shadow-xl border border-teal-500/30">
                {/* Warm Sunset & Emerald Ambient Glows */}
                <div className="absolute -top-24 -left-24 w-96 h-96 bg-emerald-300/25 rounded-full blur-3xl pointer-events-none" />
                <div className="absolute -bottom-28 right-1/4 w-[460px] h-[460px] bg-amber-300/20 rounded-full blur-3xl pointer-events-none" />

                <div className="relative z-10 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-6 lg:gap-8">
                    {/* Left: Energetic Deal Copy + Inline Countdown + CTA */}
                    <div className="lg:w-[340px] shrink-0 space-y-4">
                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/25 text-white text-[11px] font-bold tracking-widest uppercase">
                            <Flame size={12} className="text-amber-300 fill-amber-300" />
                            Flash Deals
                        </div>

                        <h2 className="text-3xl sm:text-4xl font-black tracking-tight leading-[1.06] text-white">
                            Price Drops. <br />
                            <span className="text-amber-300">
                                {maxDiscount ? `Up to ${maxDiscount}% Off.` : 'Ending Tonight.'}
                            </span>
                        </h2>

                        {/* Sleek Countdown Pill */}
                        <div className="inline-flex items-center gap-2.5 bg-black/25 border border-white/20 backdrop-blur-md rounded-xl px-3.5 py-2 text-xs">
                            <Clock size={14} className="text-amber-300 animate-pulse shrink-0" />
                            <span className="text-emerald-100 font-medium">Ends in</span>
                            <span className="font-mono font-bold text-white tabular-nums tracking-wider">
                                {pad(timeLeft.hours)}h : {pad(timeLeft.minutes)}m : {pad(timeLeft.seconds)}s
                            </span>
                        </div>

                        <div>
                            <Link
                                href="/shop"
                                className="inline-flex items-center gap-2 px-6 py-3.5 bg-amber-400 hover:bg-amber-300 active:scale-95 transition-all text-slate-950 font-extrabold text-xs sm:text-sm rounded-2xl shadow-lg shadow-emerald-950/30"
                            >
                                Shop All Deals <ArrowRight size={15} />
                            </Link>
                        </div>
                    </div>

                    {/* Right: Spacious 3-Card Flash Picks (Mouse Drag-to-Swipe enabled) */}
                    <div
                        className={`flex-1 min-w-0 ${totalPages > 1 ? 'cursor-grab active:cursor-grabbing' : ''}`}
                        onPointerDown={handlePointerDown}
                        onPointerMove={handlePointerMove}
                        onPointerUp={handlePointerEnd}
                        onPointerCancel={handlePointerEnd}
                    >
                        <div className="flex items-center justify-between mb-3">
                            <span className="text-[11px] uppercase tracking-wider font-bold text-emerald-300">
                                Featured Flash Picks
                            </span>
                            {totalPages > 1 && (
                                <div className="flex items-center gap-1.5">
                                    <button
                                        type="button"
                                        onClick={() => setPageIndex((prev) => (prev - 1 + totalPages) % totalPages)}
                                        aria-label="Previous deals"
                                        className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/10 transition cursor-pointer"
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
                                                    idx === safePage ? 'w-5 bg-emerald-400' : 'w-1.5 bg-white/30 hover:bg-white/50'
                                                }`}
                                            />
                                        ))}
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setPageIndex((prev) => (prev + 1) % totalPages)}
                                        aria-label="Next deals"
                                        className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/10 transition cursor-pointer"
                                    >
                                        <ChevronRight size={14} />
                                    </button>
                                </div>
                            )}
                        </div>

                        {visibleDeals.length > 0 ? (
                            <div
                                className="grid grid-cols-1 sm:grid-cols-3 gap-3.5"
                                style={{
                                    transform: dragOffset ? `translate3d(${dragOffset * 0.35}px, 0, 0)` : undefined,
                                    transition: isDragging ? 'none' : 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
                                }}
                            >
                                {visibleDeals.map((item) => (
                                    <Link
                                        key={item.id}
                                        href={`/product/${item.id}`}
                                        className="group relative flex flex-col justify-between bg-white/10 hover:bg-white/15 backdrop-blur-md border border-white/15 hover:border-emerald-400/70 rounded-2xl p-3.5 transition-all duration-300 hover:-translate-y-1 shadow-sm hover:shadow-lg cursor-pointer"
                                    >
                                        <div className="relative h-28 sm:h-32 w-full rounded-xl bg-white p-2.5 flex items-center justify-center overflow-hidden">
                                            {item.discount > 0 && (
                                                <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-extrabold z-10">
                                                    -{item.discount}%
                                                </span>
                                            )}
                                            {item.isOutOfStock ? (
                                                <span className="absolute inset-x-2 bottom-2 text-center px-2 py-0.5 rounded-md bg-rose-600/95 text-white text-[10px] font-extrabold uppercase tracking-wider z-10">
                                                    Out of Stock
                                                </span>
                                            ) : typeof item.availQty === 'number' && item.availQty > 0 && item.availQty <= 5 && (
                                                <span className="absolute bottom-2 left-2 px-1.5 py-0.5 rounded-md bg-amber-500 text-slate-950 text-[9px] font-extrabold z-10">
                                                    Only {item.availQty} left
                                                </span>
                                            )}
                                            <Image
                                                src={item.thumb}
                                                alt={item.name || 'Flash Deal Product'}
                                                width={130}
                                                height={130}
                                                unoptimized
                                                className={`w-full h-full object-contain mix-blend-multiply group-hover:scale-105 transition-transform duration-300 ${item.isOutOfStock ? 'opacity-45 grayscale' : ''}`}
                                            />
                                        </div>

                                        <div className="mt-3 space-y-1">
                                            <p className="text-xs font-bold text-white line-clamp-1 group-hover:text-emerald-300 transition-colors">
                                                {item.name}
                                            </p>
                                            <div className="flex items-baseline gap-2">
                                                <span className="text-sm font-extrabold text-emerald-400">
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
                </div>
            </div>
        </div>
    )
}
