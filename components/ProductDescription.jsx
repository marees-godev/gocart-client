'use client'

import React, { useState, useEffect, useRef } from "react"
import { ArrowRight, StarIcon, CheckCircle2, ShieldCheck, Loader2, Sparkles, Camera, Trash2, Edit3, X, Flag } from "lucide-react"
import Image from "next/image"
import Link from "next/link"
import { useSelector } from "react-redux"
import { assets } from "@/assets/assets"
import { graphqlRequest } from "@/lib/apiClient"
import { GET_PRODUCT_RATINGS_QUERY, FLAG_RATING_MUTATION, UPDATE_RATING_MUTATION, DELETE_RATING_MUTATION } from "@/lib/graphql/rating"
import { GET_ALL_STORES_QUERY } from "@/lib/graphql/store"
import { getCachedStock } from "@/lib/stockCache"
import { useDialog } from "./DialogProvider"
import { SectionLoader } from "./DynamicLoader"
import toast from "react-hot-toast"

const AVATAR_GRADIENTS = [
    'from-emerald-500 to-teal-600',
    'from-indigo-500 to-violet-600',
    'from-amber-500 to-orange-600',
    'from-rose-500 to-pink-600',
    'from-sky-500 to-blue-600',
]

function getReviewerMeta(userId, currentUser) {
    if (currentUser?.id && String(userId) === String(currentUser.id)) {
        const fullName = [currentUser.firstName, currentUser.lastName].filter(Boolean).join(' ').trim()
        const displayName = fullName || currentUser.username || currentUser.name || 'You'
        const avatar = currentUser.avatarUrl || currentUser.avatar || null
        const initials = displayName.slice(0, 2).toUpperCase()
        return { displayName, avatar, initials, isSelf: true, gradient: AVATAR_GRADIENTS[0] }
    }
    const idStr = String(userId || 'buyer')
    let hash = 0
    for (let i = 0; i < idStr.length; i++) {
        hash = (hash * 31 + idStr.charCodeAt(i)) >>> 0
    }
    const gradient = AVATAR_GRADIENTS[hash % AVATAR_GRADIENTS.length]
    const shortTag = idStr.replace(/[^a-zA-Z0-9]/g, '').slice(0, 2).toUpperCase() || 'VB'
    return {
        displayName: `Verified Buyer #${idStr.slice(0, 6)}`,
        avatar: null,
        initials: shortTag,
        isSelf: false,
        gradient,
    }
}

