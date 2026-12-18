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
    Plus,
    Minus,
    Zap,
    Tag,
    Check
} from 'lucide-react'
import { assets } from '@/assets/assets'
import { useCurrency } from '@/lib/features/currency/useCurrency'
import { addToCart, removeFromCart } from '@/lib/features/cart/cartSlice'
import { enqueueCartSync } from '@/lib/features/cart/cartSync'
import { graphqlRequest } from '@/lib/apiClient'
import { ADD_TO_CART_MUTATION, REMOVE_FROM_CART_MUTATION } from '@/lib/graphql/cart'
import { triggerCartPopup } from './CartAddedPopup'
import { getCachedStock, requestBatchStock } from '@/lib/stockCache'
import toast from 'react-hot-toast'
import { VelocityTiltCard, PulseConfirm, usePulseConfirm, CrossfadeIcon, MagneticButton, ButtonToProgress } from './motion'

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
        // Coalesce all product stock lookups into a single batched public `stock` GraphQL query
        const batchData = await requestBatchStock(productId).then((st) => {
            if (st && typeof st.availableQuantity === 'number') {
                return {
                    qty: st.availableQuantity,
                    threshold: typeof st.lowStockThreshold === 'number' ? st.lowStockThreshold : 5,
                }
            }
            return null
        })

        stockCache.set(key, { data: batchData, ts: Date.now() })
        return batchData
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
    const [buyingNow, setBuyingNow] = useState(false)
    const [addedBadgeKey, setAddedBadgeKey] = useState(0)
    const imgRef = useRef(null)
    const { pulsing: cartPulsing, trigger: triggerCartPulse } = usePulseConfirm(650)

    // Authentic rating calculation from actual user reviews / product data
    const rating = typeof product?.avgRating === 'number' && product.avgRating > 0
        ? product.avgRating
        : (Array.isArray(product?.rating) && product.rating.length > 0
            ? (product.rating.reduce((acc, curr) => acc + (curr.rating || 0), 0) / product.rating.length)
            : 0)

    const activeVariants = useMemo(
        () => (Array.isArray(product?.variants) ? product.variants.filter(v => v && !v.deletedAt && String(v.status || '').toUpperCase() !== 'DELETED') : []),
        [product?.variants]
    )

    // Authentic price & discount calculation (fallback to first active variant if root price is 0)
    const rawPrice = typeof product.price === 'number' ? product.price : parseFloat(product.price) || 0
    const price = rawPrice > 0 ? rawPrice : (Number(activeVariants[0]?.price) || 0)
    const rawMrp = typeof product.mrp === 'number' ? product.mrp : parseFloat(product.mrp) || 0
    const mrp = rawMrp >= price ? rawMrp : (Number(activeVariants[0]?.mrp) || price)
    const discount = mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0

    // Calculate total stock from active variants or product stock (verifiable directly from API data)
    const totalStock = useMemo(() => {
        if (activeVariants.length > 0) {
            return activeVariants.reduce((acc, v) => acc + (typeof v.stock === 'number' ? v.stock : (parseInt(v.stock, 10) || 0)), 0)
        }
        if (typeof product?.stock === 'number') {
            return product.stock
        }
        return null
    }, [activeVariants, product?.stock])

    const [liveInventory, setLiveInventory] = useState(() => {
        const cached = getCachedStock(product?.id, null)
        return cached && typeof cached.availableQuantity === 'number'
            ? { qty: cached.availableQuantity, threshold: cached.lowStockThreshold ?? 5 }
            : null
    })
    const [stockLoading, setStockLoading] = useState(() => !getCachedStock(product?.id, null))

    const variantIdsKey = useMemo(
        () => (Array.isArray(product?.variants) ? product.variants.map((v) => v.id).filter(Boolean).join(',') : ''),
        [product?.variants]
    )

    useEffect(() => {
        if (!product?.id) return
        let cancelled = false
        const variantIds = variantIdsKey ? variantIdsKey.split(',') : []
        if (!getCachedStock(product.id, null)) {
            setStockLoading(true)
        }
        fetchProductStockCached(product.id, variantIds)
            .then((data) => {
                if (!cancelled && data) {
                    setLiveInventory(data)
                }
            })
            .finally(() => {
                if (!cancelled) setStockLoading(false)
            })
        return () => { cancelled = true }
    }, [product?.id, variantIdsKey])

    const effectiveStock = useMemo(() => {
        if (activeVariants.length > 0 && totalStock !== null) {
            return liveInventory !== null ? Math.max(liveInventory.qty, totalStock) : totalStock
        }
        return liveInventory !== null ? liveInventory.qty : totalStock
    }, [activeVariants.length, liveInventory, totalStock])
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

        // 0. Show checking state while live inventory is still resolving (avoid flashing green In Stock)
        if (stockLoading && liveInventory === null) {
            return {
                text: 'Checking stock...',
                className: 'text-[#66625B] dark:text-[#B8B4AB] bg-[#F3F0EA] dark:bg-[#2C2A26] border-[#E4DFD6] dark:border-[#393630] animate-pulse',
                dotClassName: 'bg-[#9A7D52]',
                isUrgent: false,
            }
        }

        // 1. Verifiable low inventory urgency from live inventory, variants, or LOW_STOCK status
        const isLowByQty = effectiveStock !== null && effectiveStock > 0 && (effectiveStock < 10 || effectiveStock <= lowStockThreshold)
        if (isLowByQty || statusUpper === 'LOW_STOCK') {
            return {
                text: effectiveStock !== null && effectiveStock > 0 ? `Only ${effectiveStock} left in stock` : 'Low Stock',
                className: 'text-amber-800 dark:text-[#D48C46] bg-amber-50/90 dark:bg-[#2C2A26] border-amber-200/70 dark:border-[#D48C46]/40',
                dotClassName: 'bg-amber-500 animate-pulse',
                isUrgent: true,
            }
        }

        // 2. Verifiable variant options count if multiple exist
        if (Array.isArray(product?.variants) && product.variants.length > 1) {
            return {
                text: `In Stock • ${product.variants.length} Options`,
                className: 'text-[#9A7D52] dark:text-[#B49A70] bg-[#F3F0EA] dark:bg-[#2C2A26] border-[#E4DFD6] dark:border-[#393630]',
                dotClassName: 'bg-[#9A7D52] dark:bg-[#B49A70]',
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
                className: 'text-[#66625B] dark:text-[#B8B4AB] bg-[#F3F0EA] dark:bg-[#2C2A26] border-[#E4DFD6] dark:border-[#393630]',
                dotClassName: 'bg-[#9A7D52]',
                isUrgent: false,
            }
        }

        return {
            text: 'In Stock',
            className: 'text-[#9A7D52] dark:text-[#B49A70] bg-[#F3F0EA] dark:bg-[#2C2A26] border-[#E4DFD6] dark:border-[#393630]',
            dotClassName: 'bg-[#9A7D52] dark:bg-[#B49A70]',
            isUrgent: false,
        }
    }, [effectiveStock, isOutOfStock, lowStockThreshold, statusUpper, product?.variants, stockLoading, liveInventory])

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

    const defaultVariant = Array.isArray(product.variants)
        ? product.variants.find((v) => v && !v.deletedAt && String(v.status || '').toUpperCase() !== 'DELETED')
        : null
    const defaultVariantId = defaultVariant?.id ? String(defaultVariant.id) : undefined

    const handleQuickAddToCart = (e) => {
        e.preventDefault()
        e.stopPropagation()
        dispatch(addToCart({ productId: product.id, variantId: defaultVariantId || null, quantity: 1 }))
        triggerCartPopup(product)

        if (isAuthenticated) {
            enqueueCartSync(dispatch, async () => {
                const res = await graphqlRequest(ADD_TO_CART_MUTATION, {
                    input: {
                        productId: String(product.id),
                        ...(defaultVariantId ? { variantId: defaultVariantId } : {}),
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
        dispatch(addToCart({ productId: product.id, variantId: defaultVariantId || null, quantity: 1 }))
        triggerCartPopup(product)

        if (isAuthenticated) {
            enqueueCartSync(dispatch, async () => {
                const res = await graphqlRequest(ADD_TO_CART_MUTATION, {
                    input: {
                        productId: String(product.id),
                        ...(defaultVariantId ? { variantId: defaultVariantId } : {}),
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
        dispatch(removeFromCart({ productId: product.id, variantId: defaultVariantId || null, quantity: 1 }))

        if (isAuthenticated) {
            enqueueCartSync(dispatch, async () => {
                const res = await graphqlRequest(REMOVE_FROM_CART_MUTATION, {
                    productId: String(product.id),
                    ...(defaultVariantId ? { variantId: defaultVariantId } : {}),
                    userId: user?.id ? String(user.id) : undefined,
                })
                return res?.removeFromCart
            })
        }
    }

    const handleBuyNow = (e) => {
        e.preventDefault()
        e.stopPropagation()
        if (isOutOfStock || buyingNow) return
        setBuyingNow(true)

        if (cartQty <= 0) {
            dispatch(addToCart({ productId: product.id, variantId: defaultVariantId || null, quantity: 1 }))
            if (isAuthenticated) {
                enqueueCartSync(dispatch, async () => {
                    const res = await graphqlRequest(ADD_TO_CART_MUTATION, {
                        input: {
                            productId: String(product.id),
                            ...(defaultVariantId ? { variantId: defaultVariantId } : {}),
                            quantity: 1,
                        },
                    })
                    return res?.addToCart
                })
            }
        }
        setTimeout(() => {
            router.push('/cart')
        }, 180)
    }

    return (
        <VelocityTiltCard maxTilt={5} disabled={isOutOfStock} className="motion-stage-item w-full flex">
        <div
            onClick={() => router.push(`/product/${product.id}`)}
            className='group relative flex flex-col bg-white dark:bg-[#22211F] rounded-2xl border border-[#E4DFD6] dark:border-[#393630] shadow-xs hover:-translate-y-1 hover:border-[#9A7D52] dark:hover:border-[#B49A70] hover:shadow-xl hover:shadow-black/10 transition-all duration-300 overflow-hidden select-none w-full cursor-pointer'
        >
            {/* Top Media Showcase Container */}
            <div className='relative h-52 sm:h-56 w-full overflow-hidden bg-[#F7F5F0] dark:bg-[#EAE5DC] shadow-[inset_0_0_28px_rgba(28,27,25,0.05)] border-b border-[#E4DFD6] dark:border-[#393630] p-4 flex items-center justify-center'>
                <Link
                    href={`/product/${product.id}`}
                    onClick={(e) => e.stopPropagation()}
                    className='flex items-center justify-center w-full h-full'
                >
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
                        className={`max-h-full max-w-full w-auto h-auto object-contain mix-blend-multiply rounded-xl drop-shadow-sm transition-transform duration-500 ease-out ${
                            isOutOfStock ? 'opacity-45 grayscale-[60%]' : 'group-hover:scale-105'
                        }`}
                        src={imageSrc}
                        alt={product.name || "Product"}
                    />
                </Link>

                {/* Top-left status or discount badge */}
                {isOutOfStock ? (
                    <div className='absolute top-3 left-3 z-10 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-slate-900/80 text-white backdrop-blur-xs select-none pointer-events-none'>
                        Sold Out
                    </div>
                ) : discount > 0 && (
                    <div className='absolute top-3 left-3 z-10 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-tight bg-[#1C1B19] text-[#B49A70] border border-[#393630] shadow-sm select-none pointer-events-none'>
                        <span>{discount}% OFF</span>
                    </div>
                )}
            </div>

            {/* Product Meta & Pricing */}
            <div className='p-3.5 sm:p-4 flex flex-col flex-1 justify-between gap-3 bg-white dark:bg-[#22211F]'>
                <div className='space-y-2'>
                    {/* Rating & Stock Badge */}
                    <div className='flex items-center justify-between gap-2 flex-wrap min-h-[20px]'>
                        {rating > 0 ? (
                            <div className='flex items-center gap-1.5'>
                                <div className='flex items-center gap-0.5'>
                                    {Array(5).fill('').map((_, index) => (
                                        <StarIcon
                                            key={index}
                                            size={11}
                                            className='text-transparent'
                                            fill={Math.round(rating) >= index + 1 ? "#B49A70" : "#D6D1C7"}
                                        />
                                    ))}
                                </div>
                                <span className='text-[11px] font-semibold text-slate-500'>
                                    {rating.toFixed(1)}
                                </span>
                            </div>
                        ) : <span />}
                        {(rating <= 0 || proofTag?.isUrgent) && proofTag && (
                            <span className={`inline-flex items-center gap-1.5 text-[10px] font-semibold px-2 py-0.5 rounded-full border ${proofTag.className}`}>
                                <span className={`size-1.5 rounded-full ${proofTag.dotClassName}`} />
                                {proofTag.text}
                            </span>
                        )}
                    </div>

                    {/* Product Name */}
                    <h3 className='font-semibold text-[#1C1B19] dark:text-[#F0EEE9] group-hover:text-[#9A7D52] dark:group-hover:text-[#B49A70] transition-colors text-xs sm:text-sm line-clamp-2 leading-snug' title={product.name}>
                        {product.name}
                    </h3>
                </div>

                {/* Price & Actions */}
                <div className='pt-2.5 border-t border-[#E4DFD6] dark:border-[#393630] space-y-2.5'>
                    <div className='flex items-center justify-between gap-2 flex-wrap'>
                        <div className='flex items-baseline gap-1.5 flex-wrap'>
                            <span className={`font-extrabold text-base sm:text-lg tracking-tight ${isOutOfStock ? 'text-[#66625B]' : 'text-[#1C1B19] dark:text-[#F0EEE9]'}`}>
                                {formatPrice(product.price)}
                            </span>
                            {discount > 0 && (
                                <span className='text-xs text-[#66625B] dark:text-[#B8B4AB] line-through font-medium'>
                                    {formatPrice(mrp)}
                                </span>
                            )}
                        </div>
                        {discount > 0 && !isOutOfStock && (
                            <span className='inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#F3F0EA] dark:bg-[#2C2A26] text-[#9A7D52] dark:text-[#B49A70] border border-[#E4DFD6] dark:border-[#393630]'>
                                <Tag size={10} className='text-[#9A7D52] dark:text-[#B49A70]' />
                                Save {formatPrice(mrp - price)}
                            </span>
                        )}
                    </div>

                    {/* Action Row: Quick Cart + Buy Now */}
                    <div
                        className='flex items-center gap-2'
                        onClick={(e) => e.stopPropagation()}
                    >
                        {!isOutOfStock && (
                            cartQty > 0 ? (
                                <PulseConfirm active={cartPulsing}>
                                    <div className="flex items-center gap-1 bg-[#F3F0EA] dark:bg-[#2C2A26] border border-[#E4DFD6] dark:border-[#393630] rounded-xl p-1 shrink-0">
                                        <button
                                            type="button"
                                            onClick={handleDecrementQty}
                                            className="size-8 sm:size-7 flex items-center justify-center rounded-lg bg-white dark:bg-[#22211F] hover:bg-[#FAF8F4] dark:hover:bg-[#393630] text-[#1C1B19] dark:text-[#F0EEE9] border border-[#E4DFD6] dark:border-[#393630] motion-press cursor-pointer"
                                            title="Decrease quantity"
                                        >
                                            <Minus size={12} strokeWidth={2.5} />
                                        </button>
                                        <span className="min-w-[18px] text-center text-xs font-bold text-[#1C1B19] dark:text-[#F0EEE9]">
                                            {cartQty}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                triggerCartPulse()
                                                handleIncrementQty(e)
                                            }}
                                            className="size-8 sm:size-7 flex items-center justify-center rounded-lg bg-[#1C1B19] dark:bg-[#B49A70] text-[#FAF8F4] dark:text-[#171716] motion-press shadow-2xs cursor-pointer"
                                            title="Increase quantity"
                                        >
                                            <Plus size={12} strokeWidth={2.5} />
                                        </button>
                                    </div>
                                </PulseConfirm>
                            ) : (
                                <div className="relative group/cart shrink-0">
                                    {addedBadgeKey > 0 && (
                                        <span
                                            key={addedBadgeKey}
                                            className="pointer-events-none absolute -top-6 left-1/2 -translate-x-1/2 z-30 px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-extrabold shadow-md motion-float-badge whitespace-nowrap"
                                        >
                                            +1 Added
                                        </span>
                                    )}
                                    {/* Mini Add to Cart Hover Popup */}
                                    <div className="pointer-events-none absolute bottom-full left-0 mb-2 z-30 opacity-0 translate-y-1 group-hover/cart:opacity-100 group-hover/cart:translate-y-0 transition-all duration-150 ease-out">
                                        <div className="relative whitespace-nowrap rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white shadow-lg shadow-slate-900/20 flex items-center gap-1">
                                            <Plus size={11} className="text-emerald-400" strokeWidth={2.75} />
                                            <span>Add to Cart</span>
                                            <span className="absolute -bottom-1 left-3.5 size-2 rotate-45 bg-slate-900" />
                                        </div>
                                    </div>
                                    <PulseConfirm active={cartPulsing}>
                                        <button
                                            type="button"
                                            disabled={stockLoading && liveInventory === null}
                                            onClick={(e) => {
                                                triggerCartPulse()
                                                setAddedBadgeKey((k) => k + 1)
                                                handleQuickAddToCart(e)
                                            }}
                                            aria-label="Add to cart"
                                            className="size-10 sm:size-9 rounded-xl border border-[#E4DFD6] dark:border-[#393630] bg-[#FAF8F4] dark:bg-[#2C2A26] hover:border-[#9A7D52] dark:hover:border-[#B49A70] text-[#1C1B19] dark:text-[#F0EEE9] flex items-center justify-center motion-press cursor-pointer disabled:opacity-50"
                                        >
                                            <CrossfadeIcon iconKey={cartPulsing ? 'added' : 'cart'}>
                                                {cartPulsing ? <Check size={15} className="text-[#9A7D52] dark:text-[#B49A70]" /> : <ShoppingCart size={15} />}
                                            </CrossfadeIcon>
                                        </button>
                                    </PulseConfirm>
                                </div>
                            )
                        )}

                        <ButtonToProgress
                            type="button"
                            loading={buyingNow}
                            loadingLabel="Securing..."
                            disabled={isOutOfStock}
                            onClick={handleBuyNow}
                            className={`group/btn flex-1 h-10 sm:h-9 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all duration-200 ${
                                isOutOfStock
                                    ? 'bg-[#F3F0EA] dark:bg-[#2C2A26] text-[#66625B] border border-[#E4DFD6] dark:border-[#393630] cursor-not-allowed'
                                    : 'bg-[#1C1B19] hover:bg-[#33312D] dark:bg-[#B49A70] dark:hover:bg-[#c4aa80] text-[#FAF8F4] dark:text-[#171716] shadow-xs cursor-pointer'
                            }`}
                        >
                            {isOutOfStock ? (
                                <span>Out of Stock</span>
                            ) : (
                                <>
                                    <span>Buy Now</span>
                                    <ArrowRight size={13} className='opacity-75 group-hover/btn:opacity-100 group-hover/btn:translate-x-0.5 transition-all' />
                                </>
                            )}
                        </ButtonToProgress>
                    </div>
                </div>
            </div>
        </div>
        </VelocityTiltCard>
    )
}

export default ProductCard
