'use client'

import React, { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { useSelector } from 'react-redux'
import { CheckCircle2, ShoppingCart, ArrowRight, X } from 'lucide-react'
import { useCurrency } from '@/lib/features/currency/useCurrency'

export function triggerCartPopup(product) {
    if (typeof window === 'undefined' || !product) return
    window.dispatchEvent(new CustomEvent('gocart:cart-added', { detail: { product } }))
}

export default function CartAddedPopup() {
    const { formatPrice } = useCurrency()
    const cartTotal = useSelector((state) => state.cart.total || 0)
    const [recentItems, setRecentItems] = useState([]) // [{ ...product, addedQty }]
    const [visible, setVisible] = useState(false)
    const timerRef = useRef(null)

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
            scheduleDismiss()
        }

        window.addEventListener('gocart:cart-added', handleCartAdded)
        return () => {
            window.removeEventListener('gocart:cart-added', handleCartAdded)
            if (timerRef.current) clearTimeout(timerRef.current)
        }
    }, [])

    if (!visible || recentItems.length === 0) return null

    return (
        <div
            onMouseEnter={() => {
                if (timerRef.current) clearTimeout(timerRef.current)
            }}
            onMouseLeave={scheduleDismiss}
            className="fixed bottom-5 right-5 z-[9999] w-96 max-w-[calc(100vw-2rem)] bg-white rounded-2xl shadow-2xl border border-slate-200/90 overflow-hidden transition-all duration-200"
            role="status"
            aria-live="polite"
        >
            <div className="px-4 py-2.5 bg-emerald-50/80 border-b border-emerald-100 flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-bold text-emerald-800">
                    <CheckCircle2 size={15} className="text-emerald-600" />
                    Added to Cart ({cartTotal} {cartTotal === 1 ? 'item' : 'items'} total)
                </span>
                <button
                    type="button"
                    aria-label="Close notification"
                    onClick={() => {
                        setVisible(false)
                        setRecentItems([])
                    }}
                    className="p-1 text-slate-400 hover:text-slate-600 rounded-lg transition cursor-pointer"
                >
                    <X size={14} />
                </button>
            </div>

            <div className="p-4 space-y-3">
                <div className="space-y-2.5 max-h-48 overflow-y-auto">
                    {recentItems.map((item) => {
                        const thumb = (Array.isArray(item.images) && item.images[0]) || item.imageUrl || '/favicon.ico'
                        return (
                            <div key={item.id} className="flex items-center gap-3">
                                <div className="size-11 rounded-xl bg-slate-50 border border-slate-200/80 p-1 shrink-0 flex items-center justify-center overflow-hidden">
                                    <Image
                                        src={thumb}
                                        alt={item.name || 'Product'}
                                        width={44}
                                        height={44}
                                        unoptimized
                                        className="w-full h-full object-contain"
                                    />
                                </div>
                                <div className="min-w-0 flex-1">
                                    <p className="text-xs font-bold text-slate-800 line-clamp-1">{item.name}</p>
                                    <p className="text-[11px] font-semibold text-emerald-700 mt-0.5">
                                        {formatPrice(item.price || 0)}
                                        {item.addedQty > 1 && (
                                            <span className="ml-1.5 px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px]">
                                                ×{item.addedQty}
                                            </span>
                                        )}
                                    </p>
                                </div>
                            </div>
                        )
                    })}
                </div>

                <div className="flex items-center gap-2 pt-1">
                    <Link
                        href="/cart"
                        onClick={() => {
                            setVisible(false)
                            setRecentItems([])
                        }}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition"
                    >
                        <ShoppingCart size={14} />
                        <span>Go to Cart</span>
                        <ArrowRight size={13} />
                    </Link>
                    <button
                        type="button"
                        onClick={() => {
                            setVisible(false)
                            setRecentItems([])
                        }}
                        className="py-2.5 px-3.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-semibold transition cursor-pointer"
                    >
                        Continue
                    </button>
                </div>
            </div>
        </div>
    )
}
