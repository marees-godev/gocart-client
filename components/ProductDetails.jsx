'use client'

import { addToCart } from "@/lib/features/cart/cartSlice"
import { enqueueCartSync } from "@/lib/features/cart/cartSync"
import { StarIcon, TagIcon, EarthIcon, CreditCardIcon, ShieldCheck, Sparkles, MapPin, Truck, CheckCircle2, AlertCircle, Loader2, Flag, ShoppingBag, Zap, ChevronLeft, ChevronRight, ZoomIn, ZoomOut, RotateCcw, X } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState, useEffect, useRef } from "react"
import Image from "next/image"
import Counter from "./Counter"
import ExchangeModal from "./ExchangeModal"
import ReportProductModal from "./ReportProductModal"
import Loading from "./Loading"
import { promptLoginModal } from "./AuthModalContext"
import { triggerCartPopup } from "./CartAddedPopup"
import { useDispatch, useSelector } from "react-redux"
import toast from "react-hot-toast"
import { PulseConfirm, usePulseConfirm, CrossfadeIcon, MagneticButton, ButtonToProgress, ConfettiBurst } from "./motion"
import { assets } from "@/assets/assets"
import { useCurrency } from "@/lib/features/currency/useCurrency"
import { graphqlRequest } from "@/lib/apiClient"
import { ADD_TO_CART_MUTATION } from "@/lib/graphql/cart"
import { GET_PRODUCT_RATINGS_QUERY } from "@/lib/graphql/rating"
import { GET_STOCK_QUERY } from "@/lib/graphql/inventory"
import { GET_LOCATION_BY_PINCODE_QUERY } from "@/lib/graphql/address"
import { getCachedStock, setCachedStock } from "@/lib/stockCache"

