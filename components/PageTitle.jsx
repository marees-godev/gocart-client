'use client'
import { ArrowRightIcon } from 'lucide-react'
import Link from 'next/link'

const PageTitle = ({ heading, text, path = "/shop", linkText }) => {
    return (
        <div className="my-6">
            <h2 className="text-2xl font-semibold text-[#1C1B19] dark:text-[#F0EEE9]">{heading}</h2>
            <div className="flex items-center gap-3 mt-0.5">
                <p className="text-sm text-[#66625B] dark:text-[#B8B4AB]">{text}</p>
                <Link href={path} className="flex items-center gap-1 text-[#9A7D52] dark:text-[#B49A70] hover:underline text-sm font-medium">
                    {linkText} <ArrowRightIcon size={14} />
                </Link>
            </div>
        </div>
    )
}

export default PageTitle