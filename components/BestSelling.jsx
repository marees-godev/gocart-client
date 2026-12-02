'use client'

import React, { useEffect, useState, useMemo } from 'react'
import Title from './Title'
import ProductCard from './ProductCard'
import ProductCardSkeleton from './ProductCardSkeleton'
import { useSelector } from 'react-redux'
import { graphqlRequest } from '@/lib/apiClient'
import { GET_POPULAR_PRODUCTS_QUERY } from '@/lib/graphql/personalization'

const BestSelling = () => {
    const displayQuantity = 10
    const products = useSelector(state => state.product.list)
    const loading = useSelector(state => state.product.loading)
    const [popularIds, setPopularIds] = useState([])

    useEffect(() => {
        graphqlRequest(GET_POPULAR_PRODUCTS_QUERY, { limit: displayQuantity, offset: 0 })
            .then((res) => {
                const list = res?.popularProducts?.products || []
                if (list.length > 0) {
                    setPopularIds(list.map((p) => String(p.productId)))
                }
            })
            .catch(() => {})
    }, [])

    const bestSellingProducts = useMemo(() => {
        if (popularIds.length > 0 && products.length > 0) {
            const matched = popularIds
                .map((id) => products.find((p) => String(p.id) === id))
                .filter(Boolean)
            if (matched.length > 0) {
                const seen = new Set(matched.map((p) => String(p.id)))
                const rest = products.filter((p) => !seen.has(String(p.id)))
                return [...matched, ...rest].slice(0, displayQuantity)
            }
        }
        return products
            .slice()
            .sort((a, b) => (b.price || 0) - (a.price || 0))
            .slice(0, displayQuantity)
    }, [products, popularIds])

    return (
        <div className='w-full px-4 sm:px-8 lg:px-12 xl:px-16 my-10 sm:my-14 select-none'>
            <Title 
                title='Most Popular & Best Sellers' 
                description='Top-ordered products chosen by thousands of satisfied customers across our marketplace.' 
                href='/best-selling' 
            />
            <div className='mt-8 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 sm:gap-5'>
                {products.length === 0 && loading ? (
                    Array(4).fill(0).map((_, i) => (
                        <ProductCardSkeleton key={i} />
                    ))
                ) : (
                    bestSellingProducts.map((product, index) => (
                        <ProductCard key={product.id || index} product={product} />
                    ))
                )}
            </div>
        </div>
    )
}

export default BestSelling
