'use client'

import React, { useEffect, useState, useMemo } from "react"
import { useParams } from "next/navigation"
import Link from "next/link"
import Image from "next/image"
import { useSelector } from "react-redux"
import {
    Store,
    MapPin,
    Mail,
    Phone,
    ShieldCheck,
    Star,
    Share2,
    Heart,
    Search,
    SlidersHorizontal,
    CheckCircle2,
    Package,
    Truck,
    RotateCcw,
    Lock,
    Sparkles,
    Clock,
    X,
    Filter,
    ArrowLeft,
    ArrowRight,
    Tag
} from "lucide-react"
import toast from "react-hot-toast"
import ProductCard from "@/components/ProductCard"
import DynamicLoader from "@/components/DynamicLoader"
import CustomSelect from "@/components/CustomSelect"
import { useCurrency } from "@/lib/features/currency/useCurrency"
import { assets } from "@/assets/assets"
import { graphqlRequest } from "@/lib/apiClient"
import { GET_PRODUCTS_QUERY } from "@/lib/graphql/product"
import { GET_ALL_STORES_QUERY } from "@/lib/graphql/store"
import { normalizeProduct } from "@/lib/features/product/productSlice"

export default function StoreShop() {
    const { username } = useParams()
    const { formatPrice } = useCurrency()
    const reduxProducts = useSelector((state) => state.product.list)
    const reduxStores = useSelector((state) => state.product.stores || [])
    const storesLoaded = useSelector((state) => state.product.storesLoaded)

    const [products, setProducts] = useState([])
    const [storeInfo, setStoreInfo] = useState(null)
    const [loading, setLoading] = useState(true)
    const [isFollowed, setIsFollowed] = useState(false)

    // Filtering, Search & Sorting state
    const [searchQuery, setSearchQuery] = useState('')
    const [backendSearchProducts, setBackendSearchProducts] = useState(null)
    const [selectedCategory, setSelectedCategory] = useState('ALL')
    const [sortBy, setSortBy] = useState('FEATURED')
    const [onlyInStock, setOnlyInStock] = useState(false)
    const [onlyOnSale, setOnlyOnSale] = useState(false)

    // Persist followed state per store slug/id
    useEffect(() => {
        if (typeof window === 'undefined' || !username) return
        try {
            const saved = JSON.parse(localStorage.getItem('gocart_followed_stores') || '[]')
            setIsFollowed(Array.isArray(saved) && saved.includes(String(username)))
        } catch {
            // ignore storage errors
        }
    }, [username])

    // Local search within store when searchQuery >= 2 chars
    useEffect(() => {
        const trimmed = searchQuery.trim().toLowerCase()
        if (trimmed.length < 2) {
            setBackendSearchProducts(null)
            return
        }
        setBackendSearchProducts(
            products.filter(p =>
                (p.name || '').toLowerCase().includes(trimmed) ||
                (p.description || '').toLowerCase().includes(trimmed) ||
                (p.sku || '').toLowerCase().includes(trimmed)
            )
        )
    }, [searchQuery, products])

    useEffect(() => {
        let isMounted = true

        const fetchStoreAndProducts = async () => {
            setLoading(true)
            const cleanUsername = String(username || '').trim()

            let resolvedStore = null
            let resolvedProducts = []

            // 1. Try Redux stores first, then fall back to backend if needed
            try {
                let allStores = reduxStores
                if (!storesLoaded || allStores.length === 0) {
                    const storesData = await graphqlRequest(GET_ALL_STORES_QUERY, { limit: 100 }).catch(() => null)
                    allStores = storesData?.stores?.stores || []
                }

                // Match by slug, ID, or case-insensitive slugified name
                resolvedStore = allStores.find(
                    (s) =>
                        (s.slug && s.slug.toLowerCase() === cleanUsername.toLowerCase()) ||
                        (s.id && s.id === cleanUsername) ||
                        (s.name && s.name.toLowerCase().replace(/\s+/g, '-') === cleanUsername.toLowerCase())
                )
            } catch (err) {
                console.warn("Could not query stores from backend:", err)
            }

            // 2. Fetch products for this store
            const targetStoreId = resolvedStore?.id || cleanUsername
            try {
                const prodData = await graphqlRequest(GET_PRODUCTS_QUERY, {
                    filter: {
                        storeId: targetStoreId,
                        limit: 100,
                    },
                }).catch(() => null)

                const backendList = prodData?.products?.products
                if (Array.isArray(backendList) && backendList.length > 0) {
                    resolvedProducts = backendList.map(normalizeProduct)
                }
            } catch (err) {
                console.warn("Could not query store products by storeId:", err)
            }

            // 3. Fallback: match against Redux products
            if (resolvedProducts.length === 0 && reduxProducts.length > 0) {
                const matchedInRedux = reduxProducts.filter(
                    (p) =>
                        p.storeId === cleanUsername ||
                        p.store?.id === cleanUsername ||
                        p.store?.slug === cleanUsername ||
                        p.store?.username === cleanUsername
                )

                if (matchedInRedux.length > 0) {
                    resolvedProducts = matchedInRedux
                    if (!resolvedStore) {
                        resolvedStore = matchedInRedux[0]?.store
                    }
                }
            }

            // 4. Populate real store info without dummyStoreData fallbacks
            if (isMounted) {
                const fallbackName = cleanUsername
                    .split('-')
                    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
                    .join(' ')

                setStoreInfo({
                    ...resolvedStore,
                    name: resolvedStore?.name || fallbackName || 'Storefront',
                    description: resolvedStore?.description || "Official seller on GoCart.",
                    logo: resolvedStore?.logoUrl || resolvedStore?.logo || null,
                    address: resolvedStore?.address || null,
                    email: resolvedStore?.businessEmail || null,
                    phone: resolvedStore?.businessPhone || null,
                })

                setProducts(resolvedProducts)
                setLoading(false)
            }
        }

        fetchStoreAndProducts()

        return () => {
            isMounted = false
        }
    }, [username, reduxProducts])

    const reduxCategories = useSelector((state) => state.product?.categories || [])

    const categoryNameById = useMemo(() => {
        const m = new Map()
        reduxCategories.forEach((c) => m.set(String(c.id), c.name))
        return m
    }, [reduxCategories])

    // Extract dynamic category pills from store products (only when 2+ real categories exist)
    const availableCategories = useMemo(() => {
        const catMap = new Map()
        products.forEach((p) => {
            const rawCat = p.category?.name || (p.category && p.category !== 'General' ? p.category : null) || categoryNameById.get(String(p.categoryId))
            if (!rawCat) return
            catMap.set(rawCat, (catMap.get(rawCat) || 0) + 1)
        })

        const list = Array.from(catMap.entries()).map(([name, count]) => ({
            name,
            count
        }))
        return list.length >= 2 ? list : []
    }, [products, categoryNameById])

    // Filter and sort products (prefer backend search results when available)
    const filteredProducts = useMemo(() => {
        const sourceList = Array.isArray(backendSearchProducts) ? backendSearchProducts : products
        return sourceList
            .filter((p) => {
                // Search query match (only needed locally if backendSearchProducts isn't active)
                if (!Array.isArray(backendSearchProducts) && searchQuery.trim()) {
                    const q = searchQuery.toLowerCase()
                    const matchName = (p.name || '').toLowerCase().includes(q)
                    const matchDesc = (p.description || '').toLowerCase().includes(q)
                    const matchSku = (p.sku || '').toLowerCase().includes(q)
                    if (!matchName && !matchDesc && !matchSku) return false
                }

                // Category filter
                if (selectedCategory !== 'ALL') {
                    const prodCat = p.category?.name || (p.category && p.category !== 'General' ? p.category : null) || categoryNameById.get(String(p.categoryId)) || ''
                    if (prodCat.toLowerCase() !== selectedCategory.toLowerCase()) return false
                }

                // In stock filter
                if (onlyInStock) {
                    if (p.status === 'OUT_OF_STOCK' || p.inStock === false) return false
                }

                // On sale filter
                if (onlyOnSale) {
                    const price = Number(p.price) || 0
                    const mrp = Number(p.mrp) || 0
                    if (!(mrp > price && mrp > 0)) return false
                }

                return true
            })
            .sort((a, b) => {
                const priceA = parseFloat(a.price) || 0
                const priceB = parseFloat(b.price) || 0
                const ratingA = parseFloat(a.avgRating) || 0
                const ratingB = parseFloat(b.avgRating) || 0

                if (sortBy === 'PRICE_ASC') return priceA - priceB
                if (sortBy === 'PRICE_DESC') return priceB - priceA
                if (sortBy === 'RATING') return ratingB - ratingA
                return 0 // 'FEATURED' keeps default order
            })
    }, [products, backendSearchProducts, searchQuery, selectedCategory, sortBy, onlyInStock, onlyOnSale])

    const storeMetrics = useMemo(() => {
        const total = products.length
        const inStockCount = products.filter((p) => p.status !== 'OUT_OF_STOCK' && p.inStock !== false).length
        const rated = products.filter((p) => Number(p.avgRating) > 0)
        const avgRating = rated.length > 0
            ? (rated.reduce((sum, p) => sum + Number(p.avgRating), 0) / rated.length).toFixed(1)
            : (storeInfo?.avgStoreRating ? Number(storeInfo.avgStoreRating).toFixed(1) : null)
        const discounts = products
            .map((p) => {
                const price = Number(p.price) || 0
                const mrp = Number(p.mrp) || 0
                return mrp > price && mrp > 0 ? Math.round(((mrp - price) / mrp) * 100) : 0
            })
            .filter((d) => d > 0)
        return {
            total,
            inStockCount,
            avgRating,
            onSaleCount: discounts.length,
            maxDiscount: discounts.length > 0 ? Math.max(...discounts) : 0,
        }
    }, [products, storeInfo])

    // Pick up to 3 in-stock / top-rated products for the fanned hero gallery
    const showcaseProducts = useMemo(() => {
        if (!Array.isArray(products) || products.length === 0) return []
        const inStock = products.filter((p) => p.status !== 'OUT_OF_STOCK' && p.inStock !== false)
        const pool = inStock.length > 0 ? inStock : products
        return [...pool]
            .sort((a, b) => (Number(b.avgRating) || 0) - (Number(a.avgRating) || 0))
            .slice(0, 3)
    }, [products])

    const handleShare = () => {
        if (typeof window !== 'undefined') {
            navigator.clipboard.writeText(window.location.href)
            toast.success('Store link copied to clipboard!')
        }
    }

    const handleToggleFollow = () => {
        setIsFollowed((prev) => {
            const next = !prev
            if (typeof window !== 'undefined' && username) {
                try {
                    const saved = JSON.parse(localStorage.getItem('gocart_followed_stores') || '[]')
                    const list = Array.isArray(saved) ? saved : []
                    const updated = next
                        ? Array.from(new Set([...list, String(username)]))
                        : list.filter((item) => item !== String(username))
                    localStorage.setItem('gocart_followed_stores', JSON.stringify(updated))
                } catch {
                    // ignore storage errors
                }
            }
            toast.success(next ? `Following ${storeInfo?.name || 'Store'}!` : `Unfollowed store.`)
            return next
        })
    }

    if (loading) {
        return (
            <div className="max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
                <DynamicLoader preset="shop" variant="grid" count={8} />
            </div>
        )
    }

    return (
        <div className="min-h-screen bg-slate-50/50 pb-28">
            {/* 1. Centered Epic Flagship Store Showcase Banner */}
            <div className="max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8 pt-6">
                <div className="relative overflow-hidden rounded-3xl bg-[#071512] text-white border border-emerald-400/25 ring-1 ring-white/10 shadow-[0_24px_60px_-15px_rgba(6,78,59,0.55)]">
                    {/* Dramatic Studio Aurora & Spotlight Layers */}
                    <div
                        className="absolute inset-0 pointer-events-none"
                        style={{
                            background:
                                'radial-gradient(circle at 18% 25%, rgba(16, 185, 129, 0.28) 0%, transparent 50%), radial-gradient(circle at 82% 55%, rgba(20, 184, 166, 0.24) 0%, transparent 48%), radial-gradient(circle at 60% 10%, rgba(251, 191, 36, 0.12) 0%, transparent 40%)',
                        }}
                    />
                    <div
                        className="absolute inset-0 opacity-20 pointer-events-none"
                        style={{
                            backgroundImage: `radial-gradient(circle at 1px 1px, rgba(110,231,183,0.35) 1px, transparent 0)`,
                            backgroundSize: '26px 26px',
                        }}
                    />

                    <div className="relative z-10 px-6 sm:px-10 py-7 sm:py-9">
                        {/* Top Bar: Back Link & Store Actions */}
                        <div className="mb-7 flex flex-wrap items-center justify-between gap-3">
                            <Link
                                href="/shop"
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold text-emerald-100 hover:text-white transition"
                            >
                                <ArrowLeft size={13} /> Marketplace
                            </Link>

                            <div className="flex items-center gap-2.5">
                                <button
                                    type="button"
                                    onClick={handleToggleFollow}
                                    className={`inline-flex items-center gap-1.5 px-5 py-2 rounded-full font-bold text-xs transition cursor-pointer shadow-lg active:scale-95 ${
                                        isFollowed
                                            ? 'bg-rose-600 hover:bg-rose-500 text-white shadow-rose-600/30'
                                            : 'bg-emerald-400 hover:bg-emerald-300 text-slate-950 shadow-emerald-400/25'
                                    }`}
                                >
                                    <Heart size={13} className={isFollowed ? 'fill-white' : ''} />
                                    {isFollowed ? 'Following' : 'Follow Store'}
                                </button>

                                <button
                                    type="button"
                                    onClick={handleShare}
                                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/10 hover:bg-white/20 text-white font-semibold text-xs border border-white/15 backdrop-blur-md transition cursor-pointer active:scale-95"
                                    title="Share store URL"
                                >
                                    <Share2 size={13} />
                                    Share
                                </button>
                            </div>
                        </div>

                        {/* Main Asymmetric Editorial Layout */}
                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-6 items-center">
                            {/* Left: Brand Identity, Typographic KPIs & Contact Details */}
                            <div className="lg:col-span-7 space-y-5">
                                <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5 sm:gap-6">
                                    {/* Luminous Store Emblem */}
                                    <div className="relative shrink-0">
                                        <div className="absolute -inset-2 rounded-3xl bg-gradient-to-tr from-emerald-400/40 via-teal-300/20 to-amber-300/30 blur-lg pointer-events-none" />
                                        <div className="relative size-24 sm:size-28 rounded-2xl overflow-hidden bg-white ring-2 ring-white/30 shadow-2xl flex items-center justify-center p-2">
                                            {storeInfo?.logo ? (
                                                <Image
                                                    src={storeInfo.logo}
                                                    alt={storeInfo?.name || "Merchant Store"}
                                                    className="size-full object-contain rounded-xl"
                                                    width={140}
                                                    height={140}
                                                    unoptimized
                                                />
                                            ) : (
                                                <div className="size-full rounded-xl bg-gradient-to-br from-emerald-500 to-teal-800 text-white flex items-center justify-center text-3xl font-extrabold">
                                                    {(storeInfo?.name || 'S').charAt(0).toUpperCase()}
                                                </div>
                                            )}
                                        </div>
                                        <div
                                            className="absolute -bottom-1.5 -right-1.5 bg-emerald-400 text-slate-950 p-1 rounded-full shadow-lg ring-2 ring-[#071512]"
                                            title="Verified GoCart Merchant"
                                        >
                                            <CheckCircle2 size={14} />
                                        </div>
                                    </div>

                                    {/* Store Title & Description */}
                                    <div className="flex-1 text-center sm:text-left space-y-2 min-w-0">
                                        <div className="verified-spotlight inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-[0.16em]">
                                            <ShieldCheck size={13} /> Official Flagship Store
                                        </div>

                                        <h1 className="text-3xl sm:text-4xl lg:text-[44px] font-black tracking-tight leading-[1.08] bg-gradient-to-r from-white via-white to-emerald-200 bg-clip-text text-transparent">
                                            {storeInfo?.name}
                                        </h1>

                                        <p className="text-sm text-emerald-100/75 max-w-xl leading-relaxed">
                                            {storeInfo?.description}
                                        </p>
                                    </div>
                                </div>

                                {/* Clean Hairline Typographic Store Metrics */}
                                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-6 sm:gap-8 pt-1 border-t border-white/10">
                                    <div className="pt-3">
                                        <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-300/70">Rating</p>
                                        <p className="text-xl font-black text-amber-300 flex items-center gap-1.5 tabular-nums">
                                            <Star size={16} className="fill-amber-400 text-amber-400" />
                                            {storeMetrics.avgRating || 'New'}
                                        </p>
                                    </div>
                                    <div className="pt-3 pl-6 border-l border-white/10">
                                        <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-300/70">Catalog</p>
                                        <p className="text-xl font-black text-white tabular-nums">
                                            {storeMetrics.total} <span className="text-xs font-semibold text-emerald-200/70">Items</span>
                                        </p>
                                    </div>
                                    <div className="pt-3 pl-6 border-l border-white/10">
                                        <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-300/70">Ready to Ship</p>
                                        <p className="text-xl font-black text-emerald-300 tabular-nums">
                                            {storeMetrics.inStockCount} <span className="text-xs font-semibold text-emerald-200/70">In Stock</span>
                                        </p>
                                    </div>
                                    {storeMetrics.maxDiscount > 0 && (
                                        <div className="pt-3 pl-6 border-l border-white/10">
                                            <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-300/70">Store Deals</p>
                                            <p className="text-xl font-black text-amber-200 tabular-nums">
                                                Up to {storeMetrics.maxDiscount}% <span className="text-xs font-semibold">OFF</span>
                                            </p>
                                        </div>
                                    )}
                                </div>

                                {/* Inline Contact Bar */}
                                {(storeInfo?.address || storeInfo?.email || storeInfo?.phone) && (
                                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-5 gap-y-1.5 text-xs text-emerald-100/70">
                                        {storeInfo?.address && (
                                            <span className="inline-flex items-center gap-1.5">
                                                <MapPin size={13} className="text-emerald-400 shrink-0" />
                                                {storeInfo.address}
                                            </span>
                                        )}
                                        {storeInfo?.email && (
                                            <a href={`mailto:${storeInfo.email}`} className="inline-flex items-center gap-1.5 hover:text-white transition">
                                                <Mail size={13} className="text-emerald-400 shrink-0" />
                                                {storeInfo.email}
                                            </a>
                                        )}
                                        {storeInfo?.phone && (
                                            <a href={`tel:${storeInfo.phone}`} className="inline-flex items-center gap-1.5 hover:text-white transition">
                                                <Phone size={13} className="text-emerald-400 shrink-0" />
                                                {storeInfo.phone}
                                            </a>
                                        )}
                                    </div>
                                )}
                            </div>

                            {/* Right: 3D Fanned Store Product Showcase */}
                            {showcaseProducts.length > 0 && (
                                <div className="lg:col-span-5 flex items-center justify-center lg:justify-end">
                                    <div className="relative flex items-center justify-center gap-3 sm:gap-4 py-2">
                                        {showcaseProducts.map((item, idx) => {
                                            const isCenter = idx === 0
                                            const tiltClass = showcaseProducts.length === 1
                                                ? 'rotate-0 scale-105'
                                                : idx === 0
                                                    ? 'z-20 scale-105 -translate-y-2 shadow-[0_24px_45px_rgba(0,0,0,0.55)]'
                                                    : idx === 1
                                                        ? 'z-10 -rotate-6 translate-y-2 opacity-90 hover:rotate-0 hover:opacity-100 hover:z-30'
                                                        : 'z-10 rotate-6 translate-y-2 opacity-90 hover:rotate-0 hover:opacity-100 hover:z-30'

                                            const orderClass = showcaseProducts.length >= 2
                                                ? idx === 0
                                                    ? 'order-2'
                                                    : idx === 1
                                                        ? 'order-1'
                                                        : 'order-3'
                                                : ''

                                            return (
                                                <Link
                                                    key={item.id}
                                                    href={`/product/${item.id}`}
                                                    className={`group relative w-32 sm:w-36 rounded-2xl bg-white/10 backdrop-blur-xl border border-white/20 hover:border-emerald-300/70 p-2.5 transition-all duration-300 hover:-translate-y-3 hover:scale-105 ${tiltClass} ${orderClass}`}
                                                >
                                                    <div className="aspect-square w-full rounded-xl bg-white p-2 flex items-center justify-center overflow-hidden shadow-inner">
                                                        {item.images?.[0] ? (
                                                            <Image
                                                                src={item.images[0]}
                                                                alt={item.name}
                                                                width={140}
                                                                height={140}
                                                                className="size-full object-contain group-hover:scale-105 transition-transform duration-300"
                                                                unoptimized
                                                            />
                                                        ) : (
                                                            <Package className="size-8 text-slate-300" />
                                                        )}
                                                    </div>
                                                    <div className="mt-2 px-0.5 space-y-0.5">
                                                        <p className="text-[11px] font-bold text-white truncate">
                                                            {item.name}
                                                        </p>
                                                        <div className="flex items-center justify-between">
                                                            <span className="text-xs font-extrabold text-emerald-300 tabular-nums">
                                                                {formatPrice(item.price)}
                                                            </span>
                                                            {isCenter && (
                                                                <ArrowRight size={11} className="text-amber-300 group-hover:translate-x-0.5 transition-transform" />
                                                            )}
                                                        </div>
                                                    </div>
                                                </Link>
                                            )
                                        })}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {/* 2. Interactive Store Explorer, Search & Filter Bar */}
            <div className="max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8 mt-6 space-y-6">
                <div className="sticky top-[68px] z-20 bg-white/95 backdrop-blur-md p-3.5 sm:p-4 rounded-2xl border border-slate-200/90 shadow-xs space-y-3">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                        {/* Search in Store */}
                        <div className="relative flex-1 max-w-lg">
                            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 size-4" />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder={`Search inside ${storeInfo?.name || 'this store'}...`}
                                className="w-full pl-10 pr-9 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-none transition font-medium"
                            />
                            {searchQuery && (
                                <button
                                    type="button"
                                    onClick={() => setSearchQuery('')}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                                >
                                    <X size={16} />
                                </button>
                            )}
                        </div>

                        {/* Controls: In-Stock Toggle, On-Sale Toggle & Sort */}
                        <div className="flex flex-wrap items-center gap-2.5">
                            <button
                                type="button"
                                onClick={() => setOnlyInStock((prev) => !prev)}
                                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer transition ${
                                    onlyInStock
                                        ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                                        : 'bg-slate-50/70 border-slate-200 text-slate-700 hover:bg-slate-100'
                                }`}
                            >
                                <span className={`size-2 rounded-full ${onlyInStock ? 'bg-emerald-500' : 'bg-slate-300'}`} />
                                In Stock Only
                            </button>

                            {storeMetrics.onSaleCount > 0 && (
                                <button
                                    type="button"
                                    onClick={() => setOnlyOnSale((prev) => !prev)}
                                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer transition ${
                                        onlyOnSale
                                            ? 'bg-amber-50 border-amber-300 text-amber-800'
                                            : 'bg-slate-50/70 border-slate-200 text-slate-700 hover:bg-slate-100'
                                    }`}
                                >
                                    <Tag size={12} className={onlyOnSale ? 'text-amber-600' : 'text-slate-400'} />
                                    On Sale ({storeMetrics.onSaleCount})
                                </button>
                            )}

                            <div className="flex items-center gap-2">
                                <SlidersHorizontal size={15} className="text-slate-400" />
                                <CustomSelect
                                    variant="pill"
                                    value={sortBy}
                                    onChange={(val) => setSortBy(val)}
                                    options={[
                                        { value: 'FEATURED', label: 'Featured Items' },
                                        { value: 'PRICE_ASC', label: 'Price: Low to High' },
                                        { value: 'PRICE_DESC', label: 'Price: High to Low' },
                                        { value: 'RATING', label: 'Highest Rated' },
                                    ]}
                                />
                            </div>
                        </div>
                    </div>

                    {/* Category Filter Pills */}
                    {availableCategories.length > 0 && (
                        <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
                                <button
                                    type="button"
                                    onClick={() => setSelectedCategory('ALL')}
                                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition shrink-0 cursor-pointer ${
                                        selectedCategory === 'ALL'
                                            ? 'bg-slate-900 text-white shadow-xs'
                                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                    }`}
                                >
                                    All Products ({products.length})
                                </button>
                                {availableCategories.map((cat) => (
                                    <button
                                        key={cat.name}
                                        type="button"
                                        onClick={() => setSelectedCategory(cat.name)}
                                        className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition shrink-0 cursor-pointer ${
                                            selectedCategory === cat.name
                                                ? 'bg-emerald-600 text-white shadow-xs'
                                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                        }`}
                                    >
                                        {cat.name} ({cat.count})
                                    </button>
                                ))}
                            </div>

                            {(searchQuery || selectedCategory !== 'ALL' || onlyInStock || onlyOnSale) && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setSearchQuery('')
                                        setSelectedCategory('ALL')
                                        setOnlyInStock(false)
                                        setOnlyOnSale(false)
                                        setSortBy('FEATURED')
                                    }}
                                    className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 hover:underline shrink-0 cursor-pointer"
                                >
                                    Reset filters
                                </button>
                            )}
                        </div>
                    )}
                </div>

                {/* 3. Product Catalog Grid */}
                <div className="space-y-4">
                    <div className="flex items-center justify-between">
                        <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                            <Package className="text-emerald-600" size={22} />
                            Store Catalog
                            <span className="text-xs font-semibold text-slate-500 bg-slate-100 px-2.5 py-0.5 rounded-full">
                                {filteredProducts.length} {filteredProducts.length === 1 ? 'item' : 'items'}
                            </span>
                        </h2>
                    </div>

                    {filteredProducts.length > 0 ? (
                        <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
                            {filteredProducts.map((product) => (
                                <ProductCard key={product.id} product={product} />
                            ))}
                        </div>
                    ) : (
                        <div className="bg-white rounded-3xl border border-slate-200/90 p-12 text-center space-y-4 shadow-sm">
                            <div className="size-16 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                                <Search size={28} />
                            </div>
                            <div className="space-y-1">
                                <h3 className="text-lg font-bold text-slate-800">No Products Matched</h3>
                                <p className="text-sm text-slate-500 max-w-md mx-auto">
                                    We couldn&apos;t find any products in this store matching your search criteria.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => {
                                    setSearchQuery('')
                                    setSelectedCategory('ALL')
                                    setOnlyInStock(false)
                                    setOnlyOnSale(false)
                                    setSortBy('FEATURED')
                                }}
                                className="px-5 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition cursor-pointer"
                            >
                                View All Store Products
                            </button>
                        </div>
                    )}
                </div>

                {/* 4. Trust & Buyer Guarantee Section */}
                <div className="pt-6">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-2xs hover:border-emerald-200 hover:shadow-sm transition-all flex items-start gap-3.5">
                            <div className="p-2.5 rounded-xl bg-amber-50 text-amber-600 shrink-0">
                                <Truck size={22} />
                            </div>
                            <div>
                                <h4 className="text-sm font-bold text-slate-800">Fast Doorstep Dispatch</h4>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    Managed via verified GoCart logistics carriers with doorstep tracking.
                                </p>
                            </div>
                        </div>

                        <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-2xs flex items-start gap-3.5">
                            <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-600 shrink-0">
                                <ShieldCheck size={22} />
                            </div>
                            <div>
                                <h4 className="text-sm font-bold text-slate-800">100% Genuine Guaranteed</h4>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    All items shipped directly from verified merchant warehouses.
                                </p>
                            </div>
                        </div>

                        <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-2xs flex items-start gap-3.5">
                            <div className="p-2.5 rounded-xl bg-blue-50 text-blue-600 shrink-0">
                                <RotateCcw size={22} />
                            </div>
                            <div>
                                <h4 className="text-sm font-bold text-slate-800">Doorstep Return Pickups</h4>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    Eligible products qualify for hassle-free doorstep return inspections.
                                </p>
                            </div>
                        </div>

                        <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-2xs flex items-start gap-3.5">
                            <div className="p-2.5 rounded-xl bg-purple-50 text-purple-600 shrink-0">
                                <Lock size={22} />
                            </div>
                            <div>
                                <h4 className="text-sm font-bold text-slate-800">Secure Payment Checkout</h4>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    Protected payments encrypted end-to-end via Razorpay gateway.
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}
