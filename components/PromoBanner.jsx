'use client'

import React, { useMemo } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { useSelector } from 'react-redux'
import { ArrowRight, Tag } from 'lucide-react'
import { assets } from '@/assets/assets'
import { useCurrency } from '@/lib/features/currency/useCurrency'

export default function PromoBanner() {
    const { formatPrice } = useCurrency()
    const products = useSelector((state) => state.product?.list || [])

    // Strictly genuine price drops from real catalog MRP vs price (no fabricated countdown)
    const { maxDiscount, priceDrops } = useMemo(() => {
        if (!Array.isArray(products) || products.length === 0) {
            return { maxDiscount: null, priceDrops: [] }
        }

        const discounted = products
            .filter((p) => {
                if (!p) return false
                const st = String(p.status || '').toUpperCase()
                return st !== 'DRAFT' && st !== 'SUSPENDED' && st !== 'DISCONTINUED' && p.inStock !== false && st !== 'OUT_OF_STOCK'
            })
            .map((p) => {
                const pPrice = typeof p.price === 'number' ? p.price : parseFloat(p.price) || 0
                const pMrp = typeof p.mrp === 'number' ? p.mrp : parseFloat(p.mrp) || 0
                const discount = pMrp > pPrice && pMrp > 0 ? Math.round(((pMrp - pPrice) / pMrp) * 100) : 0
                return {
                    ...p,
                    pPrice,
                    pMrp,
                    discount,
                    thumb: p.images?.[0] || p.imageUrl || assets.hero_product_img1,
                }
            })
            .filter((p) => p.pPrice > 0 && p.discount > 0)
            .sort((a, b) => b.discount - a.discount)

        return {
            maxDiscount: discounted.length > 0 ? discounted[0].discount : null,
            priceDrops: discounted.slice(0, 4),
        }
    }, [products])

    if (priceDrops.length === 0) return null

    const [leadDeal, ...otherDeals] = priceDrops

    return (
        <section className="gc-container select-none">
            <div className="rounded-3xl bg-[var(--gc-white)] border border-[var(--gc-border)] shadow-[var(--gc-shadow-xs)] p-5 sm:p-8">
                {/* Editorial Header */}
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[var(--gc-border)]">
                    <div className="space-y-2">
                        <div className="inline-flex items-center gap-2">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-[#F59E0B] text-[#1E2939] text-[11px] font-bold uppercase tracking-wider">
                                <Tag size={11} />
                                Genuine Markdowns
                            </span>
                            <span className="text-xs text-[var(--gc-muted)]">Verified against merchant MRP</span>
                        </div>
                        <h2 className="font-heading text-2xl sm:text-3xl font-bold text-[var(--gc-ink)] tracking-tight">
                            {maxDiscount ? `Price drops up to ${maxDiscount}% off.` : 'Current price drops.'}
                        </h2>
                    </div>

                    <Link
                        href="/shop?discount=10&sort=discount_desc"
                        className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#008236] dark:text-[#22C55E] hover:underline shrink-0"
                    >
                        <span>Shop All Deals</span>
                        <ArrowRight size={15} />
                    </Link>
                </div>

                {/* Asymmetric Featured Deal + 3 Compact Deal Rows */}
                <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                    {/* Lead Deal Showcase (5 cols) */}
                    {leadDeal && (
                        <Link
                            href={`/product/${leadDeal.id}`}
                            className="lg:col-span-5 group rounded-2xl bg-[var(--gc-paper)] border border-[var(--gc-border)] hover:border-[#00A63E]/60 p-5 flex flex-col justify-between gap-4 transition-all"
                        >
                            <div className="flex items-center justify-between gap-2">
                                <span className="px-2.5 py-0.5 rounded-md bg-[#F59E0B] text-[#1E2939] text-xs font-bold tabular-nums">
                                    {leadDeal.discount}% OFF
                                </span>
                                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#008236] dark:text-[#22C55E]">
                                    <span className="size-1.5 rounded-full bg-[#00A63E]" />
                                    Top Markdown
                                </span>
                            </div>

                            <div className="relative h-44 w-full flex items-center justify-center bg-[var(--gc-white)] rounded-xl border border-[var(--gc-border)] p-4 overflow-hidden">
                                <Image
                                    src={leadDeal.thumb}
                                    alt={leadDeal.name}
                                    width={220}
                                    height={180}
                                    unoptimized
                                    className="max-h-full w-auto object-contain group-hover:scale-105 transition-transform duration-300"
                                />
                            </div>

                            <div className="space-y-1.5">
                                <h3 className="font-heading font-semibold text-base text-[var(--gc-ink)] line-clamp-1 group-hover:text-[#008236] transition-colors">
                                    {leadDeal.name}
                                </h3>
                                <div className="flex items-baseline gap-2.5 tabular-nums">
                                    <span className="font-heading font-bold text-xl text-[var(--gc-ink)]">
                                        {formatPrice(leadDeal.pPrice)}
                                    </span>
                                    <span className="text-sm text-[var(--gc-muted)] line-through">
                                        {formatPrice(leadDeal.pMrp)}
                                    </span>
                                    <span className="text-xs font-semibold text-[#008236] dark:text-[#22C55E]">
                                        Save {formatPrice(leadDeal.pMrp - leadDeal.pPrice)}
                                    </span>
                                </div>
                            </div>
                        </Link>
                    )}

                    {/* Secondary Deals Stack (7 cols) */}
                    <div className="lg:col-span-7 flex flex-col justify-between gap-3.5">
                        {otherDeals.map((item) => (
                            <Link
                                key={item.id}
                                href={`/product/${item.id}`}
                                className="group flex items-center gap-4 p-3.5 sm:p-4 rounded-2xl bg-[var(--gc-paper)] border border-[var(--gc-border)] hover:border-[#00A63E]/60 hover:bg-[var(--gc-white)] transition-all flex-1"
                            >
                                <div className="size-18 sm:size-20 rounded-xl bg-[var(--gc-white)] border border-[var(--gc-border)] p-2 shrink-0 flex items-center justify-center overflow-hidden">
                                    <Image
                                        src={item.thumb}
                                        alt={item.name}
                                        width={80}
                                        height={80}
                                        unoptimized
                                        className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-200"
                                    />
                                </div>
                                <div className="min-w-0 flex-1 space-y-1">
                                    <div className="flex items-center gap-2">
                                        <span className="px-2 py-0.5 rounded-md bg-[#F59E0B] text-[#1E2939] text-[10px] font-bold tabular-nums">
                                            {item.discount}% OFF
                                        </span>
                                        <span className="text-[11px] text-[var(--gc-muted)] truncate">
                                            Save {formatPrice(item.pMrp - item.pPrice)}
                                        </span>
                                    </div>
                                    <p className="font-heading font-semibold text-sm text-[var(--gc-ink)] truncate group-hover:text-[#008236] transition-colors">
                                        {item.name}
                                    </p>
                                    <div className="flex items-baseline gap-2 tabular-nums">
                                        <span className="font-heading font-bold text-base text-[var(--gc-ink)]">
                                            {formatPrice(item.pPrice)}
                                        </span>
                                        <span className="text-xs text-[var(--gc-muted)] line-through">
                                            {formatPrice(item.pMrp)}
                                        </span>
                                    </div>
                                </div>
                                <ArrowRight size={16} className="text-[var(--gc-muted)] group-hover:text-[#00A63E] group-hover:translate-x-0.5 transition-all shrink-0" />
                            </Link>
                        ))}
                    </div>
                </div>
            </div>
        </section>
    )
}
