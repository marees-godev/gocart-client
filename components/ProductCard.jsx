'use client'

import React, { useState, useEffect, useMemo, useRef } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useDispatch, useSelector } from 'react-redux'
import {
    StarIcon,
    ShoppingCart,
    ArrowRight,
    SlidersHorizontal,
    Plus,
    Minus
} from 'lucide-react'
import { assets } from '@/assets/assets'
import { useCurrency } from '@/lib/features/currency/useCurrency'
import { addToCart, removeFromCart } from '@/lib/features/cart/cartSlice'
import { enqueueCartSync } from '@/lib/features/cart/cartSync'
import { graphqlRequest } from '@/lib/apiClient'
import { ADD_TO_CART_MUTATION, REMOVE_FROM_CART_MUTATION } from '@/lib/graphql/cart'
import { GET_STOCK_QUERY, GET_INVENTORY_QUERY } from '@/lib/graphql/inventory'
import { triggerCartPopup } from './CartAddedPopup'
import { getCachedStock, setCachedStock, requestBatchStock } from '@/lib/stockCache'
import toast from 'react-hot-toast'

const STOCK_CACHE_TTL_MS = 60 * 1000
const stockCache = new Map()
const pendingStockRequests = new Map()

async function fetchProductStockCached(productId, variantIds = []) {
    const key = `${productId}:${variantIds.join(',')}`
    const cached = stockCache.get(key)
    if (cached && Date.now() - cached.ts < STOCK_CACHE_TTL_MS) {
        return cached.data
    }
    if (pendingStockRequests.has(key)) {
        return pendingStockRequests.get(key)
    }

    const fetchPromise = (async () => {
        const hasToken = typeof window !== 'undefined' && Boolean(localStorage.getItem('token'))

        // Coalesce all product stock lookups into a single batched GraphQL query
        const batchDataPromise = requestBatchStock(productId).then((st) => {
            if (st && typeof st.availableQuantity === 'number') {
                return {
                    qty: st.availableQuantity,
                    threshold: typeof st.lowStockThreshold === 'number' ? st.lowStockThreshold : 5,
                }
            }
            return null
        })

        if (!hasToken || variantIds.length === 0) {
            const batchData = await batchDataPromise
            if (batchData) {
                stockCache.set(key, { data: batchData, ts: Date.now() })
                return batchData
            }
        }

        if (variantIds.length > 0 && hasToken) {
            const results = await Promise.allSettled(
                variantIds.map((vid) =>
                    graphqlRequest(GET_INVENTORY_QUERY, { productId: String(productId), variantId: String(vid) })
                )
            )
            const validInvs = results
                .filter((r) => r.status === 'fulfilled' && r.value?.inventory && typeof r.value.inventory.availableQuantity === 'number')
                .map((r) => r.value.inventory)

            if (validInvs.length > 0) {
                validInvs.forEach((inv, idx) => {
                    const vid = variantIds[idx]
                    if (vid) setCachedStock(productId, vid, inv)
                })
                const qty = validInvs.reduce((sum, inv) => sum + inv.availableQuantity, 0)
                const threshold = validInvs.reduce(
                    (max, inv) => Math.max(max, typeof inv.lowStockThreshold === 'number' ? inv.lowStockThreshold : 5),
                    5
                )
                const data = { qty, threshold }
                setCachedStock(productId, null, { availableQuantity: qty, lowStockThreshold: threshold })
                stockCache.set(key, { data, ts: Date.now() })
                return data
            }
        }

        const fallbackData = await batchDataPromise
        stockCache.set(key, { data: fallbackData, ts: Date.now() })
        return fallbackData
    })()
        .catch(() => null)
        .finally(() => {
            pendingStockRequests.delete(key)
        })

    pendingStockRequests.set(key, fetchPromise)
    return fetchPromise
}

