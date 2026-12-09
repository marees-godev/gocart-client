'use client'

import React, { useMemo } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useSelector } from 'react-redux'
import { ArrowRight, ChevronRight, Sparkles, ShieldCheck, Zap, Truck, Star, Flame } from 'lucide-react'
import { assets } from '@/assets/assets'
import CategoriesMarquee from './CategoriesMarquee'
import { useCurrency } from '@/lib/features/currency/useCurrency'

const Hero = () => {
    const { formatPrice } = useCurrency()
    const products = useSelector((state) => state.product?.list || [])

    // Real dynamic catalog pricing & discounts derived directly from verified products
    const { minPrice, maxDiscount, topRatedStartingPrice } = useMemo(() => {
        if (!Array.isArray(products) || products.length === 0) {
            return { minPrice: null, maxDiscount: null, topRatedStartingPrice: null }
        }

        const validPrices = products
            .map(p => typeof p.price === 'number' ? p.price : parseFloat(p.price) || 0)
            .filter(p => p > 0)

        const minP = validPrices.length > 0 ? Math.min(...validPrices) : null

        const validDiscounts = products.map(p => {
            const pPrice = typeof p.price === 'number' ? p.price : parseFloat(p.price) || 0
            const pMrp = typeof p.mrp === 'number' ? p.mrp : parseFloat(p.mrp) || 0
            return pMrp > pPrice ? Math.round(((pMrp - pPrice) / pMrp) * 100) : 0
        }).filter(d => d > 0)

        const maxD = validDiscounts.length > 0 ? Math.max(...validDiscounts) : null

        const topRated = products.filter(p => (typeof p.avgRating === 'number' && p.avgRating > 0) || (Array.isArray(p.rating) && p.rating.length > 0))
        const topRatedPrices = (topRated.length > 0 ? topRated : products)
            .map(p => typeof p.price === 'number' ? p.price : parseFloat(p.price) || 0)
            .filter(p => p > 0)
        const topRatedMin = topRatedPrices.length > 0 ? Math.min(...topRatedPrices) : minP

        return { minPrice: minP, maxDiscount: maxD, topRatedStartingPrice: topRatedMin }
    }, [products])

    return (
        <div className='max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8'>
            <div className='grid grid-cols-1 xl:grid-cols-12 gap-4 my-3 sm:my-5'>
                {/* Main Hero Showcase Banner */}
                <div className='xl:col-span-8 min-w-0 relative bg-gradient-to-br from-black via-green-950/90 to-green-800 text-white rounded-3xl px-5 sm:px-8 pt-6 sm:pt-8 pb-0 shadow-lg border border-green-700/40 overflow-hidden group'>
                    {/* Subtle Dot Grid & Ambient Glow Orbs */}
                    <div
                        className='absolute inset-0 opacity-30 pointer-events-none'
                        style={{
                            backgroundImage: 'radial-gradient(circle at 1px 1px, rgba(34,197,94,0.22) 1px, transparent 0)',
                            backgroundSize: '24px 24px',
                        }}
                    />
                    <div className='absolute -top-24 -left-24 w-80 h-80 rounded-full bg-green-600/15 blur-3xl pointer-events-none' />
                    <div className='absolute -bottom-24 -right-12 w-96 h-96 rounded-full bg-green-500/20 blur-3xl pointer-events-none' />

                    <div className='relative z-10 flex flex-col md:flex-row items-center justify-center gap-2 lg:gap-4 xl:min-h-[410px]'>
                        {/* Left Content */}
                        <div className='flex-1 min-w-0 max-w-lg pb-6 sm:pb-8 space-y-4'>
                            {/* Offer Badge */}
                            <Link
                                href='/shop'
                                className='inline-flex items-center gap-2.5 bg-white/10 backdrop-blur-md text-slate-100 border border-white/15 pr-4 p-1 rounded-full text-xs font-semibold shadow-xs hover:bg-white/15 transition'
                            >
                                <span className='bg-green-600 text-white px-2.5 py-0.5 rounded-full text-[10px] uppercase font-bold tracking-wider'>
                                    Offer
                                </span>
                                Free Express Delivery Above {formatPrice(499)}
                                <ChevronRight size={14} className='text-green-400 group-hover:translate-x-0.5 transition-transform' />
                            </Link>

                            {/* High-Impact Headline */}
                            <div>
                                <h1 className='text-3xl sm:text-4xl lg:text-[42px] font-extrabold leading-[1.12] tracking-tight text-white'>
                                    Next-Level Tech. <br />
                                    <span className='text-green-400'>
                                        Everyday Prices.
                                    </span>
                                </h1>
                                <p className='text-slate-300 text-sm leading-relaxed max-w-md mt-2.5'>
                                    Curated audio, wearables, and lifestyle essentials from verified merchants — delivered fast to your door.
                                </p>
                            </div>

                            {/* Trust Highlights */}
                            <div className='flex items-center gap-2.5 text-xs text-slate-200 flex-wrap font-medium'>
                                <span className='inline-flex items-center gap-1.5 bg-white/10 px-3 py-1.5 rounded-full border border-white/10'>
                                    <ShieldCheck size={14} className='text-green-400' /> Verified Authentic
                                </span>
                                <span className='inline-flex items-center gap-1.5 bg-white/10 px-3 py-1.5 rounded-full border border-white/10'>
                                    <Truck size={14} className='text-green-400' /> Same-Day Dispatch
                                </span>
                                <span className='inline-flex items-center gap-1.5 bg-white/10 px-3 py-1.5 rounded-full border border-white/10'>
                                    <Zap size={14} className='text-green-400' /> 7-Day Easy Returns
                                </span>
                            </div>

                            {/* Pricing & CTA Stack */}
                            <div className='space-y-3 pt-1'>
                                <div className='inline-flex items-center gap-3 bg-white/5 border border-white/10 rounded-2xl px-3.5 py-2'>
                                    <div className='flex items-baseline gap-2'>
                                        <span className='text-[10px] uppercase tracking-wider text-slate-400 font-semibold'>
                                            Starts from
                                        </span>
                                        <span className='text-2xl font-extrabold text-white leading-none'>
                                            {minPrice !== null ? formatPrice(minPrice) : formatPrice(80)}
                                        </span>
                                    </div>
                                    {maxDiscount ? (
                                        <span className='text-[11px] font-bold text-green-300 bg-green-500/20 border border-green-500/30 px-2.5 py-0.5 rounded-full whitespace-nowrap'>
                                            Up to {maxDiscount}% OFF
                                        </span>
                                    ) : null}
                                </div>

                                <div className='flex items-center gap-2.5 flex-wrap'>
                                    <Link
                                        href='/shop'
                                        className='inline-flex items-center gap-2 bg-green-600 hover:bg-green-500 text-white font-bold text-sm py-3 px-6 rounded-2xl shadow-md shadow-green-950/50 hover:shadow-lg active:scale-95 transition-all'
                                    >
                                        Shop Catalog <ArrowRight size={16} />
                                    </Link>
                                    <Link
                                        href='/best-selling'
                                        className='inline-flex items-center gap-2 bg-gradient-to-r from-orange-600/25 to-amber-500/20 hover:from-orange-600/40 hover:to-amber-500/35 text-orange-100 hover:text-white border border-orange-500/50 hover:border-orange-400 backdrop-blur-md font-semibold text-sm py-3 px-5 rounded-2xl shadow-sm shadow-orange-950/40 transition-all active:scale-95 group/best'
                                    >
                                        <Flame size={15} className='text-orange-400 fill-orange-400/30 group-hover/best:scale-110 transition-transform' />
                                        <span>Best Sellers</span>
                                        <ChevronRight size={15} className='text-orange-400 group-hover/best:translate-x-0.5 transition-transform' />
                                    </Link>
                                </div>
                            </div>
                        </div>

                        {/* Right Model Visual with Backdrop Halo & Floating Cards */}
                        <div className='relative flex items-end justify-center self-end shrink-0 pt-2 sm:pl-4 sm:pr-2'>
                            {/* Soft Green Studio Halo behind model */}
                            <div className='absolute bottom-4 w-72 h-72 sm:w-88 sm:h-88 rounded-full bg-green-500/20 blur-2xl pointer-events-none' />
                            <div className='hidden sm:block absolute bottom-6 w-72 h-72 lg:w-84 lg:h-84 rounded-full border border-green-500/30 bg-green-950/40 backdrop-blur-[2px] pointer-events-none' />

                            {/* Floating Top-Left Micro Badge */}
                            <Link
                                href='/shop'
                                className='hidden sm:flex items-center gap-2 absolute top-4 -left-4 lg:-left-6 bg-white/95 hover:bg-white text-slate-800 px-3 py-2 rounded-2xl shadow-lg border border-emerald-100 z-20 text-xs font-bold transition hover:scale-105'
                            >
                                <span className='size-6 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center'>
                                    <Star size={13} className='fill-emerald-600 text-emerald-600' />
                                </span>
                                <div>
                                    <p className='leading-none'>4.9★ Top Rated</p>
                                    <p className='text-[10px] text-slate-500 font-medium mt-0.5'>Verified Merchants</p>
                                </div>
                            </Link>

                            {/* Floating Top-Right Best Selling Badge */}
                            <Link
                                href='/best-selling'
                                className='hidden sm:flex items-center gap-2 absolute top-10 -right-2 lg:-right-3 bg-white/95 hover:bg-white text-slate-800 px-3 py-2 rounded-2xl shadow-lg border border-rose-100 z-20 text-xs font-bold transition hover:scale-105'
                            >
                                <span className='size-6 rounded-lg bg-rose-100 text-rose-600 flex items-center justify-center'>
                                    <Flame size={13} className='fill-rose-500 text-rose-600' />
                                </span>
                                <div>
                                    <p className='leading-none'>Trending Now</p>
                                    <p className='text-[10px] text-slate-500 font-medium mt-0.5'>Best Sellers</p>
                                </div>
                            </Link>

                            {/* Floating Bottom-Left Flash Sale Badge */}
                            <Link
                                href='/shop'
                                className='hidden sm:flex items-center gap-2 absolute bottom-6 -left-4 lg:-left-6 bg-white/95 hover:bg-white text-slate-800 px-3 py-2 rounded-2xl shadow-lg border border-amber-100 z-20 text-xs font-bold transition hover:scale-105'
                            >
                                <span className='size-6 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center'>
                                    <Sparkles size={13} className='text-amber-600' />
                                </span>
                                <div>
                                    <p className='leading-none'>{maxDiscount ? `Save Up to ${maxDiscount}%` : 'Flash Deals'}</p>
                                    <p className='text-[10px] text-slate-500 font-medium mt-0.5'>Limited-Time Drop</p>
                                </div>
                            </Link>

                            <Image
                                className='relative z-10 w-full max-w-[260px] sm:max-w-[300px] lg:max-w-[325px] drop-shadow-2xl group-hover:scale-[1.02] transition-transform duration-500'
                                src={assets.hero_model_img}
                                alt="GoCart Premium Shopping"
                                priority
                            />
                        </div>
                    </div>
                </div>

                {/* Right Side Cards (GoCart Dark Green + Black Gradients with Lifestyle Models) */}
                <div className='xl:col-span-4 min-w-0 flex flex-col md:flex-row xl:flex-col gap-4 w-full'>
                    {/* Card 1: Best Selling Spotlight (Dark Green to Black) */}
                    <Link
                        href='/best-selling'
                        className='flex-1 flex items-center justify-between w-full bg-gradient-to-r from-green-900 via-green-950 to-black text-white rounded-3xl p-5 sm:p-6 relative overflow-hidden border border-green-700/40 shadow-md group hover:shadow-lg hover:border-green-500/60 transition-all duration-300 cursor-pointer min-h-[195px]'
                    >
                        <div className='space-y-1.5 z-10 min-w-0 max-w-[58%]'>
                            <span className='inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider bg-green-600 text-white px-2.5 py-0.5 rounded-full shadow-xs'>
                                <Star size={10} className='fill-white text-white' /> Most Loved
                            </span>
                            <h3 className='text-lg sm:text-xl font-extrabold tracking-tight text-white'>Studio Sound &amp; Audio</h3>
                            <p className='text-xs text-slate-300 font-medium'>
                                Headphones &amp; buds from <span className='font-bold text-green-400'>{topRatedStartingPrice !== null ? formatPrice(topRatedStartingPrice) : (minPrice !== null ? formatPrice(minPrice) : formatPrice(80))}</span>
                            </p>
                            <span className='inline-flex items-center gap-1.5 text-xs font-bold text-green-400 pt-1 group-hover:translate-x-1.5 transition-transform'>
                                Explore top picks <ArrowRight size={14} />
                            </span>
                        </div>
                        <div className='absolute right-6 top-1/2 -translate-y-1/2 w-36 h-36 rounded-full bg-green-400/20 blur-2xl pointer-events-none' />
                        <div
                            className='absolute right-0 top-0 bottom-0 w-[58%] overflow-hidden pointer-events-none'
                            style={{
                                maskImage: 'linear-gradient(to right, transparent 0%, rgba(0,0,0,0.55) 22%, black 48%)',
                                WebkitMaskImage: 'linear-gradient(to right, transparent 0%, rgba(0,0,0,0.55) 22%, black 48%)',
                            }}
                        >
                            <Image
                                className='w-full h-full object-cover object-right-top group-hover:scale-105 transition-transform duration-500'
                                src={assets.model_top_rated}
                                alt="Model enjoying Top Rated Studio Headphones"
                            />
                        </div>
                    </Link>

                    {/* Card 2: Flash Discounts Spotlight (Black to Vibrant Dark Green) */}
                    <Link
                        href='/shop'
                        className='flex-1 flex items-center justify-between w-full bg-gradient-to-r from-black via-emerald-950 to-green-900 text-white rounded-3xl p-5 sm:p-6 relative overflow-hidden border border-green-700/40 shadow-md group hover:shadow-lg hover:border-green-500/60 transition-all duration-300 cursor-pointer min-h-[195px]'
                    >
                        <div className='space-y-1.5 z-10 min-w-0 max-w-[58%]'>
                            <span className='inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider bg-green-500/20 border border-green-500/40 text-green-300 px-2.5 py-0.5 rounded-full'>
                                <Sparkles size={10} className='text-green-400' /> Flash Deals
                            </span>
                            <h3 className='text-lg sm:text-xl font-extrabold tracking-tight text-white'>
                                {maxDiscount ? `Save Up to ${maxDiscount}%` : 'Daily Flash Deals'}
                            </h3>
                            <p className='text-xs text-slate-300 font-medium'>Smartwatches &amp; wearable drops</p>
                            <span className='inline-flex items-center gap-1.5 text-xs font-bold text-green-400 pt-1 group-hover:translate-x-1.5 transition-transform'>
                                Grab the deal <ArrowRight size={14} />
                            </span>
                        </div>
                        <div className='absolute right-6 top-1/2 -translate-y-1/2 w-36 h-36 rounded-full bg-green-400/20 blur-2xl pointer-events-none' />
                        <div
                            className='absolute right-0 top-0 bottom-0 w-[58%] overflow-hidden pointer-events-none'
                            style={{
                                maskImage: 'linear-gradient(to right, transparent 0%, rgba(0,0,0,0.55) 22%, black 48%)',
                                WebkitMaskImage: 'linear-gradient(to right, transparent 0%, rgba(0,0,0,0.55) 22%, black 48%)',
                            }}
                        >
                            <Image
                                className='w-full h-full object-cover object-right-top group-hover:scale-105 transition-transform duration-500'
                                src={assets.model_flash_deals}
                                alt="Model showcasing Flash Deals Smartwatch"
                            />
                        </div>
                    </Link>
                </div>
            </div>

            {/* Categories Marquee Carousel */}
            <CategoriesMarquee />
        </div>
    )
}

export default Hero
