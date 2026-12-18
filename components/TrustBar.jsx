'use client'

import React from 'react'
import { Truck, ShieldCheck, CreditCard, RefreshCw, Sparkles } from 'lucide-react'
import { useCurrency } from '@/lib/features/currency/useCurrency'

export default function TrustBar() {
    const { formatPrice } = useCurrency()

    const PERKS = [
        {
            icon: Truck,
            title: 'Free Express Shipping',
            description: `On orders above ${formatPrice(499)} with doorstep tracking`,
            badge: 'Fast Dispatch',
            accent: 'text-[#9A7D52] dark:text-[#B49A70] bg-[#FAF8F4] dark:bg-[#2C2A26] border-[#E4DFD6] dark:border-[#393630]',
        },
        {
            icon: ShieldCheck,
            title: '100% Guaranteed Genuine',
            description: 'Certified merchant quality & verified authenticity',
            badge: 'Verified',
            accent: 'text-[#9A7D52] dark:text-[#B49A70] bg-[#FAF8F4] dark:bg-[#2C2A26] border-[#E4DFD6] dark:border-[#393630]',
        },
        {
            icon: CreditCard,
            title: 'Secured Checkout',
            description: 'Encrypted payments via UPI, Cards & NetBanking',
            badge: '256-bit SSL',
            accent: 'text-[#9A7D52] dark:text-[#B49A70] bg-[#FAF8F4] dark:bg-[#2C2A26] border-[#E4DFD6] dark:border-[#393630]',
        },
        {
            icon: RefreshCw,
            title: '7-Day Easy Returns',
            description: 'Zero questions asked with instant refund options',
            badge: 'Hassle-Free',
            accent: 'text-[#9A7D52] dark:text-[#B49A70] bg-[#FAF8F4] dark:bg-[#2C2A26] border-[#E4DFD6] dark:border-[#393630]',
        },
    ]
    return (
        <div className="max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8 select-none">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 bg-white dark:bg-[#22211F] p-6 sm:p-8 rounded-3xl border border-[#E4DFD6] dark:border-[#393630] shadow-xs">
                {PERKS.map((perk, i) => {
                    const Icon = perk.icon
                    return (
                        <div key={i} className="flex items-start gap-4 p-2 group">
                            <div className={`p-3 rounded-2xl border ${perk.accent} shrink-0 group-hover:scale-110 transition-transform duration-300 shadow-2xs`}>
                                <Icon size={22} strokeWidth={2.2} />
                            </div>
                            <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2 mb-1">
                                    <h4 className="font-bold text-sm text-slate-800">{perk.title}</h4>
                                </div>
                                <p className="text-xs text-slate-500 leading-relaxed font-normal">
                                    {perk.description}
                                </p>
                            </div>
                        </div>
                    )
                })}
            </div>
        </div>
    )
}