const ProductDescription = ({ product }) => {
    const { prompt: promptDialog, confirm: confirmDialog } = useDialog()
    const currentUser = useSelector((state) => state.auth?.user)
    const reduxStores = useSelector((state) => state.product?.stores || [])
    const [selectedTab, setSelectedTab] = useState('Description')
    const [starFilter, setStarFilter] = useState(0) // 0 = all, 1..5
    const [withPhotosOnly, setWithPhotosOnly] = useState(false)
    const [lightboxUrl, setLightboxUrl] = useState(null)
    const [storeLogoLoaded, setStoreLogoLoaded] = useState(false)
    const [resolvedStore, setResolvedStore] = useState(null)
    const logoRef = useRef(null)

    useEffect(() => {
        if (product?.store?.name) {
            setResolvedStore(product.store)
            return
        }
        if (!product?.storeId) {
            setResolvedStore(null)
            return
        }
        const fromRedux = reduxStores.find(s => String(s.id) === String(product.storeId))
        if (fromRedux) {
            setResolvedStore(fromRedux)
            return
        }
        let cancelled = false
        graphqlRequest(GET_ALL_STORES_QUERY, { limit: 100 })
            .then((res) => {
                if (cancelled) return
                const found = res?.stores?.stores?.find(s => String(s.id) === String(product.storeId))
                if (found) setResolvedStore(found)
            })
            .catch(() => {})
        return () => { cancelled = true }
    }, [product?.store, product?.storeId, reduxStores])

    const store = resolvedStore || product?.store || {}
    const storeLogo = store.logoUrl || store.logo || null
    const storeName = store.name || "Seller Store"
    const storeUsername = store.slug || store.username || store.id || product?.storeId || null

    useEffect(() => {
        if (logoRef.current && logoRef.current.complete && logoRef.current.naturalWidth > 0) {
            setStoreLogoLoaded(true)
            return
        }
        const timer = setTimeout(() => {
            setStoreLogoLoaded(true)
        }, 800)
        return () => clearTimeout(timer)
    }, [storeLogo])

    const [ratingsData, setRatingsData] = useState({
        total: 0,
        averageRating: 0,
        stars: { fiveStar: 0, fourStar: 0, threeStar: 0, twoStar: 0, oneStar: 0 },
        ratings: [],
    })
    const [isLoadingRatings, setIsLoadingRatings] = useState(false)

    useEffect(() => {
        if (!product?.id) return
        let isCancelled = false

        const fetchRatings = async () => {
            setIsLoadingRatings(true)
            try {
                const res = await graphqlRequest(GET_PRODUCT_RATINGS_QUERY, {
                    productId: String(product.id),
                    limit: 50,
                    offset: 0,
                })
                if (!isCancelled && res?.productRatings) {
                    setRatingsData(res.productRatings)
                }
            } catch (err) {
                console.warn('Could not fetch product ratings from backend:', err)
            } finally {
                if (!isCancelled) {
                    setIsLoadingRatings(false)
                }
            }
        }

        fetchRatings()

        return () => {
            isCancelled = true
        }
    }, [product?.id])

    const totalReviews = ratingsData.total || 0
    const avgRating = ratingsData.averageRating || 0
    const stars = ratingsData.stars || { fiveStar: 0, fourStar: 0, threeStar: 0, twoStar: 0, oneStar: 0 }

    const starBreakdown = [
        { label: '5 Star', count: stars.fiveStar || 0 },
        { label: '4 Star', count: stars.fourStar || 0 },
        { label: '3 Star', count: stars.threeStar || 0 },
        { label: '2 Star', count: stars.twoStar || 0 },
        { label: '1 Star', count: stars.oneStar || 0 },
    ]

    return (
        <div className="my-12 pt-10 border-t border-slate-200/80 text-sm text-slate-600 grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
            {/* Left 2 Columns: Tabs, Description & Reviews */}
            <div className="lg:col-span-2 min-w-0">
                {/* Tabs */}
                <div className="flex border-b border-slate-200 mb-6">
                    {['Description', 'Reviews'].map((tab) => (
                        <button
                            key={tab}
                            type="button"
                            className={`${
                                tab === selectedTab ? 'border-b-2 border-slate-900 font-semibold text-slate-900' : 'text-slate-400 hover:text-slate-600'
                            } px-5 py-2.5 font-medium transition cursor-pointer`}
                            onClick={() => setSelectedTab(tab)}
                        >
                            {tab} {tab === 'Reviews' && totalReviews > 0 && `(${totalReviews})`}
                        </button>
                    ))}
                </div>

                {/* Description Tab */}
                {selectedTab === "Description" && (
                    <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-2xs space-y-4 text-slate-600 leading-relaxed whitespace-pre-line">
                        <p>{product?.description || "No detailed description provided for this product."}</p>
                    </div>
                )}

                {/* Reviews Tab */}
                {selectedTab === "Reviews" && (
                    <div className="flex flex-col gap-6 mt-2">
                    {isLoadingRatings ? (
                        <div className="py-6">
                            <SectionLoader label="Loading verified buyer reviews..." rows={3} />
                        </div>
                    ) : totalReviews > 0 ? (
                        <>
                            {/* Verified Buyer Ratings Aggregate Card */}
                            <div className="p-5 bg-slate-50 border border-slate-200/80 rounded-2xl flex flex-col sm:flex-row items-center gap-6">
                                <div className="text-center sm:border-r sm:border-slate-200 sm:pr-6 shrink-0">
                                    <div className="text-4xl font-black text-slate-900 leading-tight">
                                        {avgRating.toFixed(1)}
                                    </div>
                                    <div className="flex items-center justify-center gap-1 my-1.5">
                                        {Array(5).fill('').map((_, i) => (
                                            <StarIcon
                                                key={i}
                                                size={15}
                                                className={i < Math.round(avgRating) ? "text-amber-400 fill-amber-400" : "text-slate-200 fill-slate-200"}
                                            />
                                        ))}
                                    </div>
                                    <p className="text-xs text-slate-400 font-medium">
                                        {totalReviews} {totalReviews === 1 ? 'review' : 'reviews'}
                                    </p>
                                </div>

                                {/* Star Percentage Bars (Click to filter) */}
                                <div className="w-full space-y-1.5 flex-1">
                                    {starBreakdown.map((b, idx) => {
                                        const starNum = 5 - idx
                                        const pct = totalReviews > 0 ? Math.round((b.count / totalReviews) * 100) : 0
                                        const active = starFilter === starNum
                                        return (
                                            <button
                                                key={b.label}
                                                type="button"
                                                onClick={() => setStarFilter(active ? 0 : starNum)}
                                                className={`w-full flex items-center gap-3 text-xs px-2 py-0.5 rounded-lg transition cursor-pointer ${
                                                    active ? 'bg-amber-100/80 ring-1 ring-amber-300' : 'hover:bg-slate-100'
                                                }`}
                                            >
                                                <span className="w-12 text-left text-slate-600 font-medium shrink-0">{b.label}</span>
                                                <div className="flex-1 h-2 bg-slate-200 rounded-full overflow-hidden">
                                                    <div
                                                        className="h-full bg-amber-400 rounded-full transition-all duration-300"
                                                        style={{ width: `${pct}%` }}
                                                    />
                                                </div>
                                                <span className="w-14 text-right text-slate-500 font-mono text-[11px]">
                                                    {pct}% ({b.count})
                                                </span>
                                            </button>
                                        )
                                    })}
                                </div>
                            </div>

                            {/* Review Filter Pills */}
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                <div className="flex flex-wrap items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => { setStarFilter(0); setWithPhotosOnly(false) }}
                                        className={`px-3 py-1 rounded-full font-semibold border transition cursor-pointer ${
                                            starFilter === 0 && !withPhotosOnly
                                                ? 'bg-slate-900 text-white border-slate-900'
                                                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                                        }`}
                                    >
                                        All Reviews ({totalReviews})
                                    </button>
                                    {ratingsData.ratings.some(r => Array.isArray(r.images) && r.images.length > 0) && (
                                        <button
                                            type="button"
                                            onClick={() => setWithPhotosOnly((v) => !v)}
                                            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-semibold border transition cursor-pointer ${
                                                withPhotosOnly
                                                    ? 'bg-emerald-600 text-white border-emerald-600'
                                                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                                            }`}
                                        >
                                            <Camera size={12} /> With Photos
                                        </button>
                                    )}
                                    {starFilter > 0 && (
                                        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-100 text-amber-800 font-semibold">
                                            {starFilter}★ Only
                                            <button type="button" onClick={() => setStarFilter(0)} className="cursor-pointer hover:text-rose-600">
                                                <X size={12} />
                                            </button>
                                        </span>
                                    )}
                                </div>
                            </div>

                            {/* Reviews List */}
                            <div className="space-y-4">
                                {ratingsData.ratings
                                    .filter((r) => !r.isHidden)
                                    .filter((r) => (starFilter > 0 ? r.rating === starFilter : true))
                                    .filter((r) => (withPhotosOnly ? Array.isArray(r.images) && r.images.length > 0 : true))
                                    .map((item, index) => {
                                        const reviewer = getReviewerMeta(item.userId, currentUser)
                                        const isEdited = item.updatedAt && item.createdAt && item.updatedAt !== item.createdAt
                                        return (
                                            <div key={item.id || index} className="p-5 rounded-2xl bg-white border border-slate-200/80 shadow-2xs space-y-3 hover:border-slate-300 transition">
                                                {/* Reviewer Header with Profile Pic */}
                                                <div className="flex items-start justify-between gap-3">
                                                    <div className="flex items-center gap-3 min-w-0">
                                                        {reviewer.avatar ? (
                                                            <Image
                                                                src={reviewer.avatar}
                                                                alt={reviewer.displayName}
                                                                width={40}
                                                                height={40}
                                                                unoptimized
                                                                className="size-10 rounded-full object-cover ring-2 ring-emerald-100 shrink-0"
                                                            />
                                                        ) : (
                                                            <div className={`size-10 rounded-full bg-gradient-to-br ${reviewer.gradient} text-white font-bold text-xs flex items-center justify-center shadow-xs shrink-0`}>
                                                                {reviewer.initials}
                                                            </div>
                                                        )}
                                                        <div className="min-w-0">
                                                            <div className="flex items-center gap-2 flex-wrap">
                                                                <p className="font-bold text-slate-900 text-sm truncate">
                                                                    {reviewer.displayName}
                                                                </p>
                                                                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200/60">
                                                                    <ShieldCheck size={11} /> Verified Purchase
                                                                </span>
                                                            </div>
                                                            <div className="flex items-center gap-1.5 mt-0.5">
                                                                <div className="flex items-center gap-0.5">
                                                                    {Array(5).fill('').map((_, starIdx) => (
                                                                        <StarIcon
                                                                            key={starIdx}
                                                                            size={13}
                                                                            className={starIdx < (item.rating || 5) ? "text-amber-400 fill-amber-400" : "text-slate-200 fill-slate-200"}
                                                                        />
                                                                    ))}
                                                                </div>
                                                                <span className="text-[11px] text-slate-400">
                                                                    • {item.createdAt ? new Date(item.createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }) : 'Verified Order'}
                                                                    {isEdited && ' (Edited)'}
                                                                </span>
                                                            </div>
                                                        </div>
                                                    </div>

                                                    {item.orderId && (
                                                        <span className="text-[10px] font-mono text-slate-400 bg-slate-50 px-2 py-1 rounded-lg border border-slate-200/60 shrink-0 hidden sm:inline">
                                                            Order #{String(item.orderId).slice(0, 8)}
                                                        </span>
                                                    )}
                                                </div>

                                                {/* Review Comment */}
                                                <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">{item.review}</p>

                                                {/* Review Photos Gallery */}
                                                {Array.isArray(item.images) && item.images.length > 0 && (
                                                    <div className="flex flex-wrap gap-2 pt-1">
                                                        {item.images.map((img) => (
                                                            <button
                                                                key={img.id || img.url}
                                                                type="button"
                                                                onClick={() => setLightboxUrl(img.url)}
                                                                className="size-16 rounded-xl overflow-hidden border border-slate-200 hover:border-emerald-500 transition cursor-pointer bg-slate-50"
                                                            >
                                                                <Image
                                                                    src={img.url}
                                                                    alt="Customer review photo"
                                                                    width={64}
                                                                    height={64}
                                                                    unoptimized
                                                                    className="w-full h-full object-cover"
                                                                />
                                                            </button>
                                                        ))}
                                                    </div>
                                                )}

                                                {/* Footer Actions */}
                                                <div className="flex items-center justify-between text-xs text-slate-400 pt-2 border-t border-slate-100">
                                                    <div className="flex items-center gap-3">
                                                        {reviewer.isSelf && (
                                                            <>
                                                                <button
                                                                    type="button"
                                                                    onClick={async () => {
                                                                        const updated = await promptDialog({
                                                                            title: 'Edit Your Review',
                                                                            description: 'Update your review comment for this product.',
                                                                            label: 'Review',
                                                                            defaultValue: item.review,
                                                                            confirmText: 'Save Changes',
                                                                        })
                                                                        if (!updated) return
                                                                        try {
                                                                            const res = await graphqlRequest(UPDATE_RATING_MUTATION, {
                                                                                input: { id: item.id, rating: item.rating, review: updated }
                                                                            })
                                                                            if (res?.updateRating) {
                                                                                setRatingsData((prev) => ({
                                                                                    ...prev,
                                                                                    ratings: prev.ratings.map((r) => r.id === item.id ? { ...r, ...res.updateRating } : r),
                                                                                }))
                                                                                toast.success('Review updated!')
                                                                            }
                                                                        } catch (err) {
                                                                            toast.error(err.message || 'Could not update review')
                                                                        }
                                                                    }}
                                                                    className="inline-flex items-center gap-1 text-slate-500 hover:text-emerald-700 font-medium cursor-pointer"
                                                                >
                                                                    <Edit3 size={12} /> Edit
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={async () => {
                                                                        const ok = await confirmDialog({
                                                                            title: 'Delete Review',
                                                                            description: 'Are you sure you want to delete your review?',
                                                                            confirmText: 'Delete',
                                                                            variant: 'danger',
                                                                        })
                                                                        if (!ok) return
                                                                        try {
                                                                            const res = await graphqlRequest(DELETE_RATING_MUTATION, { id: item.id })
                                                                            if (res?.deleteRating?.success) {
                                                                                setRatingsData((prev) => ({
                                                                                    ...prev,
                                                                                    total: Math.max(0, (prev.total || 1) - 1),
                                                                                    ratings: prev.ratings.filter((r) => r.id !== item.id),
                                                                                }))
                                                                                toast.success(res.deleteRating.message || 'Review deleted')
                                                                            } else {
                                                                                toast.error(res?.deleteRating?.message || 'Could not delete review')
                                                                            }
                                                                        } catch (err) {
                                                                            toast.error(err.message || 'Could not delete review')
                                                                        }
                                                                    }}
                                                                    className="inline-flex items-center gap-1 text-slate-500 hover:text-rose-600 font-medium cursor-pointer"
                                                                >
                                                                    <Trash2 size={12} /> Delete
                                                                </button>
                                                            </>
                                                        )}
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={async () => {
                                                            const reason = await promptDialog({
                                                                title: 'Report Review',
                                                                description: 'Help us keep reviews helpful and authentic. Why are you flagging this review?',
                                                                label: 'Reason for reporting',
                                                                placeholder: 'e.g. Spam, fake review, inappropriate content...',
                                                                suggestions: ['Spam / Promotional', 'Fake review', 'Inappropriate language', 'Off-topic'],
                                                                confirmText: 'Submit Report',
                                                                variant: 'warning',
                                                            })
                                                            if (!reason) return
                                                            try {
                                                                const res = await graphqlRequest(FLAG_RATING_MUTATION, {
                                                                    input: { ratingId: item.id, category: 'SPAM', reason }
                                                                })
                                                                if (res?.flagRating?.success) {
                                                                    toast.success(res.flagRating.message || 'Review flagged for moderation')
                                                                } else {
                                                                    toast.error(res?.flagRating?.message || 'Could not flag review')
                                                                }
                                                            } catch (err) {
                                                                toast.error(err.message || 'Could not flag review')
                                                            }
                                                        }}
                                                        className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-rose-600 transition cursor-pointer"
                                                    >
                                                        <Flag size={11} /> Report
                                                    </button>
                                                </div>
                                            </div>
                                        )
                                    })}
                            </div>

                            {lightboxUrl && (
                                <div
                                    className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-xs flex items-center justify-center p-4"
                                    onClick={() => setLightboxUrl(null)}
                                >
                                    <div className="relative max-w-2xl w-full bg-white rounded-2xl p-2 shadow-2xl" onClick={(e) => e.stopPropagation()}>
                                        <button
                                            type="button"
                                            onClick={() => setLightboxUrl(null)}
                                            className="absolute top-3 right-3 p-1.5 rounded-full bg-slate-900/70 text-white hover:bg-slate-900 cursor-pointer"
                                        >
                                            <X size={16} />
                                        </button>
                                        <Image
                                            src={lightboxUrl}
                                            alt="Review full preview"
                                            width={900}
                                            height={700}
                                            unoptimized
                                            className="w-full max-h-[80vh] object-contain rounded-xl"
                                        />
                                    </div>
                                </div>
                            )}
                        </>
                    ) : (
                        <div className="p-8 sm:p-10 text-center bg-gradient-to-b from-emerald-50/50 via-white to-slate-50/60 rounded-2xl border border-emerald-100 shadow-2xs">
                            <div className="inline-flex items-center justify-center size-12 rounded-full bg-emerald-100/80 text-emerald-700 mb-3">
                                <Sparkles size={22} />
                            </div>
                            <h4 className="text-base font-semibold text-slate-800 mb-1">Be the First Verified Buyer to Review!</h4>
                            <p className="text-sm text-slate-600 max-w-md mx-auto mb-4">
                                Experience guaranteed quality direct from verified merchants. Complete your purchase today and share your verified experience to help the community!
                            </p>
                            <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-800 bg-white px-3.5 py-1.5 rounded-full border border-emerald-200/80 shadow-2xs">
                                <ShieldCheck size={14} className="text-emerald-600" /> 100% Buyer Protection & Guaranteed Authenticity
                            </div>
                        </div>
                    )}
                </div>
            )}
            </div>

            {/* Right Column: Store Card & Key Specifications */}
            <div className="lg:col-span-1 space-y-4">
                <div className="p-5 rounded-2xl bg-white border border-slate-200/80 shadow-xs space-y-4">
                    <div className="flex items-center gap-3.5">
                        <div className="size-12 rounded-xl overflow-hidden ring-1 ring-slate-200 shrink-0 relative bg-slate-100 flex items-center justify-center">
                            {storeLogo ? (
                                <>
                                    {!storeLogoLoaded && (
                                        <div className="absolute inset-0 bg-slate-200 overflow-hidden pointer-events-none z-0">
                                            <div className="absolute inset-0 -translate-x-full animate-[shimmer_1.4s_infinite] bg-gradient-to-r from-transparent via-white/60 to-transparent" />
                                        </div>
                                    )}
                                    <Image
                                        key={typeof storeLogo === 'string' ? storeLogo : 'logo'}
                                        src={storeLogo}
                                        alt={storeName}
                                        className="relative z-10 w-full h-full object-cover"
                                        width={48}
                                        height={48}
                                        unoptimized
                                        onLoad={() => setStoreLogoLoaded(true)}
                                        onError={() => setStoreLogoLoaded(true)}
                                    />
                                </>
                            ) : (
                                <span className="text-base font-bold text-emerald-700 bg-emerald-50 w-full h-full flex items-center justify-center">
                                    {storeName.charAt(0).toUpperCase()}
                                </span>
                            )}
                        </div>
                        <div className="flex-1 min-w-0">
                            <p className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">Sold by</p>
                            <p className="font-bold text-slate-800 truncate text-sm">{storeName}</p>
                        </div>
                    </div>

                    {store.description && (
                        <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                            {store.description}
                        </p>
                    )}

                    {storeUsername && (
                        <Link
                            href={`/shop/${storeUsername}`}
                            className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition"
                        >
                            Visit Storefront <ArrowRight size={13} />
                        </Link>
                    )}
                </div>

                {/* Product Specifications */}
                <div className="p-5 rounded-2xl bg-slate-50/80 border border-slate-200/80 space-y-3">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">Product Details</h4>
                    <dl className="space-y-2 text-xs">
                        <div className="flex items-center justify-between gap-2">
                            <dt className="text-slate-500">Category</dt>
                            <dd className="font-semibold text-slate-800">{product?.category || 'General'}</dd>
                        </div>
                        {product?.sku && (
                            <div className="flex items-center justify-between gap-2">
                                <dt className="text-slate-500">SKU</dt>
                                <dd className="font-mono font-semibold text-slate-800">{product.sku}</dd>
                            </div>
                        )}
                        {product?.weight > 0 && (
                            <div className="flex items-center justify-between gap-2">
                                <dt className="text-slate-500">Weight</dt>
                                <dd className="font-semibold text-slate-800">{product.weight}g</dd>
                            </div>
                        )}
                        <div className="flex items-center justify-between gap-2">
                            <dt className="text-slate-500">Availability</dt>
                            {(() => {
                                const cachedStock = getCachedStock(product?.id, product?.variants?.[0]?.id) || getCachedStock(product?.id, null)
                                const statusUpper = String(product?.status || '').toUpperCase()
                                const variantStock = Array.isArray(product?.variants) && product.variants.length > 0
                                    ? product.variants.reduce((sum, v) => sum + (typeof v.stock === 'number' ? v.stock : (parseInt(v.stock, 10) || 0)), 0)
                                    : null
                                const effQty = cachedStock && typeof cachedStock.availableQuantity === 'number'
                                    ? cachedStock.availableQuantity
                                    : (typeof product?.stock === 'number' ? product.stock : variantStock)
                                const isOos = statusUpper === 'OUT_OF_STOCK' || product?.inStock === false || (effQty !== null && effQty <= 0)
                                const isChecking = !isOos && !cachedStock && effQty === null
                                return (
                                    <dd className={`font-semibold ${isChecking ? 'text-slate-400 animate-pulse' : isOos ? 'text-rose-600' : 'text-emerald-700'}`}>
                                        {isChecking ? 'Checking...' : isOos ? 'Out of Stock' : 'In Stock'}
                                    </dd>
                                )
                            })()}
                        </div>
                    </dl>
                </div>
            </div>
        </div>
    )
}

export default ProductDescription
