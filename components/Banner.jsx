'use client'
import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import toast from 'react-hot-toast'
import { X } from 'lucide-react'
import { PulseConfirm, usePulseConfirm } from './motion'

const DISMISS_KEY = 'gocart_top_banner_dismissed'

const PROMO_COUPON_CODE = (process.env.NEXT_PUBLIC_PROMO_COUPON_CODE || '').trim()
const PROMO_COUPON_TEXT = (process.env.NEXT_PUBLIC_PROMO_COUPON_TEXT || '').trim()

export default function Banner() {
    const [isOpen, setIsOpen] = useState(false)
    const { pulsing, trigger: triggerPulse } = usePulseConfirm()

    useEffect(() => {
        if (typeof window === 'undefined') return
        const dismissed = sessionStorage.getItem(DISMISS_KEY)
        if (!dismissed) {
            setIsOpen(true)
        }
    }, [])

    const handleDismiss = () => {
        setIsOpen(false)
        if (typeof window !== 'undefined') {
            try {
                sessionStorage.setItem(DISMISS_KEY, '1')
            } catch {}
        }
    }

    const handleClaim = () => {
        if (!PROMO_COUPON_CODE) return
        if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
            navigator.clipboard.writeText(PROMO_COUPON_CODE).catch(() => {})
        }
        triggerPulse()
        toast.success(`Coupon ${PROMO_COUPON_CODE} copied to clipboard!`)
        setTimeout(() => handleDismiss(), 260)
    }

    if (!isOpen) return null

    const hasPromoCoupon = Boolean(PROMO_COUPON_CODE)
    const bannerMessage = hasPromoCoupon
        ? (PROMO_COUPON_TEXT
            ? `${PROMO_COUPON_TEXT} — use code ${PROMO_COUPON_CODE} at checkout`
            : `Apply code ${PROMO_COUPON_CODE} at checkout`)
        : 'Free delivery on orders above ₹499 · 7-day easy returns'

    return (
        <div className="w-full py-2 text-xs sm:text-[13px] text-white bg-[#1E2939] dark:bg-[#0B1120] border-b border-white/10">
            <div className="gc-container flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                    <span
                        className="inline-block size-2 rounded-full bg-[#00A63E] shrink-0"
                        aria-hidden="true"
                    />
                    {hasPromoCoupon && (
                        <span className="px-2 py-0.5 rounded-md bg-[#F59E0B] text-[#1E2939] text-[10px] font-bold uppercase tracking-wider shrink-0">
                            {PROMO_COUPON_CODE}
                        </span>
                    )}
                    <p className="font-medium text-slate-100 truncate">
                        {bannerMessage}
                    </p>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                    {hasPromoCoupon ? (
                        <PulseConfirm active={pulsing}>
                            <button
                                onClick={handleClaim}
                                type="button"
                                className="font-semibold text-xs text-white bg-[#008236] hover:bg-[#00A63E] px-3.5 py-1 rounded-lg transition cursor-pointer max-sm:hidden"
                            >
                                Copy Code
                            </button>
                        </PulseConfirm>
                    ) : (
                        <Link
                            href="/shop"
                            className="font-semibold text-xs text-slate-100 hover:text-white underline underline-offset-4 decoration-[#00A63E] transition max-sm:hidden"
                        >
                            Browse Shop
                        </Link>
                    )}
                    <button
                        onClick={handleDismiss}
                        type="button"
                        aria-label="Dismiss announcement banner"
                        className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
                    >
                        <X size={14} />
                    </button>
                </div>
            </div>
        </div>
    )
}
