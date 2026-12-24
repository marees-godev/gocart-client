'use client'

import React from 'react'
import GoCartLogo from './GoCartLogo'

const VARIANT_CONFIGS = {
    merchant: {
        defaultTitle: 'Loading Merchant Workspace',
        defaultSubtitle: 'Syncing store catalog, inventory & revenue analytics...',
    },
    delivery: {
        defaultTitle: 'Connecting to Delivery Hub',
        defaultSubtitle: 'Retrieving assigned dispatches & active transit routes...',
    },
    orders: {
        defaultTitle: 'Fetching Your Orders',
        defaultSubtitle: 'Retrieving live order history and delivery timelines...',
    },
    catalog: {
        defaultTitle: 'Exploring GoCart',
        defaultSubtitle: 'Curating verified items & honest prices...',
    },
    cart: {
        defaultTitle: 'Reviewing Shopping Cart',
        defaultSubtitle: 'Verifying merchant stock & discounts...',
    },
    product: {
        defaultTitle: 'Loading Product Details',
        defaultSubtitle: 'Retrieving specifications & merchant details...',
    },
    default: {
        defaultTitle: 'Loading GoCart',
        defaultSubtitle: 'Getting everything ready for you...',
    },
}

const Loading = ({
    variant = 'default',
    title,
    subtitle,
    fullScreen = false,
}) => {
    const config = VARIANT_CONFIGS[variant] || VARIANT_CONFIGS.default
    const finalTitle = title || config.defaultTitle
    const finalSubtitle = subtitle || config.defaultSubtitle

    return (
        <div
            role="status"
            aria-live="polite"
            className={`flex flex-col items-center justify-center ${fullScreen ? 'min-h-screen' : 'min-h-[55vh]'} h-full bg-[var(--gc-paper)] gap-4 select-none px-4`}
        >
            <GoCartLogo href={null} size="md" />

            {/* Signature GoCart Green Dot Loader */}
            <div className="flex items-center gap-2 py-1" aria-hidden="true">
                <span className="size-2.5 rounded-full bg-[#00A63E] gc-dot-pulse" style={{ animationDelay: '0ms' }} />
                <span className="size-2.5 rounded-full bg-[#00A63E] gc-dot-pulse" style={{ animationDelay: '180ms' }} />
                <span className="size-2.5 rounded-full bg-[#00A63E] gc-dot-pulse" style={{ animationDelay: '360ms' }} />
            </div>

            <div className="text-center space-y-1 max-w-sm">
                <p className="font-heading text-sm font-semibold text-[var(--gc-ink)] tracking-tight">{finalTitle}</p>
                <p className="text-xs text-[var(--gc-muted)] leading-relaxed">{finalSubtitle}</p>
            </div>
        </div>
    )
}

export default Loading
