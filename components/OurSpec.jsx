'use client'

import React from 'react'
import { Truck, RefreshCw, ShieldCheck } from 'lucide-react'
import { useCurrency } from '@/lib/features/currency/useCurrency'

export default function OurSpecs() {
    const { formatPrice } = useCurrency()

    const specs = [
        {
            icon: Truck,
            title: `Free Delivery Above ${formatPrice(499)}`,
            description: 'Orders above ₹499 ship free on standard delivery. Track every step from dispatch to your door.',
        },
        {
            icon: RefreshCw,
            title: '7-Day Easy Returns',
            description: 'Changed your mind or got the wrong fit? Request a return within 7 days right from your orders page.',
        },
        {
            icon: ShieldCheck,
            title: 'Verified Local & Online Stores',
            description: 'Every merchant on GoCart goes through store verification before listing products.',
        },
    ]

    return (
        <section className='gc-container py-4 select-none'>
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
                <div className="space-y-2 max-w-xl">
                    <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#008236] dark:text-[#22C55E]">
                        <span className="size-2 rounded-full bg-[#00A63E]" aria-hidden="true" />
                        How GoCart Works
                    </div>
                    <h2 className="font-heading text-2xl sm:text-3xl font-bold text-[var(--gc-ink)] tracking-tight">
                        Simple rules, no fine print.
                    </h2>
                </div>
                <p className="text-xs sm:text-sm text-[var(--gc-muted)] max-w-md">
                    Clear delivery thresholds, straightforward returns, and verified merchants on every order.
                </p>
            </div>

            <div className='grid grid-cols-1 md:grid-cols-3 gap-5'>
                {specs.map((spec, index) => {
                    const Icon = spec.icon
                    return (
                        <div
                            key={index}
                            className='p-6 sm:p-7 flex flex-col items-start gap-4 bg-[var(--gc-white)] rounded-2xl border border-[var(--gc-border)] shadow-[var(--gc-shadow-xs)]'
                        >
                            <div className='size-11 flex items-center justify-center rounded-xl bg-[var(--gc-green-wash)] border border-[#00A63E]/20 text-[#008236] dark:text-[#22C55E]'>
                                <Icon size={20} strokeWidth={2} />
                            </div>
                            <div className='space-y-1.5'>
                                <h3 className='font-heading text-[var(--gc-ink)] font-semibold text-base'>
                                    {spec.title}
                                </h3>
                                <p className='text-xs sm:text-sm text-[var(--gc-muted)] leading-relaxed'>
                                    {spec.description}
                                </p>
                            </div>
                        </div>
                    )
                })}
            </div>
        </section>
    )
}
