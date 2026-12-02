'use client'

import React, { useEffect, useState } from 'react'
import { useSelector } from 'react-redux'
import Title from './Title'
import ProductCard from './ProductCard'
import { graphqlRequest } from '@/lib/apiClient'
import { GET_RECENTLY_VIEWED_PRODUCTS_QUERY, GET_PURCHASED_PRODUCTS_QUERY } from '@/lib/graphql/personalization'

export default function RecentlyViewed() {
    const products = useSelector((state) => state.product.list || [])
    const { isAuthenticated } = useSelector((state) => state.auth)
    const [recentProducts, setRecentProducts] = useState([])
    const [purchasedProducts, setPurchasedProducts] = useState([])

    useEffect(() => {
        if (!products || products.length === 0) return

        const sessionId =
            typeof window !== 'undefined'
                ? localStorage.getItem('gocart_session_id') || 'guest-session'
                : undefined

        Promise.allSettled([
            graphqlRequest(GET_RECENTLY_VIEWED_PRODUCTS_QUERY, {
                sessionId: isAuthenticated ? undefined : sessionId,
                limit: 8,
                offset: 0,
            }),
            graphqlRequest(GET_PURCHASED_PRODUCTS_QUERY, {
                sessionId: isAuthenticated ? undefined : sessionId,
                limit: 8,
                offset: 0,
            }),
        ]).then(([recentRes, purchRes]) => {
            if (recentRes.status === 'fulfilled') {
                const list = recentRes.value?.recentlyViewedProducts?.products || []
                if (list.length > 0) {
                    setRecentProducts(
                        list.map((item) => products.find((p) => String(p.id) === String(item.productId))).filter(Boolean)
                    )
                }
            }
            if (purchRes.status === 'fulfilled') {
                const pList = purchRes.value?.purchasedProducts?.products || []
                if (pList.length > 0) {
                    setPurchasedProducts(
                        pList.map((item) => products.find((p) => String(p.id) === String(item.productId))).filter(Boolean)
                    )
                }
            }
        })
    }, [products, isAuthenticated])

    if (recentProducts.length === 0 && purchasedProducts.length === 0) return null

    return (
        <>
            {purchasedProducts.length > 0 && (
                <div className="w-full px-4 sm:px-8 lg:px-12 xl:px-16 my-10 sm:my-14 select-none">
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
                <div className="w-full px-4 sm:px-8 lg:px-12 xl:px-16 my-10 sm:my-14 select-none">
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
