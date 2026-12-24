'use client'

import React from 'react'
import { Truck, ShieldCheck, CreditCard, RefreshCw } from 'lucide-react'
import { useCurrency } from '@/lib/features/currency/useCurrency'

export default function TrustBar() {
    const { formatPrice } = useCurrency()

    const PERKS = [
        {
            icon: Truck,
            title: `Free Delivery Above ${formatPrice(499)}`,
            description: 'Standard & express shipping options with live tracking.',
        },
        {
            icon: ShieldCheck,
            title: 'Verified Merchants',
            description: 'Every seller and listing is reviewed before going live.',
        },
        {
            icon: CreditCard,
            title: 'Secure Checkout',
            description: 'Encrypted payments via Razorpay UPI, cards, or COD.',
        },
        {
            icon: RefreshCw,
            title: '7-Day Easy Returns',
            description: 'Simple return requests right from your orders page.',
        },
    ]

    return (
        <div className="gc-container select-none">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 bg-[var(--gc-white)] p-5 sm:p-7 rounded-2xl border border-[var(--gc-border)] shadow-[var(--gc-shadow-xs)]">
                {PERKS.map((perk, i) => {
                    const Icon = perk.icon
                    return (
                        <div key={i} className="flex items-start gap-3.5 p-1">
                            <div className="p-2.5 rounded-xl bg-[var(--gc-green-wash)] border border-[#00A63E]/20 text-[#008236] dark:text-[#22C55E] shrink-0">
                                <Icon size={20} strokeWidth={2} />
                            </div>
                            <div className="min-w-0 flex-1">
                                <h3 className="font-heading font-semibold text-sm text-[var(--gc-ink)] mb-0.5">
                                    {perk.title}
                                </h3>
                                <p className="text-xs text-[var(--gc-muted)] leading-relaxed">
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
