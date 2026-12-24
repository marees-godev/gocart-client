'use client'

import React, { useEffect, useState, useCallback } from "react"
import { useParams } from "next/navigation"
import { useSelector } from "react-redux"
import Link from "next/link"
import { Loader2, ArrowLeft, AlertCircle } from "lucide-react"
import DynamicLoader from "@/components/DynamicLoader"
import ProductDescription from "@/components/ProductDescription"
import ProductDetails from "@/components/ProductDetails"
import ProductCard from "@/components/ProductCard"
import { graphqlRequest } from "@/lib/apiClient"
import { GET_PRODUCT_QUERY } from "@/lib/graphql/product"
import { GET_SIMILAR_PRODUCTS_QUERY, GET_FREQUENTLY_BOUGHT_TOGETHER_QUERY } from "@/lib/graphql/personalization"
import { GET_ALL_STORES_QUERY } from "@/lib/graphql/store"
import { normalizeProduct } from "@/lib/features/product/productSlice"

export default function Product() {
    const { productId } = useParams()
    const [product, setProduct] = useState(null)
    const [selectedVariant, setSelectedVariant] = useState(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState(null)
    const [similarProducts, setSimilarProducts] = useState([])
    const [frequentlyBoughtTogether, setFrequentlyBoughtTogether] = useState([])
    const [loadingRecs, setLoadingRecs] = useState(false)

    const reduxProducts = useSelector((state) => state.product?.list || [])
    const reduxStores = useSelector((state) => state.product?.stores || [])
    const reduxCategories = useSelector((state) => state.product?.categories || [])

    const fetchProductFromBackend = useCallback(async () => {
        if (!productId) return

        // 1. Check if product already exists in Redux cache to show immediately
        const cached = reduxProducts.find((p) => String(p.id) === String(productId))
        if (cached) {
            setProduct(cached)
            setLoading(false)
        } else {
            setLoading(true)
        }

        setError(null)

        // 2. Query backend for the single product by ID
        try {
            const data = await graphqlRequest(GET_PRODUCT_QUERY, { id: productId })
            if (data?.product) {
                let rawProduct = data.product
                if (!rawProduct.store && rawProduct.storeId) {
                    const storeFromRedux = reduxStores.find(s => String(s.id) === String(rawProduct.storeId))
                    if (cached?.store?.name) {
                        rawProduct = { ...rawProduct, store: cached.store }
                    } else if (storeFromRedux) {
                        rawProduct = { ...rawProduct, store: storeFromRedux }
                    } else {
                        const storesRes = await graphqlRequest(GET_ALL_STORES_QUERY, { limit: 100 }).catch(() => null)
                        const matchedStore = storesRes?.stores?.stores?.find(s => String(s.id) === String(rawProduct.storeId))
                        if (matchedStore) {
                            rawProduct = { ...rawProduct, store: matchedStore }
                        }
                    }
                }
                const normalized = normalizeProduct(rawProduct)
                setProduct(normalized)
            } else if (!cached) {
                setError("Product not found")
            }
        } catch (err) {
            console.error("Failed to fetch product from backend:", err)
            if (!cached) {
                setError(err.message || "Failed to load product details from server")
            }
        } finally {
            setLoading(false)
        }
    }, [productId, reduxProducts])

    useEffect(() => {
        fetchProductFromBackend()
        if (typeof window !== "undefined") {
            window.scrollTo(0, 0)
        }
    }, [productId])

    useEffect(() => {
        if (!productId) return
        let cancelled = false
        setLoadingRecs(true)
        Promise.allSettled([
            graphqlRequest(GET_SIMILAR_PRODUCTS_QUERY, { productId, limit: 8 }),
            graphqlRequest(GET_FREQUENTLY_BOUGHT_TOGETHER_QUERY, { productId, limit: 8 }),
        ])
            .then(([simRes, fbtRes]) => {
                if (cancelled) return
                if (simRes.status === 'fulfilled' && Array.isArray(simRes.value?.similarProducts)) {
                    setSimilarProducts(
                        simRes.value.similarProducts
                            .filter((p) => p && !p.deletedAt && String(p.id) !== String(productId))
                            .map(normalizeProduct)
                    )
                } else {
                    setSimilarProducts([])
                }
                if (fbtRes.status === 'fulfilled' && Array.isArray(fbtRes.value?.frequentlyBoughtTogether)) {
                    setFrequentlyBoughtTogether(
                        fbtRes.value.frequentlyBoughtTogether
                            .filter((p) => p && !p.deletedAt && String(p.id) !== String(productId))
                            .map(normalizeProduct)
                    )
                } else {
                    setFrequentlyBoughtTogether([])
                }
            })
            .finally(() => {
                if (!cancelled) setLoadingRecs(false)
            })
        return () => {
            cancelled = true
        }
    }, [productId])

    const relatedProducts = React.useMemo(() => {
        if (!product || !Array.isArray(reduxProducts)) return []
        const sameCat = reduxProducts.filter(
            (p) => String(p.id) !== String(product.id) && p.category && p.category === product.category
        )
        const pool = sameCat.length >= 4
            ? sameCat
            : [
                ...sameCat,
                ...reduxProducts.filter(
                    (p) => String(p.id) !== String(product.id) && !sameCat.some((s) => String(s.id) === String(p.id))
                ),
            ]
        return pool.slice(0, 4)
    }, [product, reduxProducts])

    if (loading && !product) {
        return (
            <div className="gc-container py-8">
                <DynamicLoader preset="product" variant="product" />
            </div>
        )
    }

    if (error && !product) {
        return (
            <div className="min-h-[60vh] flex flex-col items-center justify-center text-center px-4">
                <div className="p-3 bg-[var(--gc-danger-wash)] text-[var(--gc-danger)] rounded-full mb-3">
                    <AlertCircle size={36} />
                </div>
                <h1 className="font-heading text-2xl font-bold text-[var(--gc-ink)] mb-2">Product Not Found</h1>
                <p className="text-[var(--gc-muted)] max-w-md mb-6 text-sm">
                    {error || "The product you requested could not be retrieved from the backend."}
                </p>
                <Link
                    href="/shop"
                    className="gc-btn-primary px-6 py-2.5 text-sm"
                >
                    <ArrowLeft size={16} /> Back to Shop
                </Link>
            </div>
        )
    }

    return (
        <div className="gc-container pb-20 sm:pb-6">
            <div className="w-full py-4 sm:py-6">
                {/* Breadcrumbs */}
                <nav className="text-[var(--gc-muted)] text-xs sm:text-sm mt-1 mb-6 flex items-center gap-2 flex-wrap">
                    <Link href="/" className="hover:text-[var(--gc-ink)] transition">Home</Link>
                    <span className="opacity-40">/</span>
                    <Link href="/shop" className="hover:text-[var(--gc-ink)] transition">Shop</Link>
                    {(() => {
                        const matchedCat = product?.categoryId
                            ? reduxCategories.find((c) => String(c.id) === String(product.categoryId))
                            : null
                        const catLabel = (product?.category && product.category !== 'General' ? product.category : null) || matchedCat?.name
                        if (!catLabel) return null
                        return (
                            <>
                                <span className="opacity-40">/</span>
                                <Link
                                    href={`/shop?category=${encodeURIComponent(catLabel)}`}
                                    className="hover:text-[var(--gc-ink)] transition truncate max-w-[180px]"
                                >
                                    {catLabel}
                                </Link>
                            </>
                        )
                    })()}
                    {product?.name && (
                        <>
                            <span className="opacity-40">/</span>
                            <span className="text-[var(--gc-ink)] font-medium truncate max-w-[220px] sm:max-w-sm">
                                {product.name}
                            </span>
                        </>
                    )}
                </nav>

                {/* Product Details Component */}
                {product && <ProductDetails product={product} onVariantChange={setSelectedVariant} />}

                {/* Description, Specs, Store & Reviews Component */}
                {product && <ProductDescription product={product} selectedVariant={selectedVariant} />}

                {/* Frequently Bought Together */}
                {frequentlyBoughtTogether.length > 0 && (
                    <section className="mt-10 pt-10 border-t border-[var(--gc-border)]">
                        <div className="flex items-center justify-between mb-6">
                            <div>
                                <div className="flex items-center gap-2">
                                    <span className="size-2 rounded-full bg-[#00A63E]" aria-hidden="true" />
                                    <h2 className="font-heading text-xl font-bold text-[var(--gc-ink)]">Frequently Bought Together</h2>
                                </div>
                                <p className="text-xs text-[var(--gc-muted)] mt-1">
                                    Often paired with this item
                                </p>
                            </div>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
                            {frequentlyBoughtTogether.slice(0, 4).map((item) => (
                                <ProductCard key={`fbt-${item.id}`} product={item} />
                            ))}
                        </div>
                    </section>
                )}

                {/* Similar / Related Products */}
                {(similarProducts.length > 0 || relatedProducts.length > 0) && (
                    <section className="mt-10 pt-10 border-t border-[var(--gc-border)] mb-8">
                        <div className="flex items-center justify-between mb-6">
                            <div>
                                <div className="flex items-center gap-2">
                                    <span className="size-2 rounded-full bg-[#00A63E]" aria-hidden="true" />
                                    <h2 className="font-heading text-xl font-bold text-[var(--gc-ink)]">
                                        {similarProducts.length > 0 ? 'Similar Products' : 'You Might Also Like'}
                                    </h2>
                                </div>
                                <p className="text-xs text-[var(--gc-muted)] mt-1">
                                    More from {product?.category || 'our catalog'}
                                </p>
                            </div>
                            <Link
                                href={product?.category ? `/shop?category=${encodeURIComponent(product.category)}` : '/shop'}
                                className="text-xs font-semibold text-[#008236] dark:text-[#22C55E] hover:underline transition"
                            >
                                View All →
                            </Link>
                        </div>
                        {loadingRecs && similarProducts.length === 0 && relatedProducts.length === 0 ? (
                            <DynamicLoader preset="cards" variant="cards" />
                        ) : (
                            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
                                {(similarProducts.length > 0 ? similarProducts : relatedProducts).slice(0, 4).map((item) => (
                                    <ProductCard key={`sim-${item.id}`} product={item} />
                                ))}
                            </div>
                        )}
                    </section>
                )}
            </div>
        </div>
    )
}
