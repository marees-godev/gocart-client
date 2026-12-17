'use client'

import React, { useMemo } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useSelector } from 'react-redux'
import { ArrowRight, Star, Flame, Music, Music2, ShoppingBag, Tag, Zap } from 'lucide-react'
import { assets } from '@/assets/assets'
import { useCurrency } from '@/lib/features/currency/useCurrency'

export default function SpotlightBanners() {
    const { formatPrice } = useCurrency()
    const products = useSelector((state) => state.product?.list || [])

    const { audioStats, dealsStats } = useMemo(() => {
        if (!Array.isArray(products) || products.length === 0) {
            return {
                audioStats: { count: 0, minPrice: null },
                dealsStats: { count: 0, maxDiscount: null },
            }
        }

        const audioItems = products.filter((p) => {
            const cat = String(p.category?.name || p.category || '').toLowerCase()
            const name = String(p.name || '').toLowerCase()
            return cat.includes('headphone') || cat.includes('earbud') || cat.includes('speaker') || name.includes('headphone') || name.includes('earbud')
        })
        const audioPool = audioItems.length > 0 ? audioItems : products
        const audioPrices = audioPool.map((p) => Number(p.price) || 0).filter((v) => v > 0)

        const discounted = products
            .map((p) => {
                const price = Number(p.price) || 0
                const mrp = Number(p.mrp) || 0
                return mrp > price && mrp > 0 ? Math.round(((mrp - price) / mrp) * 100) : 0
            })
            .filter((d) => d > 0)

        return {
            audioStats: {
                count: audioItems.length || products.length,
                minPrice: audioPrices.length > 0 ? Math.min(...audioPrices) : null,
            },
            dealsStats: {
                count: discounted.length || products.length,
                maxDiscount: discounted.length > 0 ? Math.max(...discounted) : null,
            },
        }
    }, [products])

    return (
        <div className='max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8'>
            <div className='grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6'>
                {/* Spotlight 1: Rich Emerald-Teal Studio Card with Luminous Halo */}
                <Link
                    href='/best-selling'
                    className='flex items-center justify-between w-full bg-gradient-to-br from-emerald-700 via-teal-700 to-emerald-900 text-white rounded-3xl p-6 sm:p-8 relative overflow-hidden border border-emerald-400/35 shadow-md group hover:shadow-xl hover:-translate-y-0.5 hover:border-emerald-300/70 transition-all duration-300 cursor-pointer min-h-[225px]'
                >
                    {/* Soft Ambient Studio Glows */}
                    <div className='absolute -left-12 -top-12 w-56 h-56 rounded-full bg-emerald-400/20 blur-3xl pointer-events-none' />
                    <div className='absolute right-6 bottom-0 w-56 h-56 rounded-full bg-lime-300/20 blur-3xl pointer-events-none' />

                    <div className='space-y-2.5 z-10 min-w-0 max-w-[56%]'>
                        <span className='inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider bg-white/15 backdrop-blur-md border border-white/25 text-white px-3 py-1 rounded-full'>
                            <Star size={10} className='fill-lime-300 text-lime-300' /> Most Loved • {audioStats.count} Picks
                        </span>
                        <h3 className='text-2xl sm:text-[26px] font-extrabold tracking-tight text-white leading-tight'>
                            Studio Sound &amp; Audio
                        </h3>
                        <p className='text-xs sm:text-sm text-emerald-100/90 font-medium'>
                            Starting from{' '}
                            <span className='font-extrabold text-lime-300'>
                                {audioStats.minPrice !== null ? formatPrice(audioStats.minPrice) : formatPrice(80)}
                            </span>
                        </p>
                        <div className='pt-1.5'>
                            <span className='inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white group-hover:bg-lime-300 text-slate-950 text-xs font-extrabold shadow-md transition-all'>
                                Explore Top Picks <ArrowRight size={14} className='group-hover:translate-x-0.5 transition-transform' />
                            </span>
                        </div>
                    </div>

                    {/* Clean Cutout Framed Inside a Glowing Studio Halo with Subtle Music Accents */}
                    <div className='absolute right-2 sm:right-5 bottom-0 top-2 w-[44%] flex items-end justify-center pointer-events-none'>
                        {/* Soft Outer Glow */}
                        <div className='absolute bottom-1 w-52 h-52 rounded-full bg-gradient-to-tr from-emerald-300/45 via-teal-200/35 to-lime-300/50 blur-xl group-hover:scale-110 transition-transform duration-500' />
                        {/* Luminous Studio Circle */}
                        <div className='absolute bottom-2 w-44 h-44 sm:w-48 sm:h-48 rounded-full bg-gradient-to-b from-emerald-200/30 via-teal-300/20 to-lime-200/25 border border-white/30 shadow-[0_0_40px_rgba(110,231,183,0.35)] group-hover:scale-105 transition-transform duration-500' />

                        {/* Floating Music Notes & Mini Equalizer */}
                        <span className='absolute top-5 left-2 sm:left-4 z-20 flex h-7 w-7 items-center justify-center rounded-full bg-white/15 backdrop-blur-md border border-white/25 text-lime-300 animate-bounce' style={{ animationDuration: '2.6s' }}>
                            <Music size={13} />
                        </span>
                        <span className='absolute top-8 right-2 sm:right-3 z-20 flex h-6 w-6 items-center justify-center rounded-full bg-white/15 backdrop-blur-md border border-white/25 text-emerald-200 animate-bounce' style={{ animationDuration: '3.1s', animationDelay: '0.4s' }}>
                            <Music2 size={12} />
                        </span>
                        <div className='hidden sm:flex items-end gap-0.5 absolute bottom-6 left-1 z-20 bg-white/15 backdrop-blur-md border border-white/20 rounded-full px-2 py-1.5'>
                            <span className='w-0.5 h-2 rounded-full bg-lime-300 animate-pulse' />
                            <span className='w-0.5 h-3.5 rounded-full bg-emerald-300 animate-pulse' style={{ animationDelay: '0.2s' }} />
                            <span className='w-0.5 h-2.5 rounded-full bg-lime-300 animate-pulse' style={{ animationDelay: '0.4s' }} />
                            <span className='w-0.5 h-3 rounded-full bg-teal-200 animate-pulse' style={{ animationDelay: '0.15s' }} />
                        </div>

                        <Image
                            className='relative z-10 h-full w-auto max-h-[200px] object-contain object-bottom drop-shadow-[0_14px_26px_rgba(6,78,59,0.45)] group-hover:scale-105 transition-transform duration-500'
                            src={assets.hero_model_green_headphones}
                            alt="Smiling model wearing studio headphones"
                        />
                    </div>
                </Link>

                {/* Spotlight 2: Seamless Charcoal-Slate Editorial Card with Studio Halo Disc */}
                <Link
                    href='/shop?discount=10&sort=discount_desc'
                    className='flex items-center justify-between w-full bg-gradient-to-r from-[#161a1d] via-[#1c2125] to-[#23282c] text-white rounded-3xl p-6 sm:p-8 relative overflow-hidden border border-amber-400/30 shadow-md group hover:shadow-xl hover:-translate-y-0.5 hover:border-amber-300/70 transition-all duration-300 cursor-pointer min-h-[225px]'
                >
                    {/* Soft Warm Ambient Glow on Left */}
                    <div className='absolute -left-12 -top-12 w-52 h-52 rounded-full bg-amber-400/10 blur-3xl pointer-events-none' />

                    {/* Right-Anchored Model with Wide Seamless Left Fade */}
                    <div
                        className='absolute right-0 top-0 bottom-0 h-full aspect-[16/9] overflow-hidden pointer-events-none'
                        style={{
                            maskImage: 'linear-gradient(to right, transparent 0%, black 38%)',
                            WebkitMaskImage: 'linear-gradient(to right, transparent 0%, black 38%)',
                        }}
                    >
                        <Image
                            className='object-cover object-bottom brightness-105 group-hover:scale-105 transition-transform duration-700'
                            src={assets.spotlight_flash_deals_model}
                            alt="Smiling woman with shopping bag framed by golden studio halo"
                            fill
                            sizes='(max-width: 768px) 60vw, 440px'
                        />
                    </div>

                    {/* Floating Deal & Shopping Accents Anchored Around the Halo */}
                    <div className='hidden sm:block absolute right-3 sm:right-5 bottom-0 top-2 w-[220px] sm:w-[235px] pointer-events-none z-20'>
                        <span
                            className='absolute top-3 left-3 flex h-7 w-7 items-center justify-center rounded-full bg-amber-400/20 backdrop-blur-md border border-amber-300/45 text-amber-300 shadow-md animate-bounce'
                            style={{ animationDuration: '2.7s' }}
                        >
                            <Tag size={12} />
                        </span>
                        <span
                            className='absolute top-6 right-1 flex h-6 w-6 items-center justify-center rounded-full bg-white/15 backdrop-blur-md border border-white/25 text-amber-200 shadow-md animate-bounce'
                            style={{ animationDuration: '3.2s', animationDelay: '0.4s' }}
                        >
                            <ShoppingBag size={11} />
                        </span>
                        <div className='flex items-center gap-1 absolute bottom-4 left-0 bg-amber-400/20 backdrop-blur-md border border-amber-300/40 rounded-full px-2.5 py-1 text-[10px] font-extrabold text-amber-200 shadow-md'>
                            <Zap size={10} className='fill-amber-300 text-amber-300' />
                            <span>{dealsStats.maxDiscount ? `-${dealsStats.maxDiscount}%` : 'LIVE'}</span>
                        </div>
                    </div>

                    <div className='space-y-2.5 z-10 min-w-0 max-w-[58%]'>
                        <span className='inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider bg-amber-400/20 border border-amber-400/40 text-amber-300 px-3 py-1 rounded-full'>
                            <Flame size={10} className='text-amber-300 fill-amber-300' /> Flash Deals • {dealsStats.count} Live
                        </span>
                        <h3 className='text-2xl sm:text-[26px] font-extrabold tracking-tight text-white leading-tight'>
                            {dealsStats.maxDiscount ? (
                                <>
                                    Save Up to <span className='text-amber-300'>{dealsStats.maxDiscount}%</span>
                                </>
                            ) : (
                                'Daily Flash Deals'
                            )}
                        </h3>
                        <p className='text-xs sm:text-sm text-slate-300/90 font-medium'>
                            Limited-time markdowns across top categories
                        </p>
                        <div className='pt-1.5'>
                            <span className='inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-300 to-amber-400 group-hover:from-amber-200 group-hover:to-amber-300 text-slate-950 text-xs font-extrabold shadow-lg shadow-amber-500/20 transition-all'>
                                Grab the Deal <ArrowRight size={14} className='group-hover:translate-x-0.5 transition-transform' />
                            </span>
                        </div>
                    </div>
                </Link>
            </div>
        </div>
    )
}
