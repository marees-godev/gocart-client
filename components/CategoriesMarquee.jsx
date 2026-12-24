'use client'

import { useEffect, useState, useRef } from "react"
import { useRouter } from "next/navigation"
import { categories as defaultCategories } from "@/assets/assets"
import { graphqlRequest } from "@/lib/apiClient"
import { GET_CATEGORIES_QUERY } from "@/lib/graphql/product"

const CategoriesMarquee = () => {
    const router = useRouter()
    const [categoriesList, setCategoriesList] = useState(defaultCategories.map(name => ({ name })))
    const [dragOffset, setDragOffset] = useState(0)
    const [isDragging, setIsDragging] = useState(false)
    const dragRef = useRef({ active: false, startX: 0, baseOffset: 0, moved: false })

    useEffect(() => {
        let isMounted = true

        const loadBackendCategories = async () => {
            try {
                const res = await graphqlRequest(GET_CATEGORIES_QUERY, { limit: 20 })
                const backendCats = res?.categories?.categories
                if (Array.isArray(backendCats) && backendCats.length > 0 && isMounted) {
                    const activeBackendCats = backendCats.filter(c => c.isActive !== false)
                    const existingNames = new Set(activeBackendCats.map(c => c.name.toLowerCase()))
                    const merged = [
                        ...activeBackendCats.map(c => ({ id: c.id, name: c.name })),
                        ...defaultCategories
                            .filter(name => !existingNames.has(name.toLowerCase()))
                            .map(name => ({ name }))
                    ]
                    setCategoriesList(merged)
                }
            } catch (err) {
                console.warn("Could not fetch categories from backend for marquee:", err)
            }
        }

        loadBackendCategories()
        return () => { isMounted = false }
    }, [])

    const handleCategoryClick = (cat) => {
        const catName = typeof cat === 'string' ? cat : cat.name
        const catId = typeof cat === 'object' && cat?.id ? cat.id : null

        const params = new URLSearchParams()
        if (catName) params.set('category', catName)
        if (catId) params.set('categoryId', catId)

        router.push(`/shop?${params.toString()}`)
    }

    const marqueeItems = [...categoriesList, ...categoriesList, ...categoriesList, ...categoriesList]

    const handlePointerDown = (e) => {
        if (e.button !== undefined && e.button !== 0) return
        dragRef.current = { active: true, startX: e.clientX, baseOffset: dragOffset, moved: false }
        setIsDragging(true)
    }

    const handlePointerMove = (e) => {
        if (!dragRef.current.active) return
        const dx = e.clientX - dragRef.current.startX
        if (Math.abs(dx) > 5) dragRef.current.moved = true
        setDragOffset(Math.max(-320, Math.min(320, dragRef.current.baseOffset + dx)))
    }

    const handlePointerEnd = () => {
        if (!dragRef.current.active) return
        dragRef.current.active = false
        setIsDragging(false)
        setDragOffset(0)
    }

    return (
        <div className="w-full select-none mt-6 sm:mt-8">
            <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                    <span className="size-1.5 rounded-full bg-[#00A63E]" aria-hidden="true" />
                    <span className="text-xs font-semibold uppercase tracking-wider text-[var(--gc-muted)]">
                        Browse by Category
                    </span>
                </div>
                <button
                    type="button"
                    onClick={() => router.push('/shop')}
                    className="text-xs font-semibold text-[#008236] dark:text-[#22C55E] hover:underline transition cursor-pointer"
                >
                    View All Categories →
                </button>
            </div>

            <div
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerEnd}
                onPointerLeave={handlePointerEnd}
                onPointerCancel={handlePointerEnd}
                className="relative overflow-hidden group cursor-grab active:cursor-grabbing"
            >
                <div className="absolute left-0 top-0 bottom-0 w-10 z-10 pointer-events-none bg-gradient-to-r from-[var(--gc-paper)] to-transparent" />

                <div
                    className="flex min-w-[200%] animate-[marqueeScroll_18s_linear_infinite] sm:animate-[marqueeScroll_42s_linear_infinite] group-hover:[animation-play-state:paused] group-focus-within:[animation-play-state:paused] motion-reduce:animate-none gap-2.5 py-1"
                    style={{
                        transform: dragOffset ? `translate3d(${dragOffset}px, 0, 0)` : undefined,
                        transition: isDragging ? 'none' : 'transform 280ms cubic-bezier(0.22, 1, 0.36, 1)',
                    }}
                >
                    {marqueeItems.map((item, index) => {
                        const itemName = typeof item === 'string' ? item : item.name
                        return (
                            <button
                                key={index}
                                type="button"
                                onClick={() => {
                                    if (dragRef.current.moved) {
                                        dragRef.current.moved = false
                                        return
                                    }
                                    handleCategoryClick(item)
                                }}
                                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--gc-white)] border border-[var(--gc-border)] text-xs font-medium text-[var(--gc-slate)] hover:border-[#00A63E] hover:bg-[var(--gc-green-wash)] hover:text-[#008236] dark:hover:text-[#22C55E] transition-colors shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#00A63E]"
                            >
                                <span className="size-1.5 rounded-full bg-[#00A63E]/60" aria-hidden="true" />
                                <span>{itemName}</span>
                            </button>
                        )
                    })}
                </div>

                <div className="absolute right-0 top-0 bottom-0 w-10 z-10 pointer-events-none bg-gradient-to-l from-[var(--gc-paper)] to-transparent" />
            </div>
        </div>
    )
}

export default CategoriesMarquee
