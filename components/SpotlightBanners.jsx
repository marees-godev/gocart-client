'use client'

import React, { useMemo } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useSelector } from 'react-redux'
import { ArrowRight, Tag, Monitor, Lamp, ShoppingBag, Percent } from 'lucide-react'
import { assets } from '@/assets/assets'
import { useCurrency } from '@/lib/features/currency/useCurrency'

export default function SpotlightBanners() {
    const { formatPrice } = useCurrency()
    const products = useSelector((state) => state.product?.list || [])

    const { audioMinPrice, dealsCount, maxDiscount } = useMemo(() => {
        if (!Array.isArray(products) || products.length === 0) {
            return { audioMinPrice: null, dealsCount: 0, maxDiscount: null }
        }

        const audioPrices = products
            .filter((p) => {
                const hay = `${p.name || ''} ${p.category?.name || p.category || ''}`.toLowerCase()
                return hay.includes('headphone') || hay.includes('earbud') || hay.includes('speaker')
            })
            .map((p) => Number(p.price) || 0)
            .filter((v) => v > 0)

        const discounted = products
            .map((p) => {
                const price = Number(p.price) || 0
                const mrp = Number(p.mrp) || 0
                return mrp > price && mrp > 0 ? Math.round(((mrp - price) / mrp) * 100) : 0
            })
            .filter((d) => d > 0)

        return {
            audioMinPrice: audioPrices.length > 0 ? Math.min(...audioPrices) : null,
            dealsCount: discounted.length,
            maxDiscount: discounted.length > 0 ? Math.max(...discounted) : null,
        }
    }, [products])

    return (
        <section className='gc-container'>
            <div className='grid grid-cols-1 md:grid-cols-2 gap-5'>
                {/* Left Card: Seamless Light-Green-Wash Editorial Desk Card */}
                <Link
                    href='/shop?search=monitor'
                    className='relative bg-[#F0FDF4] dark:bg-[#1E293B] border border-[var(--gc-border)] rounded-3xl overflow-hidden shadow-[var(--gc-shadow-xs)] hover:shadow-[var(--gc-shadow-md)] hover:border-[#00A63E]/50 transition-all duration-200 min-h-[260px] flex items-stretch group'
                >
                    {/* Right-Anchored Full-Bleed Photo with Smooth Seamless Left Blend */}
                    <div className='absolute right-0 top-0 bottom-0 w-[62%] overflow-hidden pointer-events-none'>
                        <Image
                            src={assets.shop_banner_workspace}
                            alt='Curated desk and monitor workspace'
                            fill
                            sizes='(max-width: 768px) 65vw, 420px'
                            className='object-cover object-center group-hover:scale-105 transition-transform duration-500'
                        />
                        <div className='absolute inset-y-0 left-0 w-28 bg-gradient-to-r from-[#F0FDF4] via-[#F0FDF4]/80 dark:from-[#1E293B] dark:via-[#1E293B]/80 to-transparent' />
                    </div>

                    {/* Crisp Circular Medallions Framing the Photo in Open Negative Space */}
                    <span
                        className='hidden sm:flex size-9 items-center justify-center rounded-full bg-white/95 dark:bg-[#0F172A]/85 border border-[#E5E7EB] dark:border-slate-700 text-[#008236] dark:text-[#22C55E] shadow-[0_8px_20px_rgba(30,41,57,0.10)] absolute top-5 left-[43%] z-20 gc-float-orbit transition-transform duration-300 group-hover:scale-110'
                        style={{ '--gc-rot': '-6deg', animationDelay: '0s' }}
                    >
                        <Monitor size={15} />
                    </span>
                    <span
                        className='hidden sm:flex size-9 items-center justify-center rounded-full bg-white/95 dark:bg-[#0F172A]/85 border border-[#E5E7EB] dark:border-slate-700 text-[#1E2939] dark:text-white shadow-[0_8px_20px_rgba(30,41,57,0.10)] absolute bottom-5 left-[46%] z-20 gc-float-orbit transition-transform duration-300 group-hover:scale-110'
                        style={{ '--gc-rot': '6deg', animationDelay: '1.6s' }}
                    >
                        <Lamp size={15} />
                    </span>

                    <div className='relative z-10 p-6 sm:p-8 max-w-[60%] flex flex-col justify-between gap-4'>
                        <div className='space-y-2.5'>
                            <span className='inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#008236] dark:text-[#22C55E]'>
                                <span className='size-1.5 rounded-full bg-[#00A63E]' aria-hidden='true' />
                                Desk &amp; Displays
                            </span>
                            <h3 className='font-heading text-2xl sm:text-[26px] font-bold tracking-tight text-[var(--gc-ink)] leading-[1.12]'>
                                Set up your corner.
                            </h3>
                            <p className='text-xs sm:text-sm text-[var(--gc-slate)] dark:text-slate-300 leading-relaxed'>
                                Sharp monitors, warm lamps, and quiet accessories you’ll use every day.
                            </p>
                        </div>
                        <div>
                            <span className='inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1E2939] dark:bg-[#00A63E] group-hover:bg-[#008236] text-white text-xs font-semibold transition-colors shadow-xs'>
                                <span>Explore Desk Gear</span>
                                <ArrowRight size={14} />
                            </span>
                        </div>
                    </div>
                </Link>

                {/* Right Card: Seamless Dark-Ink Deals Card with Bright Medallions */}
                <Link
                    href={dealsCount > 0 ? '/shop?discount=10&sort=discount_desc' : '/shop?category=Headphones'}
                    className='relative bg-[#1E2939] text-white rounded-3xl overflow-hidden border border-slate-700/60 shadow-[var(--gc-shadow-sm)] hover:shadow-[var(--gc-shadow-md)] transition-all duration-200 min-h-[260px] flex items-stretch group'
                >
                    {/* Right-Anchored Model with Smooth Seamless Left Blend */}
                    <div className='absolute right-0 top-0 bottom-0 w-[62%] overflow-hidden pointer-events-none'>
                        <Image
                            src={assets.spotlight_flash_deals_model}
                            alt='Shopper with GoCart deals'
                            fill
                            sizes='(max-width: 768px) 65vw, 420px'
                            className='object-cover object-top group-hover:scale-105 transition-transform duration-500'
                        />
                        <div className='absolute inset-y-0 left-0 w-28 bg-gradient-to-r from-[#1E2939] via-[#1E2939]/80 to-transparent' />
                    </div>

                    {/* Crisp Circular Medallions Framing the Model in Dark Negative Space */}
                    <span
                        className='hidden sm:flex size-9 items-center justify-center rounded-full bg-white/15 backdrop-blur-md border border-white/25 text-[#F59E0B] shadow-[0_8px_20px_rgba(0,0,0,0.3)] absolute top-6 right-[32%] z-20 gc-float-orbit transition-transform duration-300 group-hover:scale-110'
                        style={{ '--gc-rot': '6deg', animationDelay: '0.5s' }}
                    >
                        <Percent size={15} />
                    </span>
                    <span
                        className='hidden sm:flex size-9 items-center justify-center rounded-full bg-white/15 backdrop-blur-md border border-white/25 text-[#22C55E] shadow-[0_8px_20px_rgba(0,0,0,0.3)] absolute bottom-6 right-[35%] z-20 gc-float-orbit transition-transform duration-300 group-hover:scale-110'
                        style={{ '--gc-rot': '-6deg', animationDelay: '2.1s' }}
                    >
                        <ShoppingBag size={15} />
                    </span>

                    <div className='relative z-10 p-6 sm:p-8 max-w-[60%] flex flex-col justify-between gap-4'>
                        <div className='space-y-2.5'>
                            {maxDiscount ? (
                                <span className='inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-[#F59E0B] text-[#1E2939] text-[10px] font-bold uppercase tracking-wider tabular-nums'>
                                    <Tag size={10} />
                                    Up to {maxDiscount}% Off
                                </span>
                            ) : (
                                <span className='inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#22C55E]'>
                                    <span className='size-1.5 rounded-full bg-[#00A63E]' aria-hidden='true' />
                                    Verified Drops
                                </span>
                            )}

                            <h3 className='font-heading text-2xl sm:text-[26px] font-bold tracking-tight text-white leading-[1.12]'>
                                {maxDiscount ? 'Honest markdowns, zero games.' : 'Clean audio for every room.'}
                            </h3>

                            <p className='text-xs sm:text-sm text-slate-300 leading-relaxed'>
                                {maxDiscount && dealsCount > 0
                                    ? `${dealsCount} items genuinely priced below merchant MRP.`
                                    : audioMinPrice
                                        ? `Audio gear starting at ${formatPrice(audioMinPrice)}.`
                                        : 'Speakers and headphones ready to ship.'}
                            </p>
                        </div>

                        <div>
                            <span className='inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#00A63E] group-hover:bg-[#008236] text-white text-xs font-semibold transition-colors shadow-xs'>
                                {maxDiscount ? 'View Price Drops' : 'Shop Audio'} <ArrowRight size={14} />
                            </span>
                        </div>
                    </div>
                </Link>
            </div>
        </section>
    )
}
