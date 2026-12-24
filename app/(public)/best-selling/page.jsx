'use client'

import React, { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useSelector } from 'react-redux'
import { Flame, Sparkles, TrendingUp, ArrowLeft, SlidersHorizontal } from 'lucide-react'
import ProductCard from '@/components/ProductCard'
import DynamicLoader from '@/components/DynamicLoader'
import PromoCarouselBanner from '@/components/PromoCarouselBanner'
import { assets } from '@/assets/assets'
import { graphqlRequest } from '@/lib/apiClient'
import { GET_PRODUCTS_QUERY, GET_CATEGORIES_QUERY } from '@/lib/graphql/product'
import { GET_POPULAR_PRODUCTS_QUERY } from '@/lib/graphql/personalization'
import { normalizeProduct } from '@/lib/features/product/productSlice'
import CustomSelect from '@/components/CustomSelect'
import { TapPillGlide, StageFocusGroup, SkeletonHandoff } from '@/components/motion'

export default function BestSellingPage() {
    const reduxProducts = useSelector((state) => state.product.list)
    const reduxCategories = useSelector((state) => state.product.categories || [])
    const categoriesLoaded = useSelector((state) => state.product.categoriesLoaded)
    const reduxLoading = useSelector((state) => state.product.loading)

    const [popularEntries, setPopularEntries] = useState([])
    const [catalogProducts, setCatalogProducts] = useState([])
    const [categories, setCategories] = useState([])
    const [loading, setLoading] = useState(true)
    const [selectedCategory, setSelectedCategory] = useState('ALL')
    const [sortMode, setSortMode] = useState('POPULARITY') // POPULARITY | RATING | PRICE_ASC | PRICE_DESC

    useEffect(() => {
        let cancelled = false

        const loadBestSelling = async () => {
            // Only show blocking loader if we don't already have Redux products
            if (!reduxProducts || reduxProducts.length === 0) {
                setLoading(true)
            }
            try {
                const tasks = [
                    graphqlRequest(GET_POPULAR_PRODUCTS_QUERY, { limit: 50, offset: 0 }),
                ]
                const needProducts = !reduxProducts || reduxProducts.length === 0
                const needCategories = !categoriesLoaded || reduxCategories.length === 0

                if (needProducts) {
                    tasks.push(graphqlRequest(GET_PRODUCTS_QUERY, { filter: { limit: 100, offset: 0 } }))
                }
                if (needCategories) {
                    tasks.push(graphqlRequest(GET_CATEGORIES_QUERY, { limit: 50 }))
                }

                const results = await Promise.allSettled(tasks)
                if (cancelled) return

                let idx = 0
                const popRes = results[idx++]
                if (popRes?.status === 'fulfilled') {
                    const pops = popRes.value?.popularProducts?.products || []
                    setPopularEntries(pops)
                }

                if (needProducts) {
                    const prodRes = results[idx++]
                    if (prodRes?.status === 'fulfilled') {
                        const prods = prodRes.value?.products?.products || []
                        setCatalogProducts(prods.filter((p) => !p.deletedAt).map(normalizeProduct))
                    }
                }

                if (needCategories) {
                    const catRes = results[idx++]
                    if (catRes?.status === 'fulfilled') {
                        const cats = catRes.value?.categories?.categories || []
                        setCategories(cats.filter((c) => c.isActive !== false))
                    }
                }
            } finally {
                if (!cancelled) setLoading(false)
            }
        }

        loadBestSelling()
        return () => {
            cancelled = true
        }
    }, [categoriesLoaded, reduxCategories.length, reduxProducts.length])

    const effectiveCategories = categories.length > 0 ? categories : reduxCategories

    const categoryMap = useMemo(() => {
        const map = new Map()
        effectiveCategories.forEach((c) => map.set(String(c.id), c.name))
        return map
    }, [effectiveCategories])

    const sourceProducts = reduxProducts.length > 0 ? reduxProducts : catalogProducts

    const rankedProducts = useMemo(() => {
        if (!sourceProducts || sourceProducts.length === 0) return []

        const scoreById = new Map(
            popularEntries.map((entry, idx) => [
                String(entry.productId),
                {
                    score: Number(entry.popularityScore) || 0,
                    rank: idx + 1,
                },
            ])
        )

        const enriched = sourceProducts.map((p) => {
            const pop = scoreById.get(String(p.id))
            const resolvedCategory =
                p.category?.name ||
                (typeof p.category === 'string' && p.category) ||
                categoryMap.get(String(p.categoryId)) ||
                'General'
            return {
                ...p,
                _popularityScore: pop ? pop.score : 0,
                _popularityRank: pop ? pop.rank : Number.MAX_SAFE_INTEGER,
                _categoryName: resolvedCategory,
            }
        })

        const filtered = enriched.filter((p) => {
            if (selectedCategory === 'ALL') return true
            return p._categoryName.toLowerCase() === selectedCategory.toLowerCase()
        })

        return filtered.sort((a, b) => {
            if (sortMode === 'RATING') {
                return (parseFloat(b.avgRating) || 0) - (parseFloat(a.avgRating) || 0)
            }
            if (sortMode === 'PRICE_ASC') {
                return (parseFloat(a.price) || 0) - (parseFloat(b.price) || 0)
            }
            if (sortMode === 'PRICE_DESC') {
                return (parseFloat(b.price) || 0) - (parseFloat(a.price) || 0)
            }
            // POPULARITY default: backend popularProducts rank first, then rating/price
            if (a._popularityRank !== b._popularityRank) {
                return a._popularityRank - b._popularityRank
            }
            if (b._popularityScore !== a._popularityScore) {
                return b._popularityScore - a._popularityScore
            }
            return (parseFloat(b.avgRating) || 0) - (parseFloat(a.avgRating) || 0)
        })
    }, [sourceProducts, popularEntries, categoryMap, selectedCategory, sortMode])

    const availableCategories = useMemo(() => {
        const names = new Set()
        sourceProducts.forEach((p) => {
            const name =
                p.category?.name ||
                (typeof p.category === 'string' && p.category) ||
                categoryMap.get(String(p.categoryId))
            if (name) names.add(name)
        })
        return ['ALL', ...Array.from(names)]
    }, [sourceProducts, categoryMap])

    const isLoading = loading && sourceProducts.length === 0 && reduxLoading

    return (
        <div className="min-h-[75vh] max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
            {/* Auto-Sliding Best Sellers Editorial Carousel */}
            <PromoCarouselBanner
                rightStat={{ label: 'Ranked Items', value: rankedProducts.length }}
                slides={[
                    {
                        id: 'bs-audio',
                        badge: 'Most Popular • Audio',
                        title: 'Top-Rated Studio & Wireless Audio',
                        subtitle: 'Customer-favorite headphones and earbuds ranked by verified orders and ratings.',
                        image: assets.hero_slide_women_audio,
                        alt: 'Woman wearing top-rated studio headphones',
                        ctaHref: '/shop?category=Headphones',
                        ctaLabel: 'Browse Audio Picks',
                        isLight: true,
                        containerClass: 'bg-[var(--gc-white)] border-[var(--gc-border)]',
                    },
                    {
                        id: 'bs-watch',
                        badge: 'Trending • Wearables',
                        title: 'Smartwatches Everyone Loves',
                        subtitle: 'Sleek everyday timepieces with live stock and fast dispatch from verified sellers.',
                        image: assets.hero_slide_women_watch,
                        alt: 'Woman showcasing trending smartwatch',
                        ctaHref: '/shop?category=Watch',
                        ctaLabel: 'Explore Watches',
                        isLight: false,
                        containerClass: 'bg-[#1E2939] border-slate-700/60',
                    },
                    {
                        id: 'bs-tech',
                        badge: 'Best Sellers • Tech',
                        title: 'Daily Essentials & Tech Drops',
                        subtitle: 'High-demand gadgets and accessories from verified GoCart stores.',
                        image: assets.hero_slide_men_tech,
                        alt: 'Duo wearing wireless earbuds and smartwatches',
                        ctaHref: '/shop',
                        ctaLabel: 'View Full Catalog',
                        isLight: false,
                        containerClass: 'bg-[#0F172A] border-slate-700/60',
                    },
                ]}
            />

            {/* Filter & Sort Controls */}
            <div className="sticky top-[68px] z-20 flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6 rounded-2xl border border-slate-200/80 bg-white/90 backdrop-blur-md px-4 py-3 shadow-xs">
                <div className="overflow-x-auto pb-1 lg:pb-0 no-scrollbar">
                    <TapPillGlide
                        activeId={selectedCategory}
                        onChange={(cat) => setSelectedCategory(cat)}
                        className="bg-slate-100 p-1 rounded-full gap-0.5"
                        pillClassName="bg-emerald-600 shadow-xs rounded-full"
                        activeTextClass="text-white font-bold"
                        inactiveTextClass="text-slate-600 hover:text-slate-900 font-semibold"
                        itemClassName="px-3.5 py-1.5 rounded-full text-xs whitespace-nowrap cursor-pointer"
                        items={availableCategories.map((cat) => ({
                            id: cat,
                            label: cat === 'ALL' ? 'All Categories' : cat,
                        }))}
                    />
                </div>

                <div className="flex items-center gap-2 shrink-0">
                    <SlidersHorizontal size={14} className="text-slate-400" />
                    <CustomSelect
                        variant="pill"
                        value={sortMode}
                        onChange={(val) => setSortMode(val)}
                        options={[
                            { value: 'POPULARITY', label: 'Sort: Popularity Score' },
                            { value: 'RATING', label: 'Sort: Highest Rated' },
                            { value: 'PRICE_ASC', label: 'Sort: Price Low to High' },
                            { value: 'PRICE_DESC', label: 'Sort: Price High to Low' },
                        ]}
                    />
                </div>
            </div>

            {/* Product Grid */}
            <SkeletonHandoff
                loading={isLoading}
                skeleton={<DynamicLoader preset="best-selling" variant="grid" count={10} />}
            >
                {rankedProducts.length === 0 ? (
                    <div className="bg-white border border-slate-200 rounded-3xl p-12 text-center space-y-3">
                        <p className="text-base font-bold text-slate-800">No best-selling products found</p>
                        <p className="text-xs text-slate-500">Try selecting a different category or browse the full catalog.</p>
                        <Link
                            href="/shop"
                            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition"
                        >
                            Explore All Products
                        </Link>
                    </div>
                ) : (
                    <StageFocusGroup className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 sm:gap-5">
                        {rankedProducts.map((product, index) => (
                            <div key={product.id || index} className="relative flex">
                                {index < 3 && sortMode === 'POPULARITY' && (
                                    <span className="absolute top-3 right-3 z-20 px-2.5 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-extrabold shadow-md pointer-events-none">
                                        #{index + 1} Best Seller
                                    </span>
                                )}
                                <ProductCard product={product} />
                            </div>
                        ))}
                    </StageFocusGroup>
                )}
            </SkeletonHandoff>
        </div>
    )
}