const ProductDetails = ({ product, onVariantChange }) => {
    const productId = product.id
    const { formatPrice } = useCurrency()

    const cart = useSelector((state) => state.cart.cartItems)
    const cartItemList = useSelector((state) => state.cart.items)
    const { isAuthenticated } = useSelector((state) => state.auth)
    const dispatch = useDispatch()
    const router = useRouter()

    const images = (Array.isArray(product?.images) && product.images.length > 0)
        ? product.images
        : (product?.imageUrl ? [product.imageUrl] : [assets.product_img1])

    const activeVariants = Array.isArray(product?.variants)
        ? product.variants.filter((v) => v && !v.deletedAt && String(v.status || '').toUpperCase() !== 'DELETED')
        : []

    const [mainImage, setMainImage] = useState(images[0])
    const [mainLoaded, setMainLoaded] = useState(false)
    const [selectedVariant, setSelectedVariant] = useState(activeVariants[0] || null)

    useEffect(() => {
        onVariantChange?.(selectedVariant)
    }, [selectedVariant, onVariantChange])

    // Safety fallback: auto-clear loading state if browser already has image in cache
    useEffect(() => {
        const timer = setTimeout(() => {
            setMainLoaded(true)
        }, 400)
        return () => clearTimeout(timer)
    }, [mainImage])

    useEffect(() => {
        if (images.length > 0 && images[0] !== mainImage) {
            setMainImage(images[0])
            setMainLoaded(false)
        }
        if (activeVariants.length > 0) {
            setSelectedVariant((prev) => {
                if (prev && activeVariants.some((v) => String(v.id) === String(prev.id))) {
                    return activeVariants.find((v) => String(v.id) === String(prev.id))
                }
                return activeVariants[0]
            })
        } else {
            setSelectedVariant(null)
        }
    }, [product])

    // Restore pending cart item if user just returned from login
    useEffect(() => {
        if (isAuthenticated && typeof window !== 'undefined') {
            const pendingItem = sessionStorage.getItem('pendingCartItem')
            if (pendingItem === productId) {
                dispatch(addToCart({ productId }))
                sessionStorage.removeItem('pendingCartItem')
                toast.success('Product added to your cart!')
            }
        }
    }, [isAuthenticated, productId, dispatch])

    const addToCartHandler = () => {
        const variantId = selectedVariant?.id ? String(selectedVariant.id) : undefined
        // Optimistically add to cart for both guests and authenticated users
        dispatch(addToCart({ productId, variantId: variantId || null, unitPrice: activePrice }))
        triggerCartPopup(product)

        if (isAuthenticated) {
            enqueueCartSync(dispatch, async () => {
                const res = await graphqlRequest(ADD_TO_CART_MUTATION, {
                    input: {
                        productId: String(productId),
                        ...(variantId ? { variantId } : {}),
                        quantity: 1,
                    },
                })
                return res?.addToCart
            })
        }
    }

    const [realRatings, setRealRatings] = useState({ total: 0, averageRating: 0 })
    const [liveStock, setLiveStock] = useState(() => (
        getCachedStock(productId, selectedVariant?.id) || getCachedStock(productId, null) || null
    ))
    const [stockLoading, setStockLoading] = useState(false)

    // Fetch product ratings once per productId (matches ProductDescription query so apiClient deduplicates)
    useEffect(() => {
        if (!productId) return
        let cancelled = false

        graphqlRequest(GET_PRODUCT_RATINGS_QUERY, { productId: String(productId), limit: 50, offset: 0 })
            .then(data => {
                if (!cancelled && data?.productRatings) {
                    setRealRatings({
                        total: data.productRatings.total || 0,
                        averageRating: data.productRatings.averageRating || 0,
                    })
                }
            })
            .catch(() => {})

        return () => { cancelled = true }
    }, [productId])

    useEffect(() => {
        if (!productId) return
        let cancelled = false

        const variantId = selectedVariant?.id ? String(selectedVariant.id) : undefined
        const cachedStock = getCachedStock(productId, variantId || null)
        setLiveStock(cachedStock || null)

        // Query authoritative real-time stock (variant-aware public stock query for guests & customers)
        if (!cachedStock) setStockLoading(true)
        const stockVars = variantId
            ? { productId: String(productId), variantId }
            : { productId: String(productId) }

        ;(async () => {
            try {
                const stockRes = await graphqlRequest(GET_STOCK_QUERY, stockVars).catch(() => null)
                const st = stockRes?.stock
                if (st && typeof st.availableQuantity === 'number') {
                    setCachedStock(productId, variantId || null, st)
                    if (!cancelled) setLiveStock(st)
                }
            } finally {
                if (!cancelled) setStockLoading(false)
            }
        })()

        return () => { cancelled = true }
    }, [productId, selectedVariant?.id])

    // Determine stock availability
    const availableStock = liveStock?.availableQuantity ?? selectedVariant?.availableQuantity ?? selectedVariant?.stock ?? product?.availableQuantity ?? product?.stock ?? null
    const lowStockThreshold = typeof liveStock?.lowStockThreshold === 'number' ? liveStock.lowStockThreshold : (typeof selectedVariant?.lowStockThreshold === 'number' ? selectedVariant.lowStockThreshold : 5)
    const statusUpper = String(product?.status || '').toUpperCase()
    const isOutOfStock = statusUpper === 'OUT_OF_STOCK' ||
        product?.inStock === false ||
        (liveStock !== null ? liveStock.availableQuantity <= 0 : (availableStock !== null && availableStock <= 0))
    const isLowStock = (availableStock !== null && availableStock > 0 && (availableStock < 10 || availableStock <= lowStockThreshold)) ||
        (!isOutOfStock && String(product?.status || '').toUpperCase() === 'LOW_STOCK')

    // Pincode lookup state for delivery estimation
    const [pincodeInput, setPincodeInput] = useState('')
    const [checkingPincode, setCheckingPincode] = useState(false)
    const [pincodeLocation, setPincodeLocation] = useState(null)
    const [pincodeError, setPincodeError] = useState(null)
    const [showExchangeModal, setShowExchangeModal] = useState(false)
    const [lockedQuote, setLockedQuote] = useState(null)
    const [showReportModal, setShowReportModal] = useState(false)
    const [buyingNow, setBuyingNow] = useState(false)
    const [addedCelebrate, setAddedCelebrate] = useState(false)
    const [imgDragOffset, setImgDragOffset] = useState(0)
    const [imgDragging, setImgDragging] = useState(false)
    const [lightboxOpen, setLightboxOpen] = useState(false)
    const [zoomLevel, setZoomLevel] = useState(1)
    const [pan, setPan] = useState({ x: 0, y: 0 })
    const panDragRef = useRef({ active: false, startX: 0, startY: 0, baseX: 0, baseY: 0, moved: false })
    const imgDragRef = useRef({ active: false, startX: 0, startTime: 0, moved: false })
    const { pulsing: cartPulsing, trigger: triggerCartPulse } = usePulseConfirm()

    const handleCheckPincode = async (e) => {
        e?.preventDefault()
        const cleanPin = pincodeInput.trim()
        if (!cleanPin || cleanPin.length < 5) {
            setPincodeError('Please enter a valid 6-digit postal PIN code')
            return
        }

        setCheckingPincode(true)
        setPincodeError(null)
        try {
            const data = await graphqlRequest(GET_LOCATION_BY_PINCODE_QUERY, {
                pincode: cleanPin,
                country: 'IN'
            })

            if (data?.locationByPincode) {
                setPincodeLocation(data.locationByPincode)
            } else {
                setPincodeError('Pincode not found or delivery unavailable')
            }
        } catch (err) {
            setPincodeError(err.message || 'Delivery check unavailable for this PIN')
        } finally {
            setCheckingPincode(false)
        }
    }

    const averageRating = realRatings.total > 0
        ? realRatings.averageRating
        : (Array.isArray(product?.rating) && product.rating.length > 0
            ? (product.rating.reduce((acc, item) => acc + (item.rating || 0), 0) / product.rating.length)
            : 0)

    const reviewCount = realRatings.total > 0
        ? realRatings.total
        : (Array.isArray(product?.rating) && product.rating.length > 0 ? product.rating.length : 0)

    const activePrice = (selectedVariant?.price && Number(selectedVariant.price) > 0)
        ? Number(selectedVariant.price)
        : (Number(product.price) || 0)
    const activeMrp = Math.max(
        Number(selectedVariant?.mrp) || 0,
        Number(product.mrp) || 0,
        activePrice
    )
    const discount = activeMrp > activePrice ? Math.round(((activeMrp - activePrice) / activeMrp) * 100) : 0
    const activeImageIndex = Math.max(0, images.indexOf(mainImage))

    useEffect(() => {
        if (!lightboxOpen) {
            setZoomLevel(1)
            setPan({ x: 0, y: 0 })
            return
        }
        const onKey = (e) => {
            if (e.key === 'Escape') setLightboxOpen(false)
            else if (e.key === '+' || e.key === '=') setZoomLevel((z) => Math.min(3, Number((z + 0.5).toFixed(1))))
            else if (e.key === '-') setZoomLevel((z) => {
                const next = Math.max(1, Number((z - 0.5).toFixed(1)))
                if (next === 1) setPan({ x: 0, y: 0 })
                return next
            })
            else if (e.key === '0') { setZoomLevel(1); setPan({ x: 0, y: 0 }) }
            else if (e.key === 'ArrowRight' && images.length > 1) {
                const nextIdx = (activeImageIndex + 1) % images.length
                setMainImage(images[nextIdx])
                setMainLoaded(false)
                setZoomLevel(1); setPan({ x: 0, y: 0 })
            } else if (e.key === 'ArrowLeft' && images.length > 1) {
                const prevIdx = (activeImageIndex - 1 + images.length) % images.length
                setMainImage(images[prevIdx])
                setMainLoaded(false)
                setZoomLevel(1); setPan({ x: 0, y: 0 })
            }
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
    }, [lightboxOpen, activeImageIndex, images])

    const selectedVariantId = selectedVariant?.id ? String(selectedVariant.id) : null
    const matchedCartItem = Array.isArray(cartItemList)
        ? cartItemList.find((it) => String(it.productId) === String(productId) && (it.variantId ? String(it.variantId) : null) === selectedVariantId)
        : null
    const isCurrentInCart = matchedCartItem
        ? (Number(matchedCartItem.quantity) || 0) > 0
        : (Number(cart[productId]) || 0) > 0

    const handleBuyNow = () => {
        if (isOutOfStock) return
        const variantId = selectedVariantId || undefined
        if (!isCurrentInCart) {
            dispatch(addToCart({ productId, variantId: variantId || null, unitPrice: activePrice }))
            if (isAuthenticated) {
                enqueueCartSync(dispatch, async () => {
                    const res = await graphqlRequest(ADD_TO_CART_MUTATION, {
                        input: {
                            productId: String(productId),
                            ...(variantId ? { variantId } : {}),
                            quantity: 1,
                        },
                    })
                    return res?.addToCart
                })
            }
        }
        router.push('/cart')
    }

    const isCheckingStock = stockLoading && liveStock === null && statusUpper !== 'OUT_OF_STOCK' && product?.inStock !== false
    if (isCheckingStock) {
        return (
            <Loading
                variant="product"
                title="Checking Product Availability"
                subtitle="Verifying live merchant stock, variants & pricing..."
            />
        )
    }

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
            {/* Gallery Images */}
            <div className="lg:col-span-6 lg:sticky lg:top-24 flex max-sm:flex-col-reverse gap-3.5">
                {images.length > 1 && (
                    <div className="flex sm:flex-col gap-2.5 max-h-[500px] overflow-y-auto no-scrollbar py-0.5 shrink-0">
                        {images.map((image, index) => (
                            <button
                                key={index}
                                type="button"
                                onClick={() => {
                                    if (mainImage !== image) {
                                        setMainImage(image)
                                        setMainLoaded(false)
                                    }
                                }}
                                className={`bg-[#F7F5F0] dark:bg-[#EAE5DC] flex items-center justify-center size-18 sm:size-20 rounded-2xl group cursor-pointer border-2 p-2 transition-all duration-200 overflow-hidden shrink-0 ${
                                    mainImage === image
                                        ? 'border-[#9A7D52] dark:border-[#B49A70] ring-2 ring-[#B49A70]/25 shadow-sm'
                                        : 'border-[#E4DFD6] dark:border-[#393630] hover:border-[#9A7D52] dark:hover:border-[#B49A70]'
                                }`}
                            >
                                <Image
                                    src={image}
                                    className="group-hover:scale-105 transition-transform duration-200 object-contain max-h-14 w-auto mix-blend-multiply"
                                    alt={`${product.name || 'Product'} view ${index + 1}`}
                                    width={64}
                                    height={64}
                                    unoptimized
                                />
                            </button>
                        ))}
                    </div>
                )}

                <div
                    onPointerDown={(e) => {
                        if (e.button !== undefined && e.button !== 0) return
                        if (e.target.closest('button')) return
                        imgDragRef.current = { active: true, startX: e.clientX, startTime: performance.now(), moved: false }
                        if (images.length > 1) {
                            setImgDragging(true)
                            setImgDragOffset(0)
                        }
                    }}
                    onPointerMove={(e) => {
                        if (!imgDragRef.current.active) return
                        const dx = e.clientX - imgDragRef.current.startX
                        if (Math.abs(dx) > 6) imgDragRef.current.moved = true
                        if (images.length > 1) {
                            setImgDragOffset(Math.max(-160, Math.min(160, dx)))
                        }
                    }}
                    onPointerUp={() => {
                        if (!imgDragRef.current.active) return
                        const wasMoved = imgDragRef.current.moved
                        if (images.length > 1 && wasMoved) {
                            const elapsed = Math.max(1, performance.now() - imgDragRef.current.startTime)
                            const threshold = Math.abs(imgDragOffset) / elapsed > 0.35 ? 24 : 50
                            if (imgDragOffset < -threshold) {
                                const nextIdx = (activeImageIndex + 1) % images.length
                                setMainImage(images[nextIdx])
                                setMainLoaded(false)
                            } else if (imgDragOffset > threshold) {
                                const prevIdx = (activeImageIndex - 1 + images.length) % images.length
                                setMainImage(images[prevIdx])
                                setMainLoaded(false)
                            }
                        } else if (!wasMoved) {
                            setLightboxOpen(true)
                        }
                        imgDragRef.current.active = false
                        setImgDragging(false)
                        setImgDragOffset(0)
                    }}
                    onPointerLeave={() => {
                        if (imgDragRef.current.active) {
                            imgDragRef.current.active = false
                            setImgDragging(false)
                            setImgDragOffset(0)
                        }
                    }}
                    className={`group/img relative flex-1 flex justify-center items-center w-full aspect-square max-h-[500px] bg-[#F7F5F0] dark:bg-[#EAE5DC] rounded-3xl p-6 sm:p-10 border border-[#E4DFD6] dark:border-[#393630] shadow-[inset_0_0_40px_rgba(28,27,25,0.05)] overflow-hidden select-none cursor-zoom-in ${
                        images.length > 1 ? 'active:cursor-grabbing' : ''
                    }`}
                    title="Click to zoom image"
                >
                    <span className="absolute top-4 right-4 z-20 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-white/90 dark:bg-[#22211F]/90 text-[#1C1B19] dark:text-[#F0EEE9] border border-[#E4DFD6] dark:border-[#393630] shadow-2xs opacity-80 group-hover/img:opacity-100 transition pointer-events-none">
                        <ZoomIn size={12} className="text-[#9A7D52] dark:text-[#B49A70]" />
                        <span className="hidden sm:inline">Click to zoom</span>
                    </span>
                    {/* Ambient studio backdrop */}
                    <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(255,255,255,0.65)_0%,rgba(224,218,206,0.45)_100%)] pointer-events-none" />

                    {discount > 0 && (
                        <span className="absolute top-4 left-4 z-20 inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-rose-600 text-white shadow-sm">
                            -{discount}% OFF
                        </span>
                    )}

                    {images.length > 1 && (
                        <div className="absolute bottom-4 right-4 z-20 flex items-center gap-1.5">
                            <button
                                type="button"
                                aria-label="Previous image"
                                onClick={() => {
                                    const prevIdx = (activeImageIndex - 1 + images.length) % images.length
                                    setMainImage(images[prevIdx])
                                    setMainLoaded(false)
                                }}
                                className="size-8 rounded-full bg-white/90 dark:bg-[#22211F]/90 hover:bg-white dark:hover:bg-[#2C2A26] text-[#1C1B19] dark:text-[#F0EEE9] border border-[#E4DFD6] dark:border-[#393630] shadow-xs flex items-center justify-center motion-press cursor-pointer"
                            >
                                <ChevronLeft size={15} />
                            </button>
                            <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-white/90 dark:bg-[#22211F]/90 text-[#1C1B19] dark:text-[#F0EEE9] border border-[#E4DFD6] dark:border-[#393630] shadow-2xs">
                                {activeImageIndex + 1} / {images.length}
                            </span>
                            <button
                                type="button"
                                aria-label="Next image"
                                onClick={() => {
                                    const nextIdx = (activeImageIndex + 1) % images.length
                                    setMainImage(images[nextIdx])
                                    setMainLoaded(false)
                                }}
                                className="size-8 rounded-full bg-white/90 dark:bg-[#22211F]/90 hover:bg-white dark:hover:bg-[#2C2A26] text-[#1C1B19] dark:text-[#F0EEE9] border border-[#E4DFD6] dark:border-[#393630] shadow-xs flex items-center justify-center motion-press cursor-pointer"
                            >
                                <ChevronRight size={15} />
                            </button>
                        </div>
                    )}

                    {/* Background shimmer shown while main image loads */}
                    {!mainLoaded && (
                        <div className="absolute inset-0 rounded-3xl overflow-hidden pointer-events-none z-0">
                            <div className="w-full h-full bg-slate-100/90 relative overflow-hidden">
                                <div className="absolute inset-0 -translate-x-full animate-[shimmer_1.4s_infinite] bg-gradient-to-r from-transparent via-white/80 to-transparent" />
                            </div>
                        </div>
                    )}
                    <Image
                        key={typeof mainImage === 'string' ? mainImage : 'main-img'}
                        src={mainImage || assets.product_img1}
                        alt={product.name || "Product"}
                        width={440}
                        height={440}
                        unoptimized
                        priority
                        draggable={false}
                        onLoad={() => setMainLoaded(true)}
                        onError={() => setMainLoaded(true)}
                        style={{
                            transform: imgDragOffset ? `translate3d(${imgDragOffset * 0.45}px, 0, 0)` : undefined,
                            transition: imgDragging ? 'none' : 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
                        }}
                        className="relative z-10 object-contain max-h-[340px] sm:max-h-[410px] w-auto mix-blend-multiply drop-shadow-xl hover:scale-105 transition-transform duration-300 ease-out"
                    />
                </div>
            </div>

            {/* Info and Actions */}
            <div className="lg:col-span-6 space-y-5">
                {/* Category & Stock Status Row */}
                <div className="flex flex-wrap items-center gap-2">
                    {product.category && (
                        <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200/80">
                            {product.category}
                        </span>
                    )}
                    {stockLoading && liveStock === null && statusUpper !== 'OUT_OF_STOCK' && product?.inStock !== false ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-500 border border-slate-200 animate-pulse">
                            <Loader2 size={12} className="animate-spin text-slate-400" />
                            Checking availability...
                        </span>
                    ) : isOutOfStock ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-800 border border-rose-200">
                            <span className="size-1.5 rounded-full bg-rose-600" />
                            Out of Stock
                        </span>
                    ) : isLowStock ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-200">
                            <span className="size-1.5 rounded-full bg-amber-600 animate-pulse" />
                            {availableStock !== null && availableStock > 0
                                ? `Only ${availableStock} left — order soon`
                                : 'Low Stock — order soon'}
                        </span>
                    ) : availableStock !== null ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                            <span className="size-1.5 rounded-full bg-emerald-600" />
                            In Stock
                        </span>
                    ) : null}
                </div>

                {/* Title & Rating */}
                <div>
                    <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight leading-snug">
                        {product.name}
                    </h1>

                    {averageRating > 0 ? (
                        <div className='flex items-center mt-2.5 gap-2'>
                            <div className='flex items-center gap-0.5'>
                                {Array(5).fill('').map((_, index) => (
                                    <StarIcon
                                        key={index}
                                        size={14}
                                        className='text-transparent'
                                        fill={averageRating >= index + 1 ? "#059669" : "#D1D5DB"}
                                    />
                                ))}
                            </div>
                            <span className="text-xs font-bold text-slate-800">{averageRating.toFixed(1)}</span>
                            <span className="text-slate-300">•</span>
                            <p className="text-xs text-slate-500 font-medium">{reviewCount} {reviewCount === 1 ? 'Verified Review' : 'Verified Reviews'}</p>
                        </div>
                    ) : (
                        <div className='inline-flex items-center gap-1.5 mt-2.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200/80 text-emerald-800 text-xs font-semibold'>
                            <Sparkles size={13} className='text-emerald-600' />
                            <span>New Arrival • Be the first to review</span>
                        </div>
                    )}
                </div>

                {/* Pricing Card */}
                <div className="p-4 rounded-2xl bg-slate-50/90 border border-slate-200/80 space-y-1">
                    <div className="flex flex-wrap items-baseline gap-3">
                        <span className="text-3xl font-extrabold text-slate-900">{formatPrice(activePrice)}</span>
                        {activeMrp > activePrice && (
                            <span className="text-lg text-slate-400 line-through font-medium">{formatPrice(activeMrp)}</span>
                        )}
                        {discount > 0 && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200">
                                <TagIcon size={11} /> Save {discount}% ({formatPrice(activeMrp - activePrice)} off)
                            </span>
                        )}
                    </div>
                    <p className="text-[11px] text-slate-500">Inclusive of all taxes • Checkout protected by GoCart</p>
                </div>

                {/* Variants Selector */}
                {activeVariants.length > 0 && (
                    <div>
                        <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                            {activeVariants.length > 1 ? 'Select Option:' : 'Selected Option:'}{' '}
                            <span className="text-slate-800 normal-case">{selectedVariant?.name}</span>
                        </p>
                        <div className="flex flex-wrap gap-2">
                            {activeVariants.map((v) => {
                                const variantOut = v.stock !== undefined && v.stock !== null && Number(v.stock) <= 0
                                let attrsLabel = ''
                                if (v.attributesJson) {
                                    try {
                                        const parsed = typeof v.attributesJson === 'string' ? JSON.parse(v.attributesJson) : v.attributesJson
                                        if (parsed && typeof parsed === 'object') {
                                            attrsLabel = Object.values(parsed).filter(Boolean).join(' • ')
                                        }
                                    } catch {}
                                }
                                return (
                                    <button
                                        key={v.id}
                                        type="button"
                                        onClick={() => setSelectedVariant(v)}
                                        className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer flex items-center gap-1.5 ${
                                            selectedVariant?.id === v.id
                                                ? 'border-slate-900 bg-slate-900 text-white shadow-sm'
                                                : 'border-slate-200 bg-white text-slate-700 hover:border-slate-400'
                                        } ${variantOut ? 'opacity-60' : ''}`}
                                    >
                                        <span>{v.name}</span>
                                        {attrsLabel && attrsLabel.toLowerCase() !== String(v.name || '').toLowerCase() && (
                                            <span className="opacity-75 text-[11px]">({attrsLabel})</span>
                                        )}
                                        {v.price && Number(v.price) !== Number(product.price) && (
                                            <span className="opacity-75 text-[11px]">• {formatPrice(v.price)}</span>
                                        )}
                                    </button>
                                )
                            })}
                        </div>
                    </div>
                )}

                {/* Add to Cart & Buy Now Actions */}
                <div className="flex flex-wrap items-center gap-3 pt-1">
                    {isCurrentInCart && (
                        <div className="flex items-center gap-2.5 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5">
                            <span className="text-xs text-slate-500 font-semibold">Qty</span>
                            <Counter productId={productId} variantId={selectedVariantId} />
                        </div>
                    )}
                    {stockLoading && liveStock === null && statusUpper !== 'OUT_OF_STOCK' && product?.inStock !== false ? (
                        <button
                            type="button"
                            disabled
                            className="flex-1 min-w-[200px] inline-flex items-center justify-center gap-2 px-6 py-3.5 text-sm font-semibold rounded-xl bg-slate-100 text-slate-500 border border-slate-200 cursor-wait animate-pulse"
                        >
                            <Loader2 size={16} className="animate-spin text-slate-400" />
                            <span>Checking availability...</span>
                        </button>
                    ) : (
                        <>
                            <PulseConfirm active={cartPulsing} className="relative flex-1 min-w-[160px]">
                                <ConfettiBurst active={addedCelebrate} />
                                <MagneticButton
                                    type="button"
                                    disabled={isOutOfStock}
                                    onClick={() => {
                                        if (isOutOfStock) return
                                        if (!isCurrentInCart) {
                                            triggerCartPulse()
                                            setAddedCelebrate(true)
                                            setTimeout(() => setAddedCelebrate(false), 750)
                                            addToCartHandler()
                                        } else {
                                            router.push('/cart')
                                        }
                                    }}
                                    className={`w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 text-sm font-bold rounded-xl shadow-sm ${
                                        isOutOfStock
                                            ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                                            : 'bg-slate-900 text-white hover:bg-slate-800 cursor-pointer'
                                    }`}
                                >
                                    <CrossfadeIcon iconKey={isCurrentInCart ? 'in-cart' : 'add'}>
                                        <ShoppingBag size={16} />
                                    </CrossfadeIcon>
                                    <span>{isOutOfStock ? 'Out of Stock' : !isCurrentInCart ? 'Add to Cart' : 'View in Cart'}</span>
                                </MagneticButton>
                            </PulseConfirm>

                            {!isOutOfStock && (
                                <ButtonToProgress
                                    type="button"
                                    loading={buyingNow}
                                    loadingLabel="Heading to Checkout..."
                                    onClick={() => {
                                        if (buyingNow) return
                                        setBuyingNow(true)
                                        setTimeout(() => handleBuyNow(), 180)
                                    }}
                                    className="flex-1 min-w-[160px] inline-flex items-center justify-center gap-2 px-6 py-3.5 text-sm font-bold rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white shadow-md shadow-emerald-600/25 cursor-pointer"
                                >
                                    <Zap size={16} className="fill-current" />
                                    <span>Buy Now</span>
                                </ButtonToProgress>
                            )}
                        </>
                    )}
                </div>

                {/* Exchange Eligibility Banner */}
                {(product.isExchangeEligible || product.maxExchangeDiscount > 0) && (
                    <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 flex items-center justify-between gap-3">
                        <div className="text-xs">
                            <p className="font-bold text-emerald-900">
                                Trade-In &amp; Exchange Available
                                {product.maxExchangeDiscount > 0 && ` (Up to ${formatPrice(product.maxExchangeDiscount)} off)`}
                            </p>
                            <p className="text-emerald-700 mt-0.5">
                                {lockedQuote
                                    ? `Locked Quote #${lockedQuote.id.slice(0, 8)} — ${formatPrice(lockedQuote.finalDiscount)} discount`
                                    : 'Get instant valuation for your old device'}
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => setShowExchangeModal(true)}
                            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shrink-0 cursor-pointer transition"
                        >
                            {lockedQuote ? 'View Quote' : 'Check Exchange'}
                        </button>
                    </div>
                )}

                {/* Delivery & Pincode Serviceability Check */}
                <div className="p-4 rounded-2xl bg-white border border-slate-200/90 space-y-3 shadow-2xs">
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
                        <Truck size={15} className="text-emerald-600" />
                        <span>Delivery Availability &amp; Pincode Check</span>
                    </div>

                    <form onSubmit={handleCheckPincode} className="flex gap-2">
                        <div className="relative flex-1">
                            <MapPin size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input
                                type="text"
                                maxLength={6}
                                value={pincodeInput}
                                onChange={(e) => {
                                    setPincodeInput(e.target.value)
                                    if (pincodeError) setPincodeError(null)
                                }}
                                placeholder="Enter 6-digit PIN code (e.g. 400001)"
                                className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-none transition"
                            />
                        </div>
                        <button
                            type="submit"
                            disabled={checkingPincode || !pincodeInput.trim()}
                            className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl transition active:scale-98 disabled:opacity-50 cursor-pointer shadow-2xs"
                        >
                            {checkingPincode ? <Loader2 size={13} className="animate-spin" /> : 'Check'}
                        </button>
                    </form>

                    {pincodeLocation && (
                        <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 space-y-1 animate-in fade-in">
                            <p className="font-semibold flex items-center gap-1.5">
                                <CheckCircle2 size={14} className="text-emerald-600" />
                                Available for Express Delivery to {pincodeLocation.district}, {pincodeLocation.state}
                            </p>
                            <p className="text-[11px] text-emerald-700">
                                Estimated delivery within 2 - 3 business days • Free Shipping on orders over {formatPrice(500)}
                            </p>
                        </div>
                    )}

                    {pincodeError && (
                        <p className="text-xs text-rose-600 flex items-center gap-1 font-medium animate-in fade-in">
                            <AlertCircle size={13} /> {pincodeError}
                        </p>
                    )}
                </div>

                {/* Trust Highlights Grid */}
                <div className="grid grid-cols-3 gap-2.5 pt-1">
                    <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/70 text-center space-y-1">
                        <EarthIcon size={17} className="text-emerald-600 mx-auto" />
                        <p className="text-[11px] font-semibold text-slate-700 leading-tight">Fast Shipping</p>
                    </div>
                    <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/70 text-center space-y-1">
                        <CreditCardIcon size={17} className="text-emerald-600 mx-auto" />
                        <p className="text-[11px] font-semibold text-slate-700 leading-tight">Secured Payment</p>
                    </div>
                    <div className="p-3 rounded-2xl bg-emerald-50/80 dark:bg-emerald-500/15 border border-emerald-300/80 dark:border-emerald-500/40 shadow-[0_0_16px_rgba(16,185,129,0.16)] text-center space-y-1">
                        <ShieldCheck size={18} className="text-emerald-600 dark:text-emerald-400 mx-auto drop-shadow-[0_0_6px_rgba(16,185,129,0.5)]" />
                        <p className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300 leading-tight">Verified Seller</p>
                    </div>
                </div>

            </div>

            {showExchangeModal && (
                <ExchangeModal
                    product={product}
                    onClose={() => setShowExchangeModal(false)}
                    onQuoteLocked={(q) => setLockedQuote(q)}
                />
            )}

            {/* Full-Screen Product Image Lightbox with Zoom & Pan */}
            {lightboxOpen && (
                <div
                    onClick={() => setLightboxOpen(false)}
                    className="fixed inset-0 z-[9999] bg-slate-950/90 backdrop-blur-md flex flex-col items-center justify-center p-4 sm:p-8 motion-origin-menu origin-center"
                    role="dialog"
                    aria-modal="true"
                    aria-label="Product image zoom viewer"
                >
                    {/* Top Zoom Controls Bar */}
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="absolute top-4 inset-x-4 sm:top-6 sm:inset-x-8 flex items-center justify-between pointer-events-none z-30"
                    >
                        <div className="pointer-events-auto inline-flex items-center gap-1.5 bg-white/15 backdrop-blur-md border border-white/20 rounded-full px-2.5 py-1.5 text-white text-xs font-semibold">
                            <button
                                type="button"
                                onClick={() => setZoomLevel((z) => {
                                    const next = Math.max(1, Number((z - 0.5).toFixed(1)))
                                    if (next === 1) setPan({ x: 0, y: 0 })
                                    return next
                                })}
                                disabled={zoomLevel <= 1}
                                aria-label="Zoom out"
                                className="p-1.5 rounded-full hover:bg-white/20 disabled:opacity-40 cursor-pointer transition"
                            >
                                <ZoomOut size={15} />
                            </button>
                            <span className="min-w-[42px] text-center font-mono font-bold tabular-nums">
                                {Math.round(zoomLevel * 100)}%
                            </span>
                            <button
                                type="button"
                                onClick={() => setZoomLevel((z) => Math.min(3, Number((z + 0.5).toFixed(1))))}
                                disabled={zoomLevel >= 3}
                                aria-label="Zoom in"
                                className="p-1.5 rounded-full hover:bg-white/20 disabled:opacity-40 cursor-pointer transition"
                            >
                                <ZoomIn size={15} />
                            </button>
                            {zoomLevel > 1 && (
                                <button
                                    type="button"
                                    onClick={() => { setZoomLevel(1); setPan({ x: 0, y: 0 }) }}
                                    aria-label="Reset zoom"
                                    className="p-1.5 rounded-full hover:bg-white/20 cursor-pointer transition ml-0.5"
                                    title="Reset zoom"
                                >
                                    <RotateCcw size={14} />
                                </button>
                            )}
                        </div>

                        <button
                            type="button"
                            onClick={() => setLightboxOpen(false)}
                            aria-label="Close image viewer"
                            className="pointer-events-auto size-10 rounded-full bg-white/15 hover:bg-white/25 text-white border border-white/20 flex items-center justify-center motion-press cursor-pointer"
                        >
                            <X size={20} />
                        </button>
                    </div>

                    <div
                        onClick={(e) => e.stopPropagation()}
                        onWheel={(e) => {
                            e.preventDefault()
                            const delta = e.deltaY < 0 ? 0.25 : -0.25
                            setZoomLevel((z) => {
                                const next = Math.max(1, Math.min(3, Number((z + delta).toFixed(2))))
                                if (next === 1) setPan({ x: 0, y: 0 })
                                return next
                            })
                        }}
                        onPointerDown={(e) => {
                            if (e.button !== 0 || e.target.closest('button')) return
                            panDragRef.current = { active: true, startX: e.clientX, startY: e.clientY, baseX: pan.x, baseY: pan.y, moved: false }
                        }}
                        onPointerMove={(e) => {
                            if (!panDragRef.current.active || zoomLevel <= 1) return
                            const dx = e.clientX - panDragRef.current.startX
                            const dy = e.clientY - panDragRef.current.startY
                            if (Math.abs(dx) > 4 || Math.abs(dy) > 4) panDragRef.current.moved = true
                            const limit = (zoomLevel - 1) * 180
                            setPan({
                                x: Math.max(-limit, Math.min(limit, panDragRef.current.baseX + dx)),
                                y: Math.max(-limit, Math.min(limit, panDragRef.current.baseY + dy)),
                            })
                        }}
                        onPointerUp={() => {
                            if (!panDragRef.current.active) return
                            const wasMoved = panDragRef.current.moved
                            panDragRef.current.active = false
                            if (!wasMoved) {
                                setZoomLevel((z) => {
                                    if (z > 1) {
                                        setPan({ x: 0, y: 0 })
                                        return 1
                                    }
                                    return 2.2
                                })
                            }
                        }}
                        className={`relative max-w-4xl w-full h-[72vh] bg-white rounded-3xl p-6 sm:p-10 flex items-center justify-center shadow-2xl overflow-hidden select-none ${
                            zoomLevel > 1 ? 'cursor-grab active:cursor-grabbing' : 'cursor-zoom-in'
                        }`}
                    >
                        {images.length > 1 && (
                            <button
                                type="button"
                                aria-label="Previous image"
                                onClick={() => {
                                    const prevIdx = (activeImageIndex - 1 + images.length) % images.length
                                    setMainImage(images[prevIdx])
                                    setMainLoaded(false)
                                    setZoomLevel(1); setPan({ x: 0, y: 0 })
                                }}
                                className="absolute left-3 sm:left-5 z-20 size-10 rounded-full bg-slate-900/80 hover:bg-slate-900 text-white shadow-lg flex items-center justify-center motion-press cursor-pointer"
                            >
                                <ChevronLeft size={20} />
                            </button>
                        )}

                        <Image
                            src={mainImage || assets.product_img1}
                            alt={product.name || "Product"}
                            width={900}
                            height={900}
                            unoptimized
                            draggable={false}
                            style={{
                                transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoomLevel})`,
                                transition: panDragRef.current.active ? 'none' : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
                            }}
                            className="object-contain max-h-[64vh] w-auto pointer-events-none"
                        />

                        {images.length > 1 && (
                            <button
                                type="button"
                                aria-label="Next image"
                                onClick={() => {
                                    const nextIdx = (activeImageIndex + 1) % images.length
                                    setMainImage(images[nextIdx])
                                    setMainLoaded(false)
                                    setZoomLevel(1); setPan({ x: 0, y: 0 })
                                }}
                                className="absolute right-3 sm:right-5 z-20 size-10 rounded-full bg-slate-900/80 hover:bg-slate-900 text-white shadow-lg flex items-center justify-center motion-press cursor-pointer"
                            >
                                <ChevronRight size={20} />
                            </button>
                        )}

                        <span className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-slate-900/70 text-white text-[11px] font-medium">
                            {zoomLevel > 1 ? 'Drag to pan • Click or scroll to zoom' : 'Click or scroll to zoom in'}
                        </span>
                    </div>

                    {images.length > 1 && (
                        <div
                            onClick={(e) => e.stopPropagation()}
                            className="mt-4 flex items-center gap-2 overflow-x-auto max-w-full px-2 py-1"
                        >
                            {images.map((img, idx) => (
                                <button
                                    key={idx}
                                    type="button"
                                    onClick={() => {
                                        setMainImage(img)
                                        setMainLoaded(false)
                                        setZoomLevel(1); setPan({ x: 0, y: 0 })
                                    }}
                                    className={`size-14 rounded-xl bg-white p-1.5 border-2 transition cursor-pointer shrink-0 ${
                                        mainImage === img ? 'border-emerald-400 scale-105 shadow-md' : 'border-transparent opacity-65 hover:opacity-100'
                                    }`}
                                >
                                    <Image
                                        src={img}
                                        alt={`Thumbnail ${idx + 1}`}
                                        width={56}
                                        height={56}
                                        unoptimized
                                        className="w-full h-full object-contain"
                                    />
                                </button>
                            ))}
                        </div>
                    )}
                </div>
            )}
        </div>
    )
}

export default ProductDetails
