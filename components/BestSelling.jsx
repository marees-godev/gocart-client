'use client'

import React, { useEffect, useMemo, useState } from 'react'
import Title from './Title'
import ProductCard from './ProductCard'
import ProductCardSkeleton from './ProductCardSkeleton'
import { useSelector } from 'react-redux'
import { graphqlRequest } from '@/lib/apiClient'
import { GET_POPULAR_PRODUCTS_QUERY } from '@/lib/graphql/personalization'
import { SkeletonHandoff, StageFocusGroup } from './motion'

const BestSelling = () => {
    const displayQuantity = 10
    const products = useSelector(state => state.product.list)
    const loading = useSelector(state => state.product.loading)
    const [popularEntries, setPopularEntries] = useState([])

    useEffect(() => {
        let cancelled = false
        graphqlRequest(GET_POPULAR_PRODUCTS_QUERY, { limit: 20, offset: 0 })
            .then((res) => {
                if (!cancelled && Array.isArray(res?.popularProducts?.products)) {
                    setPopularEntries(res.popularProducts.products)
                }
            })
            .catch(() => {})
        return () => { cancelled = true }
    }, [])

    const bestSellingProducts = useMemo(() => {
        const rankMap = new Map(
            popularEntries.map((entry, idx) => [String(entry.productId), { score: Number(entry.popularityScore) || 0, rank: idx }])
        )
        return products
            .slice()
            .sort((a, b) => {
                const pa = rankMap.get(String(a.id))
                const pb = rankMap.get(String(b.id))
                if (pa && pb) return pa.rank - pb.rank || pb.score - pa.score
                if (pa) return -1
                if (pb) return 1
                return (b.avgRating || 0) - (a.avgRating || 0) || (b.price || 0) - (a.price || 0)
            })
            .slice(0, displayQuantity)
    }, [products, popularEntries])

    if (products.length > 0 && bestSellingProducts.length === 0) return null

    return (
        <section className='gc-container select-none'>
            <Title 
                title='Popular Picks' 
                description='Most-ordered items across our verified store catalog.' 
                href='/best-selling' 
            />
            <SkeletonHandoff
                loading={products.length === 0 && loading}
                className='mt-8'
                skeleton={
                    <div className='grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 sm:gap-5'>
                        {Array(5).fill(0).map((_, i) => (
                            <ProductCardSkeleton key={i} />
                        ))}
                    </div>
                }
            >
                <StageFocusGroup className='grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 sm:gap-5'>
                    {bestSellingProducts.map((product, index) => (
                        <ProductCard key={product.id || index} product={product} />
                    ))}
                </StageFocusGroup>
            </SkeletonHandoff>
        </section>
    )
}

export default BestSelling
