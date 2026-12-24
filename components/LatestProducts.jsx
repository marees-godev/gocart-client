'use client'

import React from 'react'
import Title from './Title'
import ProductCard from './ProductCard'
import ProductCardSkeleton from './ProductCardSkeleton'
import { useSelector } from 'react-redux'
import { SkeletonHandoff, StageFocusGroup } from './motion'

const LatestProducts = () => {
    const displayQuantity = 5
    const products = useSelector(state => state.product.list)
    const loading = useSelector(state => state.product.loading)
    const isInitialLoading = products.length === 0 && loading

    const sortedLatest = products
        .slice()
        .sort((a, b) => (new Date(b.createdAt || 0).getTime() || 0) - (new Date(a.createdAt || 0).getTime() || 0))
        .slice(0, displayQuantity)

    if (!isInitialLoading && sortedLatest.length === 0) return null

    return (
        <section className='gc-container select-none'>
            <Title
                title='Fresh on the Shelf'
                description='Newly listed audio gear, watches, and desk essentials from verified stores.'
                href='/shop'
            />
            <SkeletonHandoff
                loading={isInitialLoading}
                className='mt-7'
                skeleton={
                    <div className='grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 sm:gap-5'>
                        {Array(5).fill(0).map((_, i) => (
                            <ProductCardSkeleton key={i} />
                        ))}
                    </div>
                }
            >
                <StageFocusGroup className='grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 sm:gap-5'>
                    {sortedLatest.map((product, index) => (
                        <ProductCard key={product.id || index} product={product} />
                    ))}
                </StageFocusGroup>
            </SkeletonHandoff>
        </section>
    )
}

export default LatestProducts
