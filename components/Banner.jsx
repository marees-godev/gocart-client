'use client'
import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import toast from 'react-hot-toast'
import { RevealMask, MagneticButton, PulseConfirm, usePulseConfirm } from './motion'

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
            : `Unlock special savings — use code ${PROMO_COUPON_CODE} at checkout`)
        : 'Free delivery on orders over ₹500 — apply verified store coupons at checkout'

    return (
        <div className="w-full py-1.5 text-xs sm:text-sm text-white bg-gradient-to-r from-black via-neutral-900 to-green-900 border-b border-green-700/50">
            <div className='max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3'>
                <div className="flex items-center gap-2.5 min-w-0">
                    <span className="px-2.5 py-0.5 rounded-full bg-green-600 text-white text-[10px] font-bold uppercase tracking-wider shrink-0">
                        {hasPromoCoupon ? PROMO_COUPON_CODE : 'FREE SHIPPING'}
                    </span>
                    <p className="font-medium text-slate-100 truncate">
                        {bannerMessage}
                    </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                    {hasPromoCoupon ? (
                        <PulseConfirm active={pulsing}>
                            <MagneticButton
                                onClick={handleClaim}
                                type="button"
                                className="font-bold text-xs text-neutral-950 bg-green-500 hover:bg-green-400 px-4 py-1.5 rounded-full shadow-xs cursor-pointer max-sm:hidden"
                            >
                                Claim Offer
                            </MagneticButton>
                        </PulseConfirm>
                    ) : (
                        <MagneticButton
                            as={Link}
                            href="/shop"
                            className="font-bold text-xs text-neutral-950 bg-green-500 hover:bg-green-400 px-4 py-1.5 rounded-full shadow-xs max-sm:hidden"
                        >
                            Shop Now
                        </MagneticButton>
                    )}
                    <button
                        onClick={handleDismiss}
                        type="button"
                        aria-label="Dismiss announcement banner"
                        className="p-1.5 rounded-full text-slate-300 hover:text-white hover:bg-white/15 transition cursor-pointer"
                    >
                        <svg width="12" height="12" viewBox="0 0 14 14" fill="none" xmlns="http://www.w3.org/2000/svg">
                            <rect y="12.532" width="17.498" height="2.1" rx="1.05" transform="rotate(-45.74 0 12.532)" fill="currentColor" />
                            <rect x="12.533" y="13.915" width="17.498" height="2.1" rx="1.05" transform="rotate(-135.74 12.533 13.915)" fill="currentColor" />
                        </svg>
                    </button>
                </div>
            </div>
        </div>
    )
}
