'use client'

import React from 'react'
import Link from 'next/link'

const SIZE_CLASSES = {
    sm: 'text-xl sm:text-2xl',
    md: 'text-2xl sm:text-[28px]',
    lg: 'text-3xl sm:text-4xl',
}

export default function GoCartLogo({
    href = '/',
    size = 'md',
    badge = null,
    className = '',
}) {
    const sizeClass = SIZE_CLASSES[size] || SIZE_CLASSES.md

    const wordmark = (
        <span className={`font-heading font-bold tracking-tight leading-none inline-flex items-baseline select-none ${sizeClass} ${className}`}>
            <span className="text-[#00A63E] dark:text-[#22C55E]">go</span>
            <span className="text-[#314158] dark:text-[#F8FAFC]">cart</span>
            <span
                className="inline-block rounded-full bg-[#00A63E] dark:bg-[#22C55E] ml-[1.5px]"
                style={{ width: '0.2em', height: '0.2em' }}
                aria-hidden="true"
            />
            {badge && (
                <span className="ml-2.5 text-[11px] font-semibold px-2 py-0.5 rounded-md bg-[var(--gc-green-wash)] text-[var(--gc-green-deep)] border border-[#00A63E]/20 align-middle">
                    {badge}
                </span>
            )}
        </span>
    )

    if (!href) return wordmark

    return (
        <Link
            href={href}
            aria-label="GoCart home"
            className="inline-flex items-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#00A63E] rounded-md"
        >
            {wordmark}
        </Link>
    )
}
