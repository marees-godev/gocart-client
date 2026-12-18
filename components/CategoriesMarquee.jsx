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

                    // Merge backend categories with default popular categories, avoiding exact name duplicates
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

        return () => {
            isMounted = false
        }
    }, [])

    const handleCategoryClick = (cat) => {
        const catName = typeof cat === 'string' ? cat : cat.name
        const catId = typeof cat === 'object' && cat?.id ? cat.id : null

        const params = new URLSearchParams()
        if (catName) params.set('category', catName)
        if (catId) params.set('categoryId', catId)

        router.push(`/shop?${params.toString()}`)
    }

    // Duplicate list items to create a seamless infinite marquee scroll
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
        <div className="w-full select-none my-8 sm:my-10">
            <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-bold uppercase tracking-wider text-[#66625B] dark:text-[#B8B4AB]">Popular Categories</span>
                <button 
                    type="button" 
                    onClick={() => router.push('/shop')} 
                    className="text-xs font-semibold text-[#9A7D52] dark:text-[#B49A70] hover:text-[#1C1B19] dark:hover:text-[#F0EEE9] transition cursor-pointer"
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
                {/* Left fade gradient mask */}
                <div className="absolute left-0 top-0 bottom-0 w-12 z-10 pointer-events-none bg-gradient-to-r from-[#FAF8F4] dark:from-[#171716] to-transparent" />

                <div
                    className="flex min-w-[200%] animate-[marqueeScroll_10s_linear_infinite] sm:animate-[marqueeScroll_40s_linear_infinite] group-hover:[animation-play-state:paused] gap-3 py-1"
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
                                    if (dragRef.current.moved) return
                                    handleCategoryClick(item)
                                }}
                                className="px-5 py-2.5 bg-[#F3F0EA] dark:bg-[#22211F] hover:bg-[#1C1B19] dark:hover:bg-[#B49A70] border border-[#E4DFD6] dark:border-[#393630] hover:border-[#1C1B19] dark:hover:border-[#B49A70] rounded-2xl text-[#1C1B19] dark:text-[#F0EEE9] hover:text-[#FAF8F4] dark:hover:text-[#171716] text-xs sm:text-sm active:scale-95 transition-all duration-300 cursor-pointer shrink-0 font-semibold shadow-2xs hover:shadow-md flex items-center gap-2"
                                title={`Browse ${itemName} products`}
                            >
                                <span>{itemName}</span>
                            </button>
                        )
                    })}
                </div>

                {/* Right fade gradient mask */}
                <div className="absolute right-0 top-0 bottom-0 w-12 md:w-20 z-10 pointer-events-none bg-gradient-to-l from-[#FAF8F4] dark:from-[#171716] to-transparent" />
            </div>
        </div>
    )
}

export default CategoriesMarquee
