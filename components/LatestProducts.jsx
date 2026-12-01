'use client'

import React from 'react'
import Title from './Title'
import ProductCard from './ProductCard'
import ProductCardSkeleton from './ProductCardSkeleton'
import { useSelector } from 'react-redux'

const LatestProducts = () => {
    const displayQuantity = 5
    const products = useSelector(state => state.product.list)
    const loading = useSelector(state => state.product.loading)

    return (
        <div className='max-w-[1600px] mx-auto px-4 sm:px-8 lg:px-10 my-10 sm:my-14 select-none'>
            <Title 
                title='Featured New Arrivals' 
                description='Browse the freshest tech drops, certified watches, and audio gear newly added to our verified catalog.' 
                href='/shop' 
            />
            <div className='mt-8 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 sm:gap-5'>
                {products.length === 0 && loading ? (
                    Array(4).fill(0).map((_, i) => (
                        <ProductCardSkeleton key={i} />
                    ))
                ) : (
                    products
                        .slice()
                        .sort((a, b) => (new Date(b.createdAt || 0).getTime() || 0) - (new Date(a.createdAt || 0).getTime() || 0))
                        .slice(0, displayQuantity)
                        .map((product, index) => (
                            <ProductCard key={product.id || index} product={product} />
                        ))
                )}
            </div>
        </div>
    )
}

export default LatestProducts
