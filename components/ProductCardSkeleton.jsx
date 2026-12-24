'use client'

const ProductCardSkeleton = () => {
    return (
        <div className="w-full bg-[var(--gc-white)] rounded-2xl border border-[var(--gc-border)] p-3 sm:p-3.5 flex flex-col gap-3">
            <div className="aspect-square w-full bg-[var(--gc-surface)] rounded-xl overflow-hidden relative">
                <div className="absolute inset-0 -translate-x-full animate-[shimmer_1.6s_infinite] bg-gradient-to-r from-transparent via-white/50 dark:via-white/10 to-transparent" />
            </div>

            <div className="space-y-2 pt-1">
                <div className="h-3 bg-[var(--gc-surface)] rounded-full w-20 overflow-hidden relative">
                    <div className="absolute inset-0 -translate-x-full animate-[shimmer_1.6s_infinite_100ms] bg-gradient-to-r from-transparent via-white/50 dark:via-white/10 to-transparent" />
                </div>
                <div className="h-4 bg-[var(--gc-surface)] rounded-md w-3/4 overflow-hidden relative">
                    <div className="absolute inset-0 -translate-x-full animate-[shimmer_1.6s_infinite_200ms] bg-gradient-to-r from-transparent via-white/50 dark:via-white/10 to-transparent" />
                </div>
                <div className="h-4 bg-[var(--gc-surface)] rounded-md w-1/3 overflow-hidden relative pt-2">
                    <div className="absolute inset-0 -translate-x-full animate-[shimmer_1.6s_infinite_300ms] bg-gradient-to-r from-transparent via-white/50 dark:via-white/10 to-transparent" />
                </div>
            </div>
        </div>
    )
}

export default ProductCardSkeleton
