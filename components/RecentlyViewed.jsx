'use client'

import React, { useEffect, useState } from 'react'
import { useSelector } from 'react-redux'
import Title from './Title'
import ProductCard from './ProductCard'
import { graphqlRequest } from '@/lib/apiClient'
import { GET_RECENTLY_VIEWED_PRODUCTS_QUERY } from '@/lib/graphql/personalization'

export default function RecentlyViewed() {
    const products = useSelector((state) => state.product.list || [])
    const { isAuthenticated } = useSelector((state) => state.auth)
    const [recentProducts, setRecentProducts] = useState([])

    useEffect(() => {
        if (!products || products.length === 0) return

        const sessionId =
            typeof window !== 'undefined'
                ? localStorage.getItem('gocart_session_id') || 'guest-session'
                : undefined

        graphqlRequest(GET_RECENTLY_VIEWED_PRODUCTS_QUERY, {
            sessionId: isAuthenticated ? undefined : sessionId,
            limit: 8,
            offset: 0,
        })
            .then((res) => {
                const list = res?.recentlyViewedProducts?.products || []
                if (list.length > 0) {
                    const matched = list
                        .map((item) => products.find((p) => String(p.id) === String(item.productId)))
                        .filter(Boolean)
                    setRecentProducts(matched)
                }
            })
            .catch(() => {
                // ignore silently if personalization service is unavailable
            })
    }, [products, isAuthenticated])

    if (recentProducts.length === 0) return null

    return (
        <div className="max-w-[1600px] mx-auto px-4 sm:px-8 lg:px-10 my-10 sm:my-14 select-none">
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
    )
}
