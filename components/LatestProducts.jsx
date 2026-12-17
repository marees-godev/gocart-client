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

    return (
        <div className='max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8 select-none'>
            <Title 
                title='Featured New Arrivals' 
                description='Browse the freshest tech drops, certified watches, and audio gear newly added to our verified catalog.' 
                href='/shop' 
            />
            <SkeletonHandoff
                loading={isInitialLoading}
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
                    {products
                        .slice()
                        .sort((a, b) => (new Date(b.createdAt || 0).getTime() || 0) - (new Date(a.createdAt || 0).getTime() || 0))
                        .slice(0, displayQuantity)
                        .map((product, index) => (
                            <ProductCard key={product.id || index} product={product} />
                        ))}
                </StageFocusGroup>
            </SkeletonHandoff>
        </div>
    )
}

export default LatestProducts
