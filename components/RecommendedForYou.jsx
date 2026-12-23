'use client'

import React, { useEffect, useState } from 'react'
import { useSelector } from 'react-redux'
import Title from './Title'
import ProductCard from './ProductCard'
import { SectionLoader } from './DynamicLoader'
import { graphqlRequest } from '@/lib/apiClient'
import { GET_RECOMMENDED_FOR_YOU_QUERY } from '@/lib/graphql/personalization'
import { normalizeProduct } from '@/lib/features/product/productSlice'

export default function RecommendedForYou() {
    const { isAuthenticated } = useSelector((state) => state.auth)
    const [recommended, setRecommended] = useState([])
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        const sessionId =
            !isAuthenticated && typeof window !== 'undefined'
                ? sessionStorage.getItem('gocart_session_id') || undefined
                : undefined

        let cancelled = false
        setLoading(true)
        graphqlRequest(GET_RECOMMENDED_FOR_YOU_QUERY, {
            ...(sessionId ? { sessionId } : {}),
            limit: 10,
        })
            .then((res) => {
                if (cancelled) return
                const list = Array.isArray(res?.recommendedForYou) ? res.recommendedForYou : []
                setRecommended(list.filter((p) => p && !p.deletedAt).map(normalizeProduct))
            })
            .catch(() => {
                if (!cancelled) setRecommended([])
            })
            .finally(() => {
                if (!cancelled) setLoading(false)
            })

        return () => {
            cancelled = true
        }
    }, [isAuthenticated])

    if (loading && recommended.length === 0) {
        return (
            <div className="max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8 py-4">
                <SectionLoader label="Curating recommendations for you..." variant="cards" rows={5} />
            </div>
        )
    }

    if (recommended.length === 0) return null

    return (
        <div className="max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8 select-none">
            <Title
                title="Recommended For You"
                description="Personalized picks based on your browsing and trending favorites"
                href="/shop?sort=popularity"
            />
            <div className="mt-8 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 sm:gap-5">
                {recommended.slice(0, 10).map((product) => (
                    <ProductCard key={`rec-${product.id}`} product={product} />
                ))}
            </div>
        </div>
    )
}
