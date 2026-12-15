'use client'

import React, { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useSelector } from 'react-redux'
import { Flame, Sparkles, TrendingUp, ArrowLeft, SlidersHorizontal } from 'lucide-react'
import ProductCard from '@/components/ProductCard'
import DynamicLoader from '@/components/DynamicLoader'
import { graphqlRequest } from '@/lib/apiClient'
import { GET_PRODUCTS_QUERY, GET_CATEGORIES_QUERY } from '@/lib/graphql/product'
import { GET_POPULAR_PRODUCTS_QUERY } from '@/lib/graphql/personalization'
import { normalizeProduct } from '@/lib/features/product/productSlice'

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
        <div className="min-h-[75vh] max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
            {/* Hero Banner */}
            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-black via-green-950 to-emerald-900 text-white p-5 sm:p-7 mb-6 border border-green-700/40 shadow-lg">
                <div
                    className="absolute inset-0 opacity-30 pointer-events-none"
                    style={{
                        backgroundImage: 'radial-gradient(circle at 1px 1px, rgba(34,197,94,0.22) 1px, transparent 0)',
                        backgroundSize: '24px 24px',
                    }}
                />
                <div className="absolute -top-12 -right-12 w-64 h-64 bg-green-600/20 rounded-full blur-3xl pointer-events-none" />
                <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
                    <div className="space-y-2.5 max-w-2xl">
                        <Link
                            href="/shop"
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-green-400 hover:text-green-300 transition"
                        >
                            <ArrowLeft size={14} /> Back to Shop
                        </Link>
                        <div className="flex items-center gap-2 flex-wrap">
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-green-600 text-white text-xs font-bold uppercase tracking-wider">
                                <Flame size={13} className="text-amber-300" /> Trending &amp; Best Sellers
                            </span>
                            {popularEntries.length > 0 && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-green-300 text-[11px] font-semibold">
                                    <TrendingUp size={12} className="text-green-400" /> Live Popularity Ranking
                                </span>
                            )}
                        </div>
                        <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
                            Most Popular &amp; Best Selling Products
                        </h1>
                        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                            Ranked by real-time shopper demand, completed purchases, and customer ratings across GoCart.
                        </p>
                    </div>

                    <div className="flex items-center gap-3 bg-white/85 backdrop-blur-md border border-emerald-200/90 rounded-2xl px-5 py-4 shrink-0 shadow-xs">
                        <Sparkles size={20} className="text-emerald-600 shrink-0" />
                        <div>
                            <p className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">Ranked Items</p>
                            <p className="text-xl font-extrabold text-slate-900">{rankedProducts.length}</p>
                        </div>
                    </div>
                </div>
            </div>

            {/* Filter & Sort Controls */}
            <div className="sticky top-[68px] z-20 flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6 rounded-2xl border border-slate-200/80 bg-white/90 backdrop-blur-md px-4 py-3 shadow-xs">
                <div className="flex items-center gap-2 overflow-x-auto pb-1 lg:pb-0">
                    {availableCategories.map((cat) => (
                        <button
                            key={cat}
                            type="button"
                            onClick={() => setSelectedCategory(cat)}
                            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                                selectedCategory === cat
                                    ? 'bg-emerald-600 text-white shadow-sm'
                                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            }`}
                        >
                            {cat === 'ALL' ? 'All Categories' : cat}
                        </button>
                    ))}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                    <SlidersHorizontal size={14} className="text-slate-400" />
                    <select
                        value={sortMode}
                        onChange={(e) => setSortMode(e.target.value)}
                        className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 outline-none focus:border-emerald-500 cursor-pointer"
                    >
                        <option value="POPULARITY">Sort: Popularity Score</option>
                        <option value="RATING">Sort: Highest Rated</option>
                        <option value="PRICE_ASC">Sort: Price Low to High</option>
                        <option value="PRICE_DESC">Sort: Price High to Low</option>
                    </select>
                </div>
            </div>

            {/* Product Grid */}
            {isLoading ? (
                <DynamicLoader preset="best-selling" variant="grid" count={10} />
            ) : rankedProducts.length === 0 ? (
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
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 sm:gap-5">
                    {rankedProducts.map((product, index) => (
                        <div key={product.id || index} className="relative">
                            {index < 3 && sortMode === 'POPULARITY' && (
                                <span className="absolute top-3 right-3 z-20 px-2.5 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-extrabold shadow-md">
                                    #{index + 1} Best Seller
                                </span>
                            )}
                            <ProductCard product={product} />
                        </div>
                    ))}
                </div>
            )}
        </div>
    )
}
