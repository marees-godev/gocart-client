'use client'

import React, { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { useSelector } from 'react-redux'
import { CheckCircle2, ShoppingCart, ArrowRight, X, Sparkles } from 'lucide-react'
import { useCurrency } from '@/lib/features/currency/useCurrency'
import { CrossfadeIcon, MagneticButton, PulseConfirm, usePulseConfirm } from './motion'

export function triggerCartPopup(product) {
    if (typeof window === 'undefined' || !product) return
    window.dispatchEvent(new CustomEvent('gocart:cart-added', { detail: { product } }))
}

export default function CartAddedPopup() {
    const { formatPrice } = useCurrency()
    const cartTotal = useSelector((state) => state.cart.total || 0)
    const [recentItems, setRecentItems] = useState([]) // [{ ...product, addedQty }]
    const [visible, setVisible] = useState(false)
    const [paused, setPaused] = useState(false)
    const [eventSeq, setEventSeq] = useState(0)
    const timerRef = useRef(null)
    const { pulsing, trigger: triggerPulse } = usePulseConfirm(650)

    const scheduleDismiss = () => {
        if (timerRef.current) clearTimeout(timerRef.current)
        timerRef.current = setTimeout(() => {
            setVisible(false)
            setRecentItems([])
        }, 5000)
    }

    useEffect(() => {
        const handleCartAdded = (e) => {
            const prod = e.detail?.product
            if (!prod) return
            setRecentItems((prev) => {
                const idx = prev.findIndex((p) => String(p.id) === String(prod.id))
                if (idx >= 0) {
                    const updated = [...prev]
                    updated[idx] = { ...updated[idx], addedQty: (updated[idx].addedQty || 1) + 1 }
                    return updated
                }
                return [{ ...prod, addedQty: 1 }, ...prev].slice(0, 3)
            })
            setVisible(true)
            setPaused(false)
            setEventSeq((n) => n + 1)
            triggerPulse()
            scheduleDismiss()
        }

        window.addEventListener('gocart:cart-added', handleCartAdded)
        return () => {
            window.removeEventListener('gocart:cart-added', handleCartAdded)
            if (timerRef.current) clearTimeout(timerRef.current)
        }
    }, [triggerPulse])

    if (!visible || recentItems.length === 0) return null

    return (
        <div
            onMouseEnter={() => {
                setPaused(true)
                if (timerRef.current) clearTimeout(timerRef.current)
            }}
            onMouseLeave={() => {
                setPaused(false)
                scheduleDismiss()
            }}
            className={`fixed bottom-5 right-5 z-[9999] w-96 max-w-[calc(100vw-2rem)] bg-white rounded-2xl shadow-[0_24px_60px_-12px_rgba(16,185,129,0.35)] ring-2 ring-emerald-500/20 border border-emerald-300/80 overflow-hidden motion-cart-popup-in ${pulsing ? 'motion-pulse-confirm' : ''}`}
            role="status"
            aria-live="polite"
        >
            <div className="px-4 py-3 bg-gradient-to-r from-emerald-600 via-emerald-600 to-teal-600 text-white flex items-center justify-between">
                <span className="flex items-center gap-2 text-xs font-bold tracking-wide">
                    <span className="relative flex size-2.5">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75" />
                        <span className="relative inline-flex rounded-full size-2.5 bg-white" />
                    </span>
                    <CrossfadeIcon iconKey={`hdr-${eventSeq}`}>
                        <CheckCircle2 size={15} className="text-emerald-100" />
                    </CrossfadeIcon>
                    <span>Added to Cart</span>
                    <span className="px-2 py-0.5 rounded-full bg-white/20 text-[10px] font-extrabold">
                        {cartTotal} {cartTotal === 1 ? 'item' : 'items'}
                    </span>
                </span>
                <button
                    type="button"
                    aria-label="Close notification"
                    onClick={() => {
                        setVisible(false)
                        setRecentItems([])
                    }}
                    className="p-1 text-emerald-100 hover:text-white hover:bg-white/15 rounded-lg transition cursor-pointer motion-press"
                >
                    <X size={14} />
                </button>
            </div>

            <div className="p-4 space-y-3">
                <div className="space-y-2.5 max-h-48 overflow-y-auto">
                    {recentItems.map((item) => {
                        const thumb = (Array.isArray(item.images) && item.images[0]) || item.imageUrl || '/favicon.ico'
                        return (
                            <div key={item.id} className="flex items-center gap-3 p-2 rounded-xl bg-emerald-50/40 border border-emerald-100/80">
                                <div className="size-12 rounded-xl bg-white border border-slate-200/80 p-1 shrink-0 flex items-center justify-center overflow-hidden shadow-2xs">
                                    <Image
                                        src={thumb}
                                        alt={item.name || 'Product'}
                                        width={48}
                                        height={48}
                                        unoptimized
                                        className="w-full h-full object-contain"
                                    />
                                </div>
                                <div className="min-w-0 flex-1">
                                    <p className="text-xs font-bold text-slate-800 line-clamp-1">{item.name}</p>
                                    <div className="flex items-center gap-1.5 mt-0.5">
                                        <p className="text-xs font-extrabold text-emerald-700">
                                            {formatPrice(item.price || 0)}
                                        </p>
                                        {item.addedQty > 1 && (
                                            <span className="px-1.5 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold">
                                                ×{item.addedQty}
                                            </span>
                                        )}
                                    </div>
                                </div>
                                <Sparkles size={14} className="text-emerald-500 shrink-0" />
                            </div>
                        )
                    })}
                </div>

                <div className="flex items-center gap-2 pt-0.5">
                    <MagneticButton
                        as={Link}
                        href="/cart"
                        onClick={() => {
                            setVisible(false)
                            setRecentItems([])
                        }}
                        className="group/go flex-1 min-h-[42px] inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-emerald-600 text-white text-xs font-bold shadow-md shadow-slate-900/15 transition-colors"
                    >
                        <ShoppingCart size={14} />
                        <span>Go to Cart &amp; Checkout</span>
                        <ArrowRight size={13} className="group-hover/go:translate-x-0.5 transition-transform" />
                    </MagneticButton>
                    <button
                        type="button"
                        onClick={() => {
                            setVisible(false)
                            setRecentItems([])
                        }}
                        className="min-h-[42px] py-2.5 px-3.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-semibold motion-press cursor-pointer"
                    >
                        Continue
                    </button>
                </div>
            </div>

            {/* Live auto-dismiss progress bar */}
            <div className="h-1 w-full bg-slate-100 overflow-hidden">
                <div
                    key={eventSeq}
                    className="h-full bg-gradient-to-r from-emerald-500 to-teal-500 origin-left"
                    style={{
                        animation: 'countdown-shrink 5000ms linear forwards',
                        animationPlayState: paused ? 'paused' : 'running',
                    }}
                />
            </div>
        </div>
    )
}
