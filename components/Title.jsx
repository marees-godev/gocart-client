'use client'

import { ArrowRight } from 'lucide-react'
import Link from 'next/link'
import React from 'react'
import { RevealMask, MagneticButton } from './motion'

const Title = ({ title, description, visibleButton = true, href = '/shop' }) => {
    return (
        <div className='flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E4DFD6] dark:border-[#393630] pb-5'>
            <RevealMask>
                <h2 className='text-2xl sm:text-3xl font-extrabold text-[#1C1B19] dark:text-[#F0EEE9] tracking-tight'>
                    {title}
                </h2>
                {description && (
                    <p className='text-xs sm:text-sm text-[#66625B] dark:text-[#B8B4AB] mt-1 max-w-xl font-normal leading-relaxed'>
                        {description}
                    </p>
                )}
            </RevealMask>
            {visibleButton && href && (
                <MagneticButton
                    as={Link}
                    href={href} 
                    className='inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#9A7D52] dark:text-[#B49A70] hover:text-[#1C1B19] dark:hover:text-[#F0EEE9] px-3 py-1.5 rounded-full hover:bg-[#F3F0EA] dark:hover:bg-[#2C2A26] transition group shrink-0'
                >
                    <span>Explore All</span>
                    <ArrowRight size={15} className='group-hover:translate-x-1 transition-transform' />
                </MagneticButton>
            )}
        </div>
    )
}

export default Title
