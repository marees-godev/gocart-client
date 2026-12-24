'use client'
import { ArrowRightIcon } from 'lucide-react'
import Link from 'next/link'

const PageTitle = ({ heading, text, path = "/shop", linkText }) => {
    return (
        <div className="my-6">
            <div className="flex items-center gap-2.5">
                <span className="size-2.5 rounded-full bg-[#00A63E] shrink-0" aria-hidden="true" />
                <h2 className="font-heading text-2xl font-bold text-[var(--gc-ink)] tracking-tight">{heading}</h2>
            </div>
            <div className="flex items-center gap-3 mt-1">
                <p className="text-sm text-[var(--gc-muted)]">{text}</p>
                {linkText && (
                    <Link href={path} className="flex items-center gap-1 text-[#008236] dark:text-[#22C55E] hover:underline text-sm font-semibold">
                        {linkText} <ArrowRightIcon size={14} />
                    </Link>
                )}
            </div>
        </div>
    )
}

export default PageTitle
