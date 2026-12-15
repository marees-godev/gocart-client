'use client'

import React, { useEffect, useState } from 'react'
import { useSelector } from 'react-redux'
import Title from './Title'
import ProductCard from './ProductCard'
import { SectionLoader } from './DynamicLoader'
import { graphqlRequest } from '@/lib/apiClient'
import { GET_RECENTLY_VIEWED_PRODUCTS_QUERY } from '@/lib/graphql/personalization'

export default function RecentlyViewed() {
    const products = useSelector((state) => state.product.list || [])
    const { isAuthenticated } = useSelector((state) => state.auth)
    const [recentProducts, setRecentProducts] = useState([])
    const [purchasedProducts] = useState([])
    const [loadingRecent, setLoadingRecent] = useState(false)

    const hasProducts = products.length > 0

    useEffect(() => {
        if (!hasProducts) return

        const existingSessionId =
            typeof window !== 'undefined'
                ? sessionStorage.getItem('gocart_session_id')
                : null

        // Skip backend query for unauthenticated guests with no viewing session yet
        if (!isAuthenticated && !existingSessionId) {
            setRecentProducts([])
            setLoadingRecent(false)
            return
        }

        let cancelled = false
        setLoadingRecent(true)
        graphqlRequest(GET_RECENTLY_VIEWED_PRODUCTS_QUERY, {
            sessionId: isAuthenticated ? undefined : existingSessionId,
            limit: 8,
            offset: 0,
        })
            .then((recentRes) => {
                if (cancelled) return
                const list = recentRes?.recentlyViewedProducts?.products || []
                if (list.length > 0) {
                    setRecentProducts(
                        list.map((item) => products.find((p) => String(p.id) === String(item.productId))).filter(Boolean)
                    )
                }
            })
            .catch(() => {})
            .finally(() => {
                if (!cancelled) setLoadingRecent(false)
            })
        return () => { cancelled = true }
    }, [hasProducts, isAuthenticated])

    if (loadingRecent && recentProducts.length === 0) {
        return (
            <div className="max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8 py-4">
                <SectionLoader label="Loading your recently viewed items..." variant="cards" rows={5} />
            </div>
        )
    }

    if (recentProducts.length === 0 && purchasedProducts.length === 0) return null

    return (
        <>
            {purchasedProducts.length > 0 && (
                <div className="max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8 select-none">
                    <Title
                        title="Buy Again"
                        description="Products you have previously ordered"
                        href="/orders"
                    />
                    <div className="mt-8 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 sm:gap-5">
                        {purchasedProducts.slice(0, 5).map((product) => (
                            <ProductCard key={`purchased-${product.id}`} product={product} />
                        ))}
                    </div>
                </div>
            )}

            {recentProducts.length > 0 && (
                <div className="max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8 select-none">
                    <Title
                        title="Recently Viewed"
                        description="Pick up right where you left off"
                        href="/shop"
                    />
                    <div className="mt-8 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 sm:gap-5">
                        {recentProducts.slice(0, 5).map((product) => (
                            <ProductCard key={product.id} product={product} />
                        ))}
                    </div>
                </div>
            )}
        </>
    )
}