const ProductCard = ({ product }) => {
    const router = useRouter()
    const { formatPrice } = useCurrency()
    const dispatch = useDispatch()
    const { isAuthenticated, user } = useSelector((state) => state.auth)
    const cartQty = useSelector((state) => state.cart.cartItems[product.id] || 0)
    const [loaded, setLoaded] = useState(false)
    const imgRef = useRef(null)

    // Authentic rating calculation from actual user reviews / product data
    const rating = typeof product?.avgRating === 'number' && product.avgRating > 0
        ? product.avgRating
        : (Array.isArray(product?.rating) && product.rating.length > 0
            ? (product.rating.reduce((acc, curr) => acc + (curr.rating || 0), 0) / product.rating.length)
            : 0)

    // Authentic price & discount calculation
    const price = typeof product.price === 'number' ? product.price : parseFloat(product.price) || 0
    const mrp = typeof product.mrp === 'number' ? product.mrp : parseFloat(product.mrp) || 0
    const discount = mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0

    // Calculate total stock from variants or product stock (verifiable directly from API data)
    const totalStock = useMemo(() => {
        if (Array.isArray(product?.variants) && product.variants.length > 0) {
            return product.variants.reduce((acc, v) => acc + (typeof v.stock === 'number' ? v.stock : (parseInt(v.stock, 10) || 0)), 0)
        }
        if (typeof product?.stock === 'number') {
            return product.stock
        }
        return null
    }, [product?.variants, product?.stock])

    const [liveInventory, setLiveInventory] = useState(() => {
        const cached = getCachedStock(product?.id, null)
        return cached && typeof cached.availableQuantity === 'number'
            ? { qty: cached.availableQuantity, threshold: cached.lowStockThreshold ?? 5 }
            : null
    })

    const variantIdsKey = useMemo(
        () => (Array.isArray(product?.variants) ? product.variants.map((v) => v.id).filter(Boolean).join(',') : ''),
        [product?.variants]
    )

    useEffect(() => {
        if (!product?.id) return
        let cancelled = false
        const variantIds = variantIdsKey ? variantIdsKey.split(',') : []
        fetchProductStockCached(product.id, variantIds).then((data) => {
            if (!cancelled && data) {
                setLiveInventory(data)
            }
        })
        return () => { cancelled = true }
    }, [product?.id, variantIdsKey])

    const effectiveStock = liveInventory !== null ? liveInventory.qty : totalStock
    const lowStockThreshold = liveInventory?.threshold ?? 5
    const statusUpper = String(product?.status || '').toUpperCase()
    const isOutOfStock = statusUpper === 'OUT_OF_STOCK' || product?.inStock === false || (effectiveStock !== null && effectiveStock <= 0)

    // Authentic shopper signal derived strictly from verified API data (no unproven marketing claims)
    const proofTag = useMemo(() => {
        if (isOutOfStock) {
            return {
                text: 'Out of Stock',
                className: 'text-rose-700 bg-rose-50/90 border-rose-200/70',
                dotClassName: 'bg-rose-500',
                isUrgent: true,
            }
        }

        // 1. Verifiable low inventory urgency from live inventory, variants, or LOW_STOCK status
        const isLowByQty = effectiveStock !== null && effectiveStock > 0 && (effectiveStock < 10 || effectiveStock <= lowStockThreshold)
        if (isLowByQty || statusUpper === 'LOW_STOCK') {
            return {
                text: effectiveStock !== null && effectiveStock > 0 ? `Only ${effectiveStock} left in stock` : 'Low Stock',
                className: 'text-amber-800 bg-amber-50/90 border-amber-200/70',
                dotClassName: 'bg-amber-500 animate-pulse',
                isUrgent: true,
            }
        }

        // 2. Verifiable variant options count if multiple exist
        if (Array.isArray(product?.variants) && product.variants.length > 1) {
            return {
                text: `In Stock • ${product.variants.length} Options`,
                className: 'text-emerald-800 bg-emerald-50/90 border-emerald-200/70',
                dotClassName: 'bg-emerald-500',
                isUrgent: false,
            }
        }

        // 3. Verifiable in-stock signal (avoid showing green In Stock before stock is confirmed)
        if (effectiveStock === null && statusUpper !== 'IN_STOCK' && statusUpper !== 'PUBLISHED') {
            return null
        }
        if (effectiveStock === null) {
            return {
                text: 'Checking stock',
                className: 'text-slate-600 bg-slate-100/80 border-slate-200/70',
                dotClassName: 'bg-slate-400',
                isUrgent: false,
            }
        }

        return {
            text: 'In Stock',
            className: 'text-emerald-800 bg-emerald-50/90 border-emerald-200/70',
            dotClassName: 'bg-emerald-500',
            isUrgent: false,
        }
    }, [effectiveStock, isOutOfStock, lowStockThreshold, statusUpper, product?.variants])

    // Resolve product image safely
    const imageSrc = (Array.isArray(product?.images) && product.images[0]) || product?.imageUrl || assets.product_img1

    useEffect(() => {
        if (imgRef.current && imgRef.current.complete && imgRef.current.naturalWidth > 0) {
            setLoaded(true)
            return
        }

        const timer = setTimeout(() => {
            setLoaded(true)
        }, 600)
        return () => clearTimeout(timer)
    }, [imageSrc])

    const handleQuickAddToCart = (e) => {
        e.preventDefault()
        e.stopPropagation()
        dispatch(addToCart({ productId: product.id, quantity: 1 }))
        triggerCartPopup(product)

        if (isAuthenticated) {
            enqueueCartSync(dispatch, async () => {
                const res = await graphqlRequest(ADD_TO_CART_MUTATION, {
                    input: {
                        productId: String(product.id),
                        quantity: 1,
                    },
                })
                return res?.addToCart
            })
        }
    }

    const handleIncrementQty = (e) => {
        e.preventDefault()
        e.stopPropagation()
        dispatch(addToCart({ productId: product.id, quantity: 1 }))
        triggerCartPopup(product)

        if (isAuthenticated) {
            enqueueCartSync(dispatch, async () => {
                const res = await graphqlRequest(ADD_TO_CART_MUTATION, {
                    input: {
                        productId: String(product.id),
                        quantity: 1,
                    },
                })
                return res?.addToCart
            })
        }
    }

    const handleDecrementQty = (e) => {
        e.preventDefault()
        e.stopPropagation()
        dispatch(removeFromCart({ productId: product.id, quantity: 1 }))

        if (isAuthenticated) {
            enqueueCartSync(dispatch, async () => {
                const res = await graphqlRequest(REMOVE_FROM_CART_MUTATION, {
                    productId: String(product.id),
                    userId: user?.id ? String(user.id) : undefined,
                })
                return res?.removeFromCart
            })
        }
    }

    return (
        <div className='group relative flex flex-col bg-white rounded-2xl border border-slate-200 shadow-sm shadow-slate-200/60 hover:border-emerald-300 hover:shadow-xl hover:shadow-slate-200/80 transition-all duration-300 overflow-hidden select-none w-full'>
            {/* Top Media Showcase Container */}
            <div className='relative h-48 sm:h-52 w-full overflow-hidden bg-gradient-to-b from-slate-100 via-slate-100/80 to-slate-200/50 border-b border-slate-100 p-3 flex items-center justify-center'>
                <Link href={`/product/${product.id}`} className='flex items-center justify-center w-full h-full'>
                    {/* Shimmer background placeholder */}
                    {!loaded && (
                        <div className='absolute inset-0 pointer-events-none z-0'>
                            <div className='w-full h-full bg-slate-100 relative overflow-hidden'>
                                <div className='absolute inset-0 -translate-x-full animate-[shimmer_1.4s_infinite] bg-gradient-to-r from-transparent via-white/80 to-transparent' />
                            </div>
                        </div>
                    )}

                    <Image
                        ref={(node) => {
                            imgRef.current = node
                            if (node && node.complete && node.naturalWidth > 0) {
                                setLoaded(true)
                            }
                        }}
                        key={typeof imageSrc === 'string' ? imageSrc : 'card-img'}
                        width={400}
                        height={400}
                        unoptimized
                        onLoad={() => setLoaded(true)}
                        onError={() => setLoaded(true)}
                        className={`max-h-full max-w-full w-auto h-auto object-contain rounded-xl drop-shadow-sm transition-transform duration-500 ease-out ${
                            isOutOfStock ? 'opacity-45 grayscale-[60%]' : 'group-hover:scale-105'
                        }`}
                        src={imageSrc}
                        alt={product.name || "Product"}
                    />
                </Link>

                {/* Subtle top-left status or discount badge */}
                {isOutOfStock ? (
                    <div className='absolute top-2.5 left-2.5 z-10 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-slate-900/75 text-white backdrop-blur-xs select-none pointer-events-none'>
                        Sold Out
                    </div>
                ) : discount > 0 && (
                    <div className='absolute top-2.5 left-2.5 z-10 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black tracking-tight bg-gradient-to-r from-rose-600 via-rose-500 to-red-500 text-white shadow-md shadow-rose-600/30 ring-1 ring-white/30 backdrop-blur-xs select-none pointer-events-none transition-transform group-hover:scale-105 duration-200'>
                        <span>{discount}% OFF</span>
                    </div>
                )}

                {/* Sleek Floating Action Bar on Hover */}
                <div
                    className="absolute inset-x-2.5 bottom-2.5 z-20 flex items-center gap-1.5 opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-200 ease-out"
                    onClick={(e) => { e.preventDefault(); e.stopPropagation(); }}
                >
                    {isOutOfStock ? (
                        <button
                            type="button"
                            onClick={(e) => {
                                e.preventDefault()
                                e.stopPropagation()
                                router.push(`/product/${product.id}`)
                            }}
                            className="flex-1 py-1.5 sm:py-2 px-3 bg-white/95 hover:bg-white text-slate-700 border border-slate-200/90 hover:border-slate-300 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 shadow-md active:scale-95 transition backdrop-blur-md cursor-pointer"
                        >
                            <span>View Details</span>
                            <ArrowRight size={13} />
                        </button>
                    ) : cartQty > 0 ? (
                        <div className="flex-1 flex items-center justify-between bg-white/95 backdrop-blur-md border border-slate-200/90 rounded-xl p-1 shadow-md">
                            <button
                                type="button"
                                onClick={handleDecrementQty}
                                className="size-6 sm:size-7 flex items-center justify-center rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 active:scale-90 transition font-bold text-xs cursor-pointer"
                                title="Decrease quantity"
                            >
                                <Minus size={11} strokeWidth={2.5} />
                            </button>
                            <span className="text-[11px] sm:text-xs font-bold text-slate-800">
                                {cartQty} in cart
                            </span>
                            <button
                                type="button"
                                onClick={handleIncrementQty}
                                className="size-6 sm:size-7 flex items-center justify-center rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white active:scale-90 transition font-bold text-xs shadow-xs cursor-pointer"
                                title="Increase quantity"
                            >
                                <Plus size={11} strokeWidth={2.5} />
                            </button>
                        </div>
                    ) : (
                        <button
                            type="button"
                            onClick={handleQuickAddToCart}
                            className="flex-1 py-1.5 sm:py-2 px-2.5 bg-white/95 hover:bg-white text-slate-900 border border-slate-200/90 hover:border-slate-300 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 shadow-md active:scale-95 transition backdrop-blur-md cursor-pointer"
                        >
                            <ShoppingCart size={13} className="text-emerald-600" />
                            <span>Add</span>
                        </button>
                    )}
                    {!isOutOfStock && (
                        <button
                            type="button"
                            onClick={(e) => {
                                e.preventDefault()
                                e.stopPropagation()
                                router.push(`/product/${product.id}`)
                            }}
                            className="py-1.5 sm:py-2 px-2 bg-white/95 hover:bg-white text-slate-700 border border-slate-200/90 hover:border-slate-300 rounded-xl text-xs font-semibold flex items-center justify-center shadow-md active:scale-95 transition backdrop-blur-md cursor-pointer shrink-0"
                            title="View details"
                        >
                            <ArrowRight size={13} />
                        </button>
                    )}
                </div>
            </div>

            {/* Product Meta & Pricing */}
            <div className='p-3.5 sm:p-4 flex flex-col flex-1 justify-between gap-3 bg-white'>
                <div className='space-y-1.5'>
                    {/* Authentic Verification Pill / Rating + Urgent Stock Badge */}
                    <div className='flex items-center justify-between gap-2 flex-wrap'>
                        {rating > 0 && (
                            <div className='flex items-center gap-1.5'>
                                <div className='flex items-center gap-0.5'>
                                    {Array(5).fill('').map((_, index) => (
                                        <StarIcon
                                            key={index}
                                            size={11}
                                            className='text-transparent'
                                            fill={Math.round(rating) >= index + 1 ? "#00C950" : "#D1D5DB"}
                                        />
                                    ))}
                                </div>
                                <span className='text-[11px] font-semibold text-slate-500'>
                                    ({rating.toFixed(1)})
                                </span>
                            </div>
                        )}
                        {(rating <= 0 || proofTag?.isUrgent) && proofTag && (
                            <span className={`inline-flex items-center gap-1.5 text-[10px] font-medium px-2 py-0.5 rounded-full border ${proofTag.className}`}>
                                <span className={`size-1.5 rounded-full ${proofTag.dotClassName}`} />
                                {proofTag.text}
                            </span>
                        )}
                    </div>

                    {/* Product Name (2-line clamp for full legibility) */}
                    <Link href={`/product/${product.id}`} className='block group-hover:text-emerald-600 transition-colors'>
                        <h3 className='font-semibold text-slate-900 text-xs sm:text-sm line-clamp-2 leading-snug' title={product.name}>
                            {product.name}
                        </h3>
                    </Link>
                </div>

                {/* Price Row */}
                <div className='pt-2.5 px-1 border-t border-slate-100 flex items-baseline justify-between gap-2 flex-wrap'>
                    <div className='flex items-baseline gap-1.5 flex-wrap'>
                        <span className={`font-bold text-sm sm:text-base ${isOutOfStock ? 'text-slate-500' : 'text-slate-900'}`}>
                            {formatPrice(product.price)}
                        </span>
                        {discount > 0 && (
                            <span className='text-[11px] text-slate-400 line-through'>
                                {formatPrice(mrp)}
                            </span>
                        )}
                    </div>
                    {discount > 0 && !isOutOfStock && (
                        <span className='inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/70 shadow-2xs'>
                            Save {formatPrice(mrp - price)}
                        </span>
                    )}
                </div>
            </div>
        </div>
    )
}

export default ProductCard
