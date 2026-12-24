'use client'

import { ArrowRight } from 'lucide-react'
import Link from 'next/link'
import React from 'react'
import { RevealMask } from './motion'

const Title = ({ title, description, visibleButton = true, href = '/shop' }) => {
    return (
        <div className='flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[var(--gc-border)] pb-4'>
            <RevealMask>
                <div className='flex items-center gap-2.5'>
                    <span className='size-2.5 rounded-full bg-[#00A63E] shrink-0' aria-hidden='true' />
                    <h2 className='font-heading text-2xl sm:text-3xl font-bold text-[var(--gc-ink)] tracking-tight leading-tight'>
                        {title}
                    </h2>
                </div>
                {description && (
                    <p className='text-xs sm:text-sm text-[var(--gc-muted)] mt-1.5 max-w-xl leading-relaxed'>
                        {description}
                    </p>
                )}
            </RevealMask>
            {visibleButton && href && (
                <Link
                    href={href}
                    className='inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#008236] dark:text-[#22C55E] hover:text-[#00A63E] px-3.5 py-1.5 rounded-lg hover:bg-[var(--gc-green-wash)] transition group shrink-0'
                >
                    <span>Explore All</span>
                    <ArrowRight size={15} className='group-hover:translate-x-1 transition-transform' />
                </Link>
            )}
        </div>
    )
}

export default Title
