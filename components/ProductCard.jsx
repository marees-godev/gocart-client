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
import { flyGreenDotToCart } from '@/lib/cartFlyAnimation'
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
    const [imgFailed, setImgFailed] = useState(false)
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

        // 0. Show checking state while live inventory is still resolving
        if (stockLoading && liveInventory === null) {
            return {
                text: 'Checking stock...',
                className: 'text-[var(--gc-muted)] bg-[var(--gc-surface)] border-[var(--gc-border)] animate-pulse',
                dotClassName: 'bg-[var(--gc-muted)]',
                isUrgent: false,
            }
        }

        // 1. Verifiable low inventory urgency from live inventory, variants, or LOW_STOCK status
        const isLowByQty = effectiveStock !== null && effectiveStock > 0 && (effectiveStock < 10 || effectiveStock <= lowStockThreshold)
        if (isLowByQty || statusUpper === 'LOW_STOCK') {
            return {
                text: effectiveStock !== null && effectiveStock > 0 ? `Only ${effectiveStock} left` : 'Low Stock',
                className: 'text-amber-800 dark:text-amber-300 bg-[var(--gc-amber-wash)] border-[#F59E0B]/30',
                dotClassName: 'bg-[#F59E0B]',
                isUrgent: true,
            }
        }

        // 2. Verifiable variant options count if multiple exist
        if (Array.isArray(product?.variants) && product.variants.length > 1) {
            return {
                text: `In Stock · ${product.variants.length} Options`,
                className: 'text-[#008236] dark:text-[#22C55E] bg-[var(--gc-green-wash)] border-[#00A63E]/20',
                dotClassName: 'bg-[#00A63E]',
                isUrgent: false,
            }
        }

        // 3. Verifiable in-stock signal
        if (effectiveStock === null && statusUpper !== 'IN_STOCK' && statusUpper !== 'PUBLISHED') {
            return null
        }
        if (effectiveStock === null) {
            return {
                text: 'Checking stock',
                className: 'text-[var(--gc-muted)] bg-[var(--gc-surface)] border-[var(--gc-border)]',
                dotClassName: 'bg-[var(--gc-muted)]',
                isUrgent: false,
            }
        }

        return {
            text: 'In Stock',
            className: 'text-[#008236] dark:text-[#22C55E] bg-[var(--gc-green-wash)] border-[#00A63E]/20',
            dotClassName: 'bg-[#00A63E]',
            isUrgent: false,
        }
    }, [effectiveStock, isOutOfStock, lowStockThreshold, statusUpper, product?.variants, stockLoading, liveInventory])

    // Resolve product image safely (+ secondary hover image if available)
    const imageSrc = (Array.isArray(product?.images) && product.images[0]) || product?.imageUrl || assets.product_img1
    const secondaryImageSrc = Array.isArray(product?.images) && product.images.length > 1 && product.images[1] !== imageSrc
        ? product.images[1]
        : null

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
        <VelocityTiltCard maxTilt={4} disabled={isOutOfStock} className="motion-stage-item w-full flex">
        <div
            onClick={() => router.push(`/product/${product.id}`)}
            className='group relative flex flex-col h-full bg-[var(--gc-white)] rounded-2xl border border-[var(--gc-border)] shadow-[var(--gc-shadow-xs)] hover:-translate-y-1 hover:border-[#00A63E]/50 hover:shadow-[var(--gc-shadow-md)] transition-all duration-200 overflow-hidden select-none w-full cursor-pointer'
        >
            {/* Top Media Showcase Container — Uniform Square/Fixed Stage */}
            <div className='relative aspect-[4/3] w-full overflow-hidden bg-[var(--gc-surface)] border-b border-[var(--gc-border)] p-5 flex items-center justify-center shrink-0'>
                <Link
                    href={`/product/${product.id}`}
                    onClick={(e) => e.stopPropagation()}
                    className='relative flex items-center justify-center w-full h-full'
                >
                    {!loaded && (
                        <div className='absolute inset-0 pointer-events-none z-0'>
                            <div className='w-full h-full bg-[var(--gc-surface)] relative overflow-hidden'>
                                <div className='absolute inset-0 -translate-x-full animate-[shimmer_1.4s_infinite] bg-gradient-to-r from-transparent via-white/60 dark:via-white/10 to-transparent' />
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
                        onError={() => {
                            setImgFailed(true)
                            setLoaded(true)
                        }}
                        className={`w-full h-full object-contain rounded-lg transition-all duration-300 ease-out ${
                            isOutOfStock
                                ? 'opacity-45 grayscale-[60%]'
                                : secondaryImageSrc
                                    ? 'group-hover:opacity-0 group-hover:scale-105'
                                    : 'group-hover:scale-105'
                        }`}
                        src={imgFailed ? assets.product_img1 : imageSrc}
                        alt={product.name || "Product"}
                    />
                    {secondaryImageSrc && !isOutOfStock && (
                        <Image
                            width={400}
                            height={400}
                            unoptimized
                            className='absolute inset-0 m-auto w-full h-full object-contain rounded-lg opacity-0 scale-95 group-hover:opacity-100 group-hover:scale-105 transition-all duration-300 ease-out pointer-events-none'
                            src={secondaryImageSrc}
                            alt={`${product.name || "Product"} alternate view`}
                        />
                    )}
                </Link>

                {/* Top-left status or genuine discount badge */}
                {isOutOfStock ? (
                    <div className='absolute top-3 left-3 z-10 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[var(--gc-ink)]/85 text-white select-none pointer-events-none'>
                        Sold Out
                    </div>
                ) : discount > 0 && (
                    <div className='absolute top-3 left-3 z-10 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold tabular-nums bg-[#F59E0B] text-[#1E2939] shadow-xs select-none pointer-events-none'>
                        <span>{discount}% OFF</span>
                    </div>
                )}
            </div>

            {/* Uniform Content Body */}
            <div className='p-3.5 sm:p-4 flex flex-col flex-1 justify-between gap-3 bg-[var(--gc-white)]'>
                <div className='space-y-1.5'>
                    {/* Fixed-height Single-Line Meta Row */}
                    <div className='h-6 flex items-center justify-between gap-2 overflow-hidden'>
                        {rating > 0 ? (
                            <div className='flex items-center gap-1 shrink-0'>
                                <StarIcon
                                    size={12}
                                    className='text-transparent shrink-0'
                                    fill="#F59E0B"
                                />
                                <span className='text-[11px] font-bold text-[var(--gc-ink)] tabular-nums'>
                                    {rating.toFixed(1)}
                                </span>
                            </div>
                        ) : (
                            <span className='text-[11px] font-medium text-[var(--gc-muted)] truncate'>
                                {product.category || 'GoCart Pick'}
                            </span>
                        )}
                        {proofTag && (
                            <span className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full border whitespace-nowrap shrink-0 ${proofTag.className}`}>
                                <span className={`size-1.5 rounded-full shrink-0 ${proofTag.dotClassName}`} />
                                {proofTag.isUrgent || proofTag.text === 'Out of Stock' ? proofTag.text : 'In Stock'}
                            </span>
                        )}
                    </div>

                    {/* Fixed 2-line Product Title Height */}
                    <h3 className='font-heading font-semibold text-[var(--gc-ink)] group-hover:text-[#008236] dark:group-hover:text-[#22C55E] transition-colors text-xs sm:text-sm line-clamp-2 min-h-[2.4rem] leading-snug' title={product.name}>
                        {product.name}
                    </h3>
                </div>

                {/* Uniform Price & Action Footer */}
                <div className='mt-auto pt-2.5 border-t border-[var(--gc-border)] space-y-2.5'>
                    <div className='h-7 flex items-baseline gap-2 whitespace-nowrap overflow-hidden tabular-nums'>
                        <span className={`font-heading font-bold text-base sm:text-lg tracking-tight ${isOutOfStock ? 'text-[var(--gc-muted)]' : 'text-[var(--gc-ink)]'}`}>
                            {formatPrice(product.price)}
                        </span>
                        {discount > 0 && (
                            <span className='text-xs text-[var(--gc-muted)] line-through font-medium'>
                                {formatPrice(mrp)}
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
                                    <div className="flex items-center gap-1 bg-[var(--gc-surface)] border border-[var(--gc-border)] rounded-xl p-1 shrink-0">
                                        <button
                                            type="button"
                                            onClick={handleDecrementQty}
                                            className="size-8 sm:size-7 flex items-center justify-center rounded-lg bg-[var(--gc-white)] hover:bg-[var(--gc-paper)] text-[var(--gc-ink)] border border-[var(--gc-border)] motion-press cursor-pointer"
                                            aria-label="Decrease quantity"
                                        >
                                            <Minus size={12} strokeWidth={2.5} />
                                        </button>
                                        <span className="min-w-[18px] text-center text-xs font-bold tabular-nums text-[var(--gc-ink)]">
                                            {cartQty}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                triggerCartPulse()
                                                flyGreenDotToCart(e.currentTarget)
                                                handleIncrementQty(e)
                                            }}
                                            className="size-8 sm:size-7 flex items-center justify-center rounded-lg bg-[#008236] hover:bg-[#00A63E] text-white motion-press shadow-2xs cursor-pointer"
                                            aria-label="Increase quantity"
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
                                            className="pointer-events-none absolute -top-6 left-1/2 -translate-x-1/2 z-30 px-2 py-0.5 rounded-full bg-[#00A63E] text-white text-[10px] font-bold shadow-md motion-float-badge whitespace-nowrap"
                                        >
                                            +1 Added
                                        </span>
                                    )}
                                    <PulseConfirm active={cartPulsing}>
                                        <button
                                            type="button"
                                            disabled={stockLoading && liveInventory === null}
                                            onClick={(e) => {
                                                triggerCartPulse()
                                                setAddedBadgeKey((k) => k + 1)
                                                flyGreenDotToCart(e.currentTarget)
                                                handleQuickAddToCart(e)
                                            }}
                                            aria-label="Add to cart"
                                            title="Add to cart"
                                            className="size-10 sm:size-9 rounded-xl border border-[var(--gc-border)] bg-[var(--gc-paper)] hover:border-[#00A63E] hover:bg-[var(--gc-green-wash)] text-[var(--gc-slate)] hover:text-[#008236] flex items-center justify-center motion-press cursor-pointer disabled:opacity-50"
                                        >
                                            <CrossfadeIcon iconKey={cartPulsing ? 'added' : 'cart'}>
                                                {cartPulsing ? <Check size={15} className="text-[#00A63E]" /> : <ShoppingCart size={15} />}
                                            </CrossfadeIcon>
                                        </button>
                                    </PulseConfirm>
                                </div>
                            )
                        )}

                        <ButtonToProgress
                            type="button"
                            loading={buyingNow}
                            loadingLabel="Adding..."
                            disabled={isOutOfStock}
                            onClick={handleBuyNow}
                            className={`group/btn flex-1 h-10 sm:h-9 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all duration-200 ${
                                isOutOfStock
                                    ? 'bg-[var(--gc-surface)] text-[var(--gc-muted)] border border-[var(--gc-border)] cursor-not-allowed'
                                    : 'bg-[#008236] hover:bg-[#00A63E] text-white shadow-xs cursor-pointer'
                            }`}
                        >
                            {isOutOfStock ? (
                                <span>Out of Stock</span>
                            ) : (
                                <>
                                    <span>Buy Now</span>
                                    <ArrowRight size={13} className='opacity-80 group-hover/btn:opacity-100 group-hover/btn:translate-x-0.5 transition-all' />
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
