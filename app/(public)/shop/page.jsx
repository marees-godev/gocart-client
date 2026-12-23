'use client'

import { Suspense, useEffect, useState, useMemo } from "react"
import ProductCard from "@/components/ProductCard"
import DynamicLoader from "@/components/DynamicLoader"
import PromoCarouselBanner from "@/components/PromoCarouselBanner"
import CustomSelect from "@/components/CustomSelect"
import { assets, categories as defaultCategories } from "@/assets/assets"
import { MoveLeftIcon, X, Filter, Tag, Search, Star, SlidersHorizontal, Check, ChevronDown, Sparkles, LayoutGrid, Grid3x3 } from "lucide-react"
import { useRouter, useSearchParams } from "next/navigation"
import { useSelector } from "react-redux"
import { graphqlRequest } from "@/lib/apiClient"
import { GET_PRODUCTS_QUERY, SEARCH_PRODUCTS_QUERY, GET_CATEGORIES_QUERY } from "@/lib/graphql/product"
import { GET_ALL_STORES_QUERY } from "@/lib/graphql/store"
import { normalizeProduct } from "@/lib/features/product/productSlice"
import { useCurrency } from "@/lib/features/currency/useCurrency"
import { normalizeSearchQuery, recordRecentSearch } from "@/lib/recentSearches"
import { SkeletonHandoff, StageFocusGroup, MagneticButton, CrossfadeIcon, ToggleSquash, RevealMask, ExpandableSurface, TapPillGlide } from "@/components/motion"

// Keyword matching helper for related products (e.g. Headphones matches Earbuds & Headsets)
function isProductRelatedToCategory(product, categoryName) {
    if (!product || !categoryName) return false
    const catLower = categoryName.toLowerCase().trim()
    const nameLower = (product.name || '').toLowerCase()
    const descLower = (product.description || '').toLowerCase()
    const prodCatLower = (product.category?.name || product.category || '').toLowerCase()

    // Direct match on category name
    if (prodCatLower.includes(catLower) || catLower.includes(prodCatLower)) return true

    // Direct substring match on product name or description
    if (nameLower.includes(catLower) || descLower.includes(catLower)) return true

    // Related synonyms matching (e.g. Headphones -> Earbuds, Audio; Watch -> Smartwatch; Shirt -> Apparel)
    if (catLower === 'headphones' || catLower === 'headphone' || catLower === 'audio') {
        return nameLower.includes('earbud') || nameLower.includes('headphone') || nameLower.includes('audio') || nameLower.includes('earphone') || prodCatLower.includes('audio') || prodCatLower.includes('headphone')
    }
    if (catLower === 'earbuds' || catLower === 'earbud') {
        return nameLower.includes('earbud') || nameLower.includes('headphone') || nameLower.includes('audio')
    }
    if (catLower === 'speakers' || catLower === 'speaker') {
        return nameLower.includes('speaker') || nameLower.includes('sound') || nameLower.includes('bluetooth')
    }
    if (catLower === 'watch' || catLower === 'watches' || catLower === 'smartwatches') {
        return nameLower.includes('watch') || nameLower.includes('smartwatch') || prodCatLower.includes('watch')
    }
    if (catLower === 'mouse') {
        return nameLower.includes('mouse') || nameLower.includes('gaming')
    }
    if (catLower === 'shirt' || catLower === 'clothing' || catLower === 'apparel') {
        return nameLower.includes('shirt') || nameLower.includes('tee') || nameLower.includes('hoodie') || nameLower.includes('sweatshirt') || nameLower.includes('jacket') || prodCatLower.includes('cloth') || prodCatLower.includes('apparel')
    }
    if (catLower === 'monitor' || catLower === 'monitors' || catLower === 'display') {
        return nameLower.includes('monitor') || nameLower.includes('display') || nameLower.includes('screen') || nameLower.includes('4k')
    }
    if (catLower === 'electronics') {
        return nameLower.includes('phone') || nameLower.includes('laptop') || nameLower.includes('earbud') || nameLower.includes('pixel') || nameLower.includes('galaxy') || nameLower.includes('watch') || nameLower.includes('monitor')
    }

    return false
}

function ShopContent() {
    const searchParams = useSearchParams()
    const router = useRouter()
    const { formatPrice } = useCurrency()

    const search = searchParams.get('search') || ''
    const categoryParam = searchParams.get('category') || ''
    const categoryIdParam = searchParams.get('categoryId') || ''
    const storeIdParam = searchParams.get('storeId') || ''
    const statusParam = searchParams.get('status') || ''
    const discountParam = Number(searchParams.get('discount') || 0) || 0
    const sortParam = searchParams.get('sort') || ''

    const reduxProducts = useSelector(state => state.product.list)
    const reduxCategories = useSelector(state => state.product.categories || [])
    const reduxStores = useSelector(state => state.product.stores || [])
    const categoriesLoaded = useSelector(state => state.product.categoriesLoaded)
    const storesLoaded = useSelector(state => state.product.storesLoaded)
    const reduxLoading = useSelector(state => state.product.loading)
    const isAuthenticated = useSelector(state => state.auth.isAuthenticated)

    const [categoryProducts, setCategoryProducts] = useState(null)
    const [searchResults, setSearchResults] = useState(null)
    const [searchInput, setSearchInput] = useState(search)
    const [fetchingFromBE, setFetchingFromBE] = useState(false)
    const [fetchedCategories, setFetchedCategories] = useState([])
    const [fetchedStores, setFetchedStores] = useState([])
    const backendCategories = reduxCategories.length > 0 ? reduxCategories : fetchedCategories
    const stores = reduxStores.length > 0 ? reduxStores : fetchedStores

    // Amazon/Flipkart-style client-side facet & sort states (for attributes not yet supported in backend)
    const [sortBy, setSortBy] = useState(sortParam || 'featured') // 'featured' | 'price_asc' | 'price_desc' | 'rating_desc' | 'newest' | 'discount_desc'
    const [minPrice, setMinPrice] = useState('')
    const [maxPrice, setMaxPrice] = useState('')
    const [priceInputMin, setPriceInputMin] = useState('')
    const [priceInputMax, setPriceInputMax] = useState('')
    const [minRating, setMinRating] = useState(0)
    const [minDiscount, setMinDiscount] = useState(discountParam)
    const [exchangeOnly, setExchangeOnly] = useState(false)
    const [brandFilter, setBrandFilter] = useState('')
    const [searchFacets, setSearchFacets] = useState(null)
    const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false)
    const [gridDensity, setGridDensity] = useState('comfort') // 'comfort' | 'compact'
    const [openSections, setOpenSections] = useState({
        category: true,
        price: true,
        rating: true,
        discount: true,
        availability: true,
        brand: true,
        store: false,
    })
    const toggleSection = (key) => setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }))

    const maxCatalogPrice = useMemo(() => {
        const prices = (reduxProducts || []).map((p) => Number(p?.price) || 0).filter((n) => n > 0)
        const maxVal = prices.length > 0 ? Math.max(...prices) : 25000
        return Math.max(5000, Math.ceil(maxVal / 500) * 500)
    }, [reduxProducts])

    const sliderMinVal = minPrice !== '' ? Math.max(0, Math.min(Number(minPrice) || 0, maxCatalogPrice)) : 0
    const sliderMaxVal = maxPrice !== '' ? Math.min(maxCatalogPrice, Math.max(Number(maxPrice) || maxCatalogPrice, sliderMinVal)) : maxCatalogPrice
    const sliderLeftPct = Math.round((sliderMinVal / maxCatalogPrice) * 100)
    const sliderRightPct = Math.round((sliderMaxVal / maxCatalogPrice) * 100)

    useEffect(() => {
        setSearchInput(search)
    }, [search])

    useEffect(() => {
        if (discountParam > 0) setMinDiscount(discountParam)
        if (sortParam) setSortBy(sortParam)
    }, [discountParam, sortParam])

    const updateFilters = (overrides = {}) => {
        const params = new URLSearchParams()
        const nextCat = overrides.category !== undefined ? overrides.category : categoryParam
        const nextCatId = overrides.categoryId !== undefined ? overrides.categoryId : categoryIdParam
        const nextStoreId = overrides.storeId !== undefined ? overrides.storeId : storeIdParam
        const nextStatus = overrides.status !== undefined ? overrides.status : statusParam
        const nextSearch = overrides.search !== undefined ? overrides.search : search

        if (nextCat && nextCat !== 'All') params.set('category', nextCat)
        if (nextCatId) params.set('categoryId', nextCatId)
        if (nextStoreId) params.set('storeId', nextStoreId)
        if (nextStatus) params.set('status', nextStatus)
        if (nextSearch && nextSearch.trim()) params.set('search', nextSearch.trim())

        const query = params.toString()
        router.push(query ? `/shop?${query}` : '/shop')
    }

    const handleShopSearch = (e) => {
        e.preventDefault()
        const normalized = normalizeSearchQuery(searchInput)
        if (normalized) {
            recordRecentSearch({ query: normalized, isAuthenticated }).catch(() => {})
        }
        updateFilters({ search: normalized })
    }

    // Load available categories & stores only if not already in Redux
    useEffect(() => {
        const needCats = !categoriesLoaded && fetchedCategories.length === 0
        const needStores = !storesLoaded && fetchedStores.length === 0
        if (!needCats && !needStores) return

        let isMounted = true
        Promise.allSettled([
            needCats ? graphqlRequest(GET_CATEGORIES_QUERY, { limit: 50 }) : Promise.resolve(null),
            needStores ? graphqlRequest(GET_ALL_STORES_QUERY, { limit: 100, offset: 0 }) : Promise.resolve(null),
        ]).then(([catRes, storeRes]) => {
            if (!isMounted) return
            if (needCats && catRes.status === 'fulfilled') {
                const cats = catRes.value?.categories?.categories
                if (Array.isArray(cats) && cats.length > 0) {
                    setFetchedCategories(cats.filter(c => c.isActive !== false))
                }
            }
            if (needStores && storeRes.status === 'fulfilled') {
                const st = storeRes.value?.stores?.stores
                if (Array.isArray(st)) {
                    setFetchedStores(st)
                }
            }
        })
        return () => { isMounted = false }
    }, [categoriesLoaded, storesLoaded, fetchedCategories.length, fetchedStores.length])

    // Resolve categoryId from categoryParam if needed (exact first, then partial match)
    const resolvedCategoryId = useMemo(() => {
        if (categoryIdParam) return categoryIdParam
        if (categoryParam && backendCategories.length > 0) {
            const catLower = categoryParam.toLowerCase().trim()
            const exact = backendCategories.find(c => c.name.toLowerCase() === catLower)
            if (exact?.id) return exact.id
            const partial = backendCategories.find(c => c.name.toLowerCase().includes(catLower) || catLower.includes(c.name.toLowerCase()))
            return partial?.id || ''
        }
        return ''
    }, [categoryIdParam, categoryParam, backendCategories])

    // Backend search & filter execution (searchProducts / products(filter: ProductFilterInput))
    useEffect(() => {
        const trimmedSearch = search.trim()
        const hasBackendFilter = Boolean(
            trimmedSearch ||
            resolvedCategoryId ||
            storeIdParam ||
            statusParam ||
            brandFilter ||
            minPrice !== '' ||
            maxPrice !== '' ||
            minRating > 0 ||
            minDiscount > 0 ||
            exchangeOnly ||
            sortBy !== 'featured'
        )

        if (!hasBackendFilter && !categoryParam) {
            setSearchResults(null)
            setCategoryProducts(null)
            setSearchFacets(null)
            return
        }

        let isMounted = true
        const fetchFiltered = async () => {
            setFetchingFromBE(true)
            try {
                const sortByMap = {
                    featured: 'RELEVANCE',
                    price_asc: 'PRICE_ASC',
                    price_desc: 'PRICE_DESC',
                    rating_desc: 'RATING_DESC',
                    newest: 'NEWEST',
                    bestselling: 'BESTSELLING',
                    popularity: 'POPULARITY',
                }
                const filter = {
                    limit: 100,
                    offset: 0,
                    ...(resolvedCategoryId ? { categoryId: resolvedCategoryId } : {}),
                    ...(storeIdParam ? { storeId: storeIdParam } : {}),
                    ...(statusParam ? { status: statusParam } : {}),
                    ...(brandFilter ? { brand: brandFilter } : {}),
                    ...(minPrice !== '' && !isNaN(parseFloat(minPrice)) ? { minPrice: parseFloat(minPrice) } : {}),
                    ...(maxPrice !== '' && !isNaN(parseFloat(maxPrice)) ? { maxPrice: parseFloat(maxPrice) } : {}),
                    ...(minRating > 0 ? { minRating: Number(minRating) } : {}),
                    ...(minDiscount > 0 ? { minDiscount: Number(minDiscount) } : {}),
                    ...(exchangeOnly ? { isExchangeEligible: true } : {}),
                    ...(sortByMap[sortBy] ? { sortBy: sortByMap[sortBy] } : {}),
                }

                const data = trimmedSearch
                    ? await graphqlRequest(SEARCH_PRODUCTS_QUERY, { query: trimmedSearch, filter })
                    : await graphqlRequest(GET_PRODUCTS_QUERY, { filter })

                const payload = trimmedSearch ? data?.searchProducts : data?.products
                const fetchedList = payload?.products || []
                const normalized = fetchedList.filter(p => !p.deletedAt).map(normalizeProduct)

                // When category name was passed without a resolved backend categoryId, filter normalized results by keyword/category
                let combined = [...normalized]
                if (!trimmedSearch && categoryParam && !resolvedCategoryId) {
                    const filteredNormalized = normalized.filter(p => isProductRelatedToCategory(p, categoryParam))
                    const keywordMatches = reduxProducts.filter(p => isProductRelatedToCategory(p, categoryParam))
                    const seenIds = new Set(filteredNormalized.map(p => p.id))
                    combined = [...filteredNormalized]
                    for (const p of keywordMatches) {
                        if (!seenIds.has(p.id)) {
                            seenIds.add(p.id)
                            combined.push(p)
                        }
                    }
                } else if (trimmedSearch) {
                    const q = trimmedSearch.toLowerCase()
                    const localMatches = reduxProducts.filter(p =>
                        (p.name || '').toLowerCase().includes(q) ||
                        (p.description || '').toLowerCase().includes(q) ||
                        (p.sku || '').toLowerCase().includes(q)
                    )
                    const seenIds = new Set(combined.map(p => p.id))
                    for (const p of localMatches) {
                        if (!seenIds.has(p.id)) {
                            seenIds.add(p.id)
                            combined.push(p)
                        }
                    }
                }

                if (isMounted) {
                    if (trimmedSearch) {
                        setSearchResults(combined)
                    } else {
                        setCategoryProducts(combined)
                    }
                    setSearchFacets(payload?.facets || null)
                }
            } catch (err) {
                console.warn("Backend search/filter failed, falling back to local catalog:", err)
                if (isMounted) {
                    const q = trimmedSearch.toLowerCase()
                    let list = reduxProducts.filter(p => !p.deletedAt).map(normalizeProduct)
                    if (q) {
                        list = list.filter(p =>
                            (p.name || '').toLowerCase().includes(q) ||
                            (p.description || '').toLowerCase().includes(q) ||
                            (p.sku || '').toLowerCase().includes(q)
                        )
                    } else if (categoryParam) {
                        list = list.filter(p => isProductRelatedToCategory(p, categoryParam))
                    }
                    if (trimmedSearch) setSearchResults(list)
                    else setCategoryProducts(list)
                }
            } finally {
                if (isMounted) setFetchingFromBE(false)
            }
        }

        fetchFiltered()
        return () => { isMounted = false }
    }, [search, categoryParam, categoryIdParam, resolvedCategoryId, storeIdParam, statusParam, brandFilter, minPrice, maxPrice, minRating, minDiscount, exchangeOnly, sortBy, reduxProducts])

    // Compute final displayed products with Amazon/Flipkart-style facets + sorting
    const displayedProducts = useMemo(() => {
        let list = []
        if (search && searchResults !== null) {
            list = [...searchResults]
        } else {
            const base = categoryProducts !== null
                ? categoryProducts
                : ((categoryParam || categoryIdParam || storeIdParam || statusParam) ? [] : reduxProducts)

            if (!search) {
                list = [...base]
            } else {
                const q = search.toLowerCase()
                list = base.filter(product => {
                    const name = (product.name || '').toLowerCase()
                    const desc = (product.description || '').toLowerCase()
                    return name.includes(q) || desc.includes(q)
                })
            }
        }

        if (brandFilter) {
            list = list.filter(p => (p.brand || '').toLowerCase() === brandFilter.toLowerCase())
        }

        // Apply price range filter
        const minP = minPrice !== '' ? parseFloat(minPrice) : null
        const maxP = maxPrice !== '' ? parseFloat(maxPrice) : null
        if (minP !== null && !isNaN(minP)) {
            list = list.filter(p => (parseFloat(p.price) || 0) >= minP)
        }
        if (maxP !== null && !isNaN(maxP)) {
            list = list.filter(p => (parseFloat(p.price) || 0) <= maxP)
        }

        // Apply minimum rating filter
        if (minRating > 0) {
            list = list.filter(p => (parseFloat(p.avgRating) || 0) >= minRating)
        }

        // Apply minimum discount filter
        if (minDiscount > 0) {
            list = list.filter(p => {
                const price = parseFloat(p.price) || 0
                const mrp = parseFloat(p.mrp) || 0
                const disc = mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0
                return disc >= minDiscount
            })
        }

        // Apply exchange eligible filter
        if (exchangeOnly) {
            list = list.filter(p => Boolean(p.isExchangeEligible) || (parseFloat(p.maxExchangeDiscount) || 0) > 0)
        }

        // Apply sorting
        if (sortBy === 'price_asc') {
            list.sort((a, b) => (parseFloat(a.price) || 0) - (parseFloat(b.price) || 0))
        } else if (sortBy === 'price_desc') {
            list.sort((a, b) => (parseFloat(b.price) || 0) - (parseFloat(a.price) || 0))
        } else if (sortBy === 'rating_desc') {
            list.sort((a, b) => (parseFloat(b.avgRating) || 0) - (parseFloat(a.avgRating) || 0))
        } else if (sortBy === 'newest') {
            list.sort((a, b) => (new Date(b.createdAt || 0).getTime() || 0) - (new Date(a.createdAt || 0).getTime() || 0))
        } else if (sortBy === 'discount_desc') {
            list.sort((a, b) => {
                const da = a.mrp > a.price ? ((a.mrp - a.price) / a.mrp) : 0
                const db = b.mrp > b.price ? ((b.mrp - b.price) / b.mrp) : 0
                return db - da
            })
        }

        return list
    }, [categoryParam, categoryIdParam, storeIdParam, statusParam, categoryProducts, reduxProducts, search, searchResults, brandFilter, minPrice, maxPrice, minRating, minDiscount, exchangeOnly, sortBy])

    const handleSelectCategory = (catName, catId) => {
        updateFilters({
            category: catName === 'All' ? '' : catName,
            categoryId: catId || '',
        })
    }

    const clearFilters = () => {
        setMinPrice('')
        setMaxPrice('')
        setPriceInputMin('')
        setPriceInputMax('')
        setMinRating(0)
        setMinDiscount(0)
        setExchangeOnly(false)
        setBrandFilter('')
        setSortBy('featured')
        router.push('/shop')
    }

    const hasActiveFilters = Boolean(
        categoryParam || categoryIdParam || search || storeIdParam || statusParam || brandFilter ||
        minPrice !== '' || maxPrice !== '' || minRating > 0 || minDiscount > 0 || exchangeOnly
    )

    // Consolidated Parent -> Child category tree for the shop filter bar
    const [expandedParents, setExpandedParents] = useState({})

    const { categoryTree, categoryPills, activeParentNode } = useMemo(() => {
        const beList = backendCategories.filter((c) => c && c.name)
        const byId = new Map(beList.map((c) => [String(c.id), { ...c, children: [] }]))
        const roots = []

        beList.forEach((c) => {
            const node = byId.get(String(c.id))
            if (c.parentCategoryId && byId.has(String(c.parentCategoryId))) {
                byId.get(String(c.parentCategoryId)).children.push(node)
            } else {
                roots.push(node)
            }
        })

        // Include fallback default categories that aren't already in backend list
        const beNames = new Set(beList.map((c) => c.name.toLowerCase()))
        defaultCategories
            .filter((name) => !beNames.has(name.toLowerCase()))
            .forEach((name) => {
                roots.push({ id: null, name, children: [] })
            })

        const tree = [{ id: null, name: 'All', children: [] }, ...roots]
        const flatPills = [
            { name: 'All', id: null },
            ...beList.map((c) => ({ name: c.name, id: c.id })),
            ...defaultCategories
                .filter((name) => !beNames.has(name.toLowerCase()))
                .map((name) => ({ name, id: null })),
        ]

        // Find active parent node (either directly selected or parent of selected child)
        let parentNode = null
        if (categoryParam || categoryIdParam) {
            const matchById = categoryIdParam ? byId.get(String(categoryIdParam)) : null
            const matchByName = categoryParam
                ? roots.find((r) => r.name.toLowerCase() === categoryParam.toLowerCase()) ||
                  Array.from(byId.values()).find((n) => n.name.toLowerCase() === categoryParam.toLowerCase())
                : null
            const matched = matchById || matchByName
            if (matched) {
                if (matched.parentCategoryId && byId.has(String(matched.parentCategoryId))) {
                    parentNode = byId.get(String(matched.parentCategoryId))
                } else if (matched.children && matched.children.length > 0) {
                    parentNode = matched
                }
            }
        }

        return { categoryTree: tree, categoryPills: flatPills, activeParentNode: parentNode }
    }, [backendCategories, categoryParam, categoryIdParam])

    const isLoading = fetchingFromBE || (reduxLoading && displayedProducts.length === 0)

    const filterSidebarContent = (
        <div className="space-y-4 text-xs text-slate-700">
            <div className="flex items-center justify-between border-b border-slate-200/80 pb-3.5">
                <span className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                    <span className="size-7 rounded-xl bg-emerald-50 border border-emerald-200/80 text-emerald-600 flex items-center justify-center">
                        <SlidersHorizontal size={14} />
                    </span>
                    <span>Filters</span>
                </span>
                {hasActiveFilters && (
                    <button
                        type="button"
                        onClick={clearFilters}
                        className="px-2.5 py-1 rounded-full bg-rose-50 text-rose-600 hover:bg-rose-100 text-[11px] font-bold transition cursor-pointer motion-press"
                    >
                        Reset all
                    </button>
                )}
            </div>

            {/* 1. Categories */}
            <div className="border-b border-slate-100 pb-4">
                <button
                    type="button"
                    onClick={() => toggleSection('category')}
                    className="w-full flex items-center justify-between py-1 text-left cursor-pointer group"
                >
                    <h3 className="font-bold text-slate-800 uppercase tracking-wider text-[11px] group-hover:text-emerald-700 transition-colors">Category</h3>
                    <ChevronDown size={14} className={`text-slate-400 transition-transform duration-200 ${openSections.category ? 'rotate-180 text-emerald-600' : ''}`} />
                </button>
                <ExpandableSurface open={openSections.category}>
                    <div className="space-y-1 max-h-64 overflow-y-auto custom-scrollbar pr-1 pt-2">
                        {categoryTree.map((parent) => {
                            const hasChildren = Array.isArray(parent.children) && parent.children.length > 0
                            const isParentSelected = (!categoryParam && !categoryIdParam && parent.name === 'All') ||
                                (categoryIdParam && parent.id && String(categoryIdParam) === String(parent.id)) ||
                                (categoryParam && categoryParam.toLowerCase() === parent.name.toLowerCase())
                            const hasSelectedChild = hasChildren && parent.children.some((ch) =>
                                (categoryIdParam && ch.id && String(categoryIdParam) === String(ch.id)) ||
                                (categoryParam && categoryParam.toLowerCase() === ch.name.toLowerCase())
                            )
                            const isExpanded = expandedParents[parent.name] ?? (isParentSelected || hasSelectedChild)

                            return (
                                <div key={parent.id || parent.name} className="space-y-1">
                                    <div className="flex items-center gap-1">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                handleSelectCategory(parent.name, parent.id)
                                                if (hasChildren) {
                                                    setExpandedParents((prev) => ({ ...prev, [parent.name]: true }))
                                                }
                                            }}
                                            className={`flex-1 text-left px-3 py-2 rounded-xl transition flex items-center justify-between cursor-pointer motion-press ${
                                                isParentSelected
                                                    ? 'bg-gradient-to-r from-emerald-50 to-teal-50/70 text-emerald-900 font-bold border border-emerald-200/80 shadow-2xs'
                                                    : hasSelectedChild
                                                        ? 'bg-emerald-50/40 text-emerald-800 font-semibold border border-emerald-100'
                                                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 border border-transparent'
                                            }`}
                                        >
                                            <span className="leading-snug flex items-center gap-2 truncate">
                                                {parent.icon && /^(https?:\/\/|\/|data:)/i.test(parent.icon) ? (
                                                    <img src={parent.icon} alt="" className="size-4 rounded object-cover shrink-0" />
                                                ) : parent.icon ? (
                                                    <Tag size={12} className={`shrink-0 ${isParentSelected || hasSelectedChild ? 'text-emerald-600' : 'text-slate-400'}`} />
                                                ) : (
                                                    <span className={`size-1.5 rounded-full shrink-0 ${isParentSelected || hasSelectedChild ? 'bg-emerald-500' : 'bg-slate-300'}`} />
                                                )}
                                                <span className="truncate">{parent.name}</span>
                                                {hasChildren && (
                                                    <span className="text-[10px] font-semibold text-slate-400">({parent.children.length})</span>
                                                )}
                                            </span>
                                            {isParentSelected && <Check size={13} className="text-emerald-600 shrink-0" />}
                                        </button>

                                        {hasChildren && (
                                            <button
                                                type="button"
                                                aria-label={`Toggle ${parent.name} subcategories`}
                                                onClick={() => setExpandedParents((prev) => ({ ...prev, [parent.name]: !isExpanded }))}
                                                className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-700 hover:bg-slate-100 transition cursor-pointer shrink-0"
                                            >
                                                <ChevronDown size={13} className={`transition-transform duration-200 ${isExpanded ? 'rotate-180 text-emerald-600' : ''}`} />
                                            </button>
                                        )}
                                    </div>

                                    {hasChildren && (
                                        <ExpandableSurface open={isExpanded}>
                                            <div className="ml-3 pl-2.5 border-l-2 border-slate-200/80 space-y-0.5 py-0.5">
                                                {parent.children.map((child) => {
                                                    const isChildSelected =
                                                        (categoryIdParam && child.id && String(categoryIdParam) === String(child.id)) ||
                                                        (categoryParam && categoryParam.toLowerCase() === child.name.toLowerCase())
                                                    return (
                                                        <button
                                                            key={child.id || child.name}
                                                            type="button"
                                                            onClick={() => handleSelectCategory(child.name, child.id)}
                                                            className={`w-full text-left px-2.5 py-1.5 rounded-lg text-[11px] flex items-center justify-between transition cursor-pointer ${
                                                                isChildSelected
                                                                    ? 'bg-emerald-600 text-white font-bold shadow-2xs'
                                                                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                                                            }`}
                                                        >
                                                            <span className="truncate">{child.name}</span>
                                                            {isChildSelected && <Check size={11} className="shrink-0" />}
                                                        </button>
                                                    )
                                                })}
                                            </div>
                                        </ExpandableSurface>
                                    )}
                                </div>
                            )
                        })}
                    </div>
                </ExpandableSurface>
            </div>

            {/* 2. Price Range (Dual-Thumb Slider + Quick Chips) */}
            <div className="border-b border-slate-100 pb-4">
                <button
                    type="button"
                    onClick={() => toggleSection('price')}
                    className="w-full flex items-center justify-between py-1 text-left cursor-pointer group"
                >
                    <h3 className="font-bold text-slate-800 uppercase tracking-wider text-[11px] group-hover:text-emerald-700 transition-colors">Price Range</h3>
                    <ChevronDown size={14} className={`text-slate-400 transition-transform duration-200 ${openSections.price ? 'rotate-180 text-emerald-600' : ''}`} />
                </button>
                <ExpandableSurface open={openSections.price}>
                    <div className="space-y-3.5 pt-3">
                        {/* Live Price Readout Pills */}
                        <div className="flex items-center justify-between gap-2">
                            <div className="flex-1 px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200/80 text-center">
                                <span className="block text-[9px] font-bold uppercase tracking-wider text-slate-400">Min</span>
                                <span className="font-extrabold text-slate-800 text-xs">{formatPrice(sliderMinVal)}</span>
                            </div>
                            <span className="text-slate-300 font-bold">–</span>
                            <div className="flex-1 px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200/80 text-center">
                                <span className="block text-[9px] font-bold uppercase tracking-wider text-slate-400">Max</span>
                                <span className="font-extrabold text-emerald-700 text-xs">{formatPrice(sliderMaxVal)}</span>
                            </div>
                        </div>

                        {/* Dual-Thumb Range Slider */}
                        <div className="relative h-6 flex items-center select-none px-1">
                            <div className="w-full h-1.5 rounded-full bg-slate-200 relative overflow-hidden">
                                <div
                                    className="absolute top-0 bottom-0 bg-gradient-to-r from-emerald-500 to-teal-500 rounded-full"
                                    style={{
                                        left: `${sliderLeftPct}%`,
                                        right: `${Math.max(0, 100 - sliderRightPct)}%`,
                                    }}
                                />
                            </div>
                            <input
                                type="range"
                                aria-label="Minimum price"
                                min={0}
                                max={maxCatalogPrice}
                                step={Math.max(50, Math.round(maxCatalogPrice / 100))}
                                value={sliderMinVal}
                                onChange={(e) => {
                                    const nextMin = Math.min(Number(e.target.value), sliderMaxVal - 100)
                                    const valStr = nextMin <= 0 ? '' : String(Math.max(0, nextMin))
                                    setMinPrice(valStr)
                                    setPriceInputMin(valStr)
                                }}
                                className="price-range-input absolute inset-0 w-full h-full z-20"
                            />
                            <input
                                type="range"
                                aria-label="Maximum price"
                                min={0}
                                max={maxCatalogPrice}
                                step={Math.max(50, Math.round(maxCatalogPrice / 100))}
                                value={sliderMaxVal}
                                onChange={(e) => {
                                    const nextMax = Math.max(Number(e.target.value), sliderMinVal + 100)
                                    const valStr = nextMax >= maxCatalogPrice ? '' : String(nextMax)
                                    setMaxPrice(valStr)
                                    setPriceInputMax(valStr)
                                }}
                                className="price-range-input absolute inset-0 w-full h-full z-20"
                            />
                        </div>

                        {/* Quick Price Chips */}
                        <div className="flex flex-wrap gap-1.5">
                            {[
                                { label: `< ${formatPrice(500)}`, min: '', max: '500' },
                                { label: `${formatPrice(500)}–${formatPrice(2000)}`, min: '500', max: '2000' },
                                { label: `${formatPrice(2000)}–${formatPrice(10000)}`, min: '2000', max: '10000' },
                                { label: `${formatPrice(10000)}+`, min: '10000', max: '' },
                            ].map((range) => {
                                const active = minPrice === range.min && maxPrice === range.max
                                return (
                                    <button
                                        key={range.label}
                                        type="button"
                                        onClick={() => {
                                            if (active) {
                                                setMinPrice(''); setMaxPrice(''); setPriceInputMin(''); setPriceInputMax('')
                                            } else {
                                                setMinPrice(range.min); setMaxPrice(range.max); setPriceInputMin(range.min); setPriceInputMax(range.max)
                                            }
                                        }}
                                        className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition cursor-pointer motion-press ${
                                            active
                                                ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                                                : 'bg-white text-slate-600 border-slate-200 hover:border-emerald-300 hover:text-emerald-700'
                                        }`}
                                    >
                                        {range.label}
                                    </button>
                                )
                            })}
                        </div>
                    </div>
                </ExpandableSurface>
            </div>

            {/* 3. Customer Rating */}
            <div className="border-b border-slate-100 pb-4">
                <button
                    type="button"
                    onClick={() => toggleSection('rating')}
                    className="w-full flex items-center justify-between py-1 text-left cursor-pointer group"
                >
                    <h3 className="font-bold text-slate-800 uppercase tracking-wider text-[11px] group-hover:text-emerald-700 transition-colors">Customer Review</h3>
                    <ChevronDown size={14} className={`text-slate-400 transition-transform duration-200 ${openSections.rating ? 'rotate-180 text-emerald-600' : ''}`} />
                </button>
                <ExpandableSurface open={openSections.rating}>
                    <div className="space-y-1.5 pt-2.5">
                        {[4, 3, 2].map((stars) => {
                            const active = minRating === stars
                            return (
                                <button
                                    key={stars}
                                    type="button"
                                    onClick={() => setMinRating(active ? 0 : stars)}
                                    className={`w-full text-left px-3 py-2 rounded-xl border flex items-center justify-between transition cursor-pointer motion-press ${
                                        active
                                            ? 'bg-amber-50/80 border-amber-300 text-amber-900 font-bold shadow-2xs'
                                            : 'bg-white border-slate-200/70 text-slate-600 hover:border-amber-200 hover:bg-amber-50/30'
                                    }`}
                                >
                                    <span className="flex items-center gap-2">
                                        <span className="flex items-center gap-0.5 text-amber-500">
                                            {Array.from({ length: 5 }).map((_, idx) => (
                                                <Star
                                                    key={idx}
                                                    size={12}
                                                    className={idx < stars ? 'fill-amber-400 text-amber-400' : 'text-slate-200 fill-slate-200'}
                                                />
                                            ))}
                                        </span>
                                        <span className="text-[11px]">&amp; Up</span>
                                    </span>
                                    {active && <Check size={13} className="text-amber-600 shrink-0" />}
                                </button>
                            )
                        })}
                    </div>
                </ExpandableSurface>
            </div>

            {/* 4. Discount */}
            <div className="border-b border-slate-100 pb-4">
                <button
                    type="button"
                    onClick={() => toggleSection('discount')}
                    className="w-full flex items-center justify-between py-1 text-left cursor-pointer group"
                >
                    <h3 className="font-bold text-slate-800 uppercase tracking-wider text-[11px] group-hover:text-emerald-700 transition-colors">Discount</h3>
                    <ChevronDown size={14} className={`text-slate-400 transition-transform duration-200 ${openSections.discount ? 'rotate-180 text-emerald-600' : ''}`} />
                </button>
                <ExpandableSurface open={openSections.discount}>
                    <div className="grid grid-cols-3 gap-1.5 pt-2.5">
                        {[10, 25, 50].map((disc) => {
                            const active = minDiscount === disc
                            return (
                                <button
                                    key={disc}
                                    type="button"
                                    onClick={() => setMinDiscount(active ? 0 : disc)}
                                    className={`py-2 px-2 rounded-xl text-center text-[11px] font-bold border transition cursor-pointer motion-press ${
                                        active
                                            ? 'bg-gradient-to-br from-rose-500 to-pink-600 text-white border-rose-500 shadow-xs'
                                            : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-rose-200 hover:text-rose-700'
                                    }`}
                                >
                                    {disc}%+ Off
                                </button>
                            )
                        })}
                    </div>
                </ExpandableSurface>
            </div>

            {/* 5. Availability & Offers */}
            <div className="border-b border-slate-100 pb-4">
                <button
                    type="button"
                    onClick={() => toggleSection('availability')}
                    className="w-full flex items-center justify-between py-1 text-left cursor-pointer group"
                >
                    <h3 className="font-bold text-slate-800 uppercase tracking-wider text-[11px] group-hover:text-emerald-700 transition-colors">Availability &amp; Offers</h3>
                    <ChevronDown size={14} className={`text-slate-400 transition-transform duration-200 ${openSections.availability ? 'rotate-180 text-emerald-600' : ''}`} />
                </button>
                <ExpandableSurface open={openSections.availability}>
                    <div className="space-y-3 pt-2.5">
                        <TapPillGlide
                            activeId={statusParam}
                            onChange={(val) => updateFilters({ status: val })}
                            className="w-full bg-slate-100 p-1 rounded-xl gap-0.5"
                            pillClassName="bg-white shadow-2xs rounded-lg border border-slate-200/70"
                            activeTextClass="text-emerald-700 font-bold"
                            inactiveTextClass="text-slate-500 hover:text-slate-800 font-semibold"
                            itemClassName="flex-1 py-1.5 px-2 rounded-lg text-[11px] cursor-pointer"
                            items={[
                                { id: '', label: 'All' },
                                { id: 'IN_STOCK', label: 'In Stock' },
                                { id: 'LOW_STOCK', label: 'Low Stock' },
                            ]}
                        />
                        <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-emerald-50/60 border border-emerald-200/70 text-slate-800 font-semibold">
                            <span className="flex items-center gap-1.5 text-[11px]">
                                <Sparkles size={13} className="text-emerald-600" />
                                Exchange Eligible
                            </span>
                            <ToggleSquash
                                size="sm"
                                checked={exchangeOnly}
                                onChange={(val) => setExchangeOnly(val)}
                                ariaLabel="Exchange Eligible"
                            />
                        </div>
                    </div>
                </ExpandableSurface>
            </div>

            {/* 6. Brand Facets (from backend searchFacets) */}
            {searchFacets?.brands?.length > 0 && (
                <div className="border-b border-slate-100 pb-4">
                    <button
                        type="button"
                        onClick={() => toggleSection('brand')}
                        className="w-full flex items-center justify-between py-1 text-left cursor-pointer group"
                    >
                        <h3 className="font-bold text-slate-800 uppercase tracking-wider text-[11px] group-hover:text-emerald-700 transition-colors">Brand</h3>
                        <ChevronDown size={14} className={`text-slate-400 transition-transform duration-200 ${openSections.brand ? 'rotate-180 text-emerald-600' : ''}`} />
                    </button>
                    <ExpandableSurface open={openSections.brand}>
                        <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto custom-scrollbar pr-1 pt-2.5">
                            {searchFacets.brands.map((b) => {
                                const active = brandFilter === b.brand
                                return (
                                    <button
                                        key={b.brand}
                                        type="button"
                                        onClick={() => setBrandFilter(active ? '' : b.brand)}
                                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition cursor-pointer motion-press ${
                                            active
                                                ? 'bg-slate-900 text-white border-slate-900'
                                                : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-300'
                                        }`}
                                    >
                                        <span>{b.brand}</span>
                                        <span className={`text-[10px] ${active ? 'text-emerald-300' : 'text-slate-400'}`}>({b.count})</span>
                                    </button>
                                )
                            })}
                        </div>
                    </ExpandableSurface>
                </div>
            )}

            {/* 7. Store / Seller */}
            {stores.length > 0 && (
                <div>
                    <button
                        type="button"
                        onClick={() => toggleSection('store')}
                        className="w-full flex items-center justify-between py-1 text-left cursor-pointer group"
                    >
                        <h3 className="font-bold text-slate-800 uppercase tracking-wider text-[11px] group-hover:text-emerald-700 transition-colors">Seller / Store</h3>
                        <ChevronDown size={14} className={`text-slate-400 transition-transform duration-200 ${openSections.store ? 'rotate-180 text-emerald-600' : ''}`} />
                    </button>
                    <ExpandableSurface open={openSections.store}>
                        <div className="space-y-1 max-h-44 overflow-y-auto custom-scrollbar pr-1 pt-2.5">
                            <button
                                type="button"
                                onClick={() => updateFilters({ storeId: '' })}
                                className={`w-full text-left px-3 py-1.5 rounded-xl text-[11px] flex items-center justify-between transition cursor-pointer ${
                                    !storeIdParam ? 'bg-emerald-50 text-emerald-800 font-bold' : 'text-slate-600 hover:bg-slate-50'
                                }`}
                            >
                                <span>All Sellers</span>
                                {!storeIdParam && <Check size={12} className="text-emerald-600" />}
                            </button>
                            {stores.map((s) => {
                                const active = storeIdParam === s.id
                                return (
                                    <button
                                        key={s.id}
                                        type="button"
                                        onClick={() => updateFilters({ storeId: s.id })}
                                        className={`w-full text-left px-3 py-1.5 rounded-xl text-[11px] flex items-center justify-between transition cursor-pointer ${
                                            active ? 'bg-emerald-50 text-emerald-800 font-bold' : 'text-slate-600 hover:bg-slate-50'
                                        }`}
                                    >
                                        <span className="truncate">{s.name}</span>
                                        {active && <Check size={12} className="text-emerald-600 shrink-0" />}
                                    </button>
                                )
                            })}
                        </div>
                    </ExpandableSurface>
                </div>
            )}
        </div>
    )

    return (
        <div className="min-h-[70vh]">
            <div className="max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
                {/* Auto-Sliding Catalog Showcase (hidden during active search) */}
                {!search && (
                    <PromoCarouselBanner
                        slides={[
                            {
                                id: 'shop-tech',
                                badge: 'Curated Marketplace',
                                title: 'Discover Verified Tech & Audio',
                                subtitle: 'Headphones, smartwatches, and everyday carry backed by real-time stock checks.',
                                image: assets.shop_banner_tech,
                                alt: 'Curated flat-lay of wireless headphones, smartwatch, smartphone, and earbuds',
                                ctaHref: '/best-selling',
                                ctaLabel: 'See What’s Trending',
                                isLight: true,
                                naturalFit: true,
                                containerClass: 'bg-gradient-to-b from-[#e4dcd0] to-[#ddd3c3] border-stone-300/70',
                                fadeMask: 'linear-gradient(to right, transparent 0%, black 34%)',
                            },
                            {
                                id: 'shop-apparel',
                                badge: 'Apparel & Essentials',
                                title: 'Everyday Streetwear & Layers',
                                subtitle: 'Breathable cotton tees, crewnecks, and tailored staples built for comfort.',
                                image: assets.shop_banner_apparel,
                                alt: 'Folded sage, cream, and charcoal crewneck sweatshirts with white sneakers',
                                ctaHref: '/shop?search=shirt',
                                ctaLabel: 'Shop Clothing',
                                isLight: true,
                                naturalFit: true,
                                containerClass: 'bg-gradient-to-b from-[#d2ccc0] via-[#cfc8bb] to-[#d6cbb8] border-stone-300/80',
                                fadeMask: 'linear-gradient(to right, transparent 0%, black 34%)',
                            },
                            {
                                id: 'shop-workspace',
                                badge: 'Workspace & Home',
                                title: '4K Displays & Modern Desk Gear',
                                subtitle: 'Ultra-sharp monitors, minimalist lamps, and desk essentials ready for fast dispatch.',
                                image: assets.shop_banner_workspace,
                                alt: 'Modern oak desk with 4K monitor, matte-black lamp, and wireless keyboard',
                                ctaHref: '/shop?search=monitor',
                                ctaLabel: 'Explore Desk Gear',
                                isLight: true,
                                naturalFit: true,
                                containerClass: 'bg-gradient-to-b from-[#e0dbd1] to-[#d8d2c7] border-stone-300/70',
                                fadeMask: 'linear-gradient(to right, transparent 0%, black 34%)',
                            },
                        ]}
                    />
                )}

                {/* Top Search & Sort Bar */}
                <div className="sticky top-[68px] z-20 flex flex-col lg:flex-row lg:items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white/90 backdrop-blur-md px-4 py-3.5 shadow-xs mb-6">
                    <div>
                        <h1
                            onClick={clearFilters}
                            className="text-xl sm:text-2xl text-slate-500 flex items-center gap-2 cursor-pointer font-normal"
                        >
                            {(search || categoryParam) && <MoveLeftIcon size={20} />}
                            {categoryParam ? (
                                <>Category: <span className="text-slate-900 font-bold">{categoryParam}</span></>
                            ) : search ? (
                                <>Results for <span className="text-slate-900 font-bold">"{search}"</span></>
                            ) : (
                                <>All <span className="text-slate-900 font-bold">Products</span></>
                            )}
                        </h1>
                        <p className="text-xs text-slate-400 mt-0.5" suppressHydrationWarning>
                            Showing {displayedProducts.length} product{displayedProducts.length === 1 ? '' : 's'}
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                        <button
                            type="button"
                            onClick={() => setMobileFiltersOpen(true)}
                            className="lg:hidden inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-slate-200 bg-white text-xs font-semibold text-slate-700 cursor-pointer"
                        >
                            <Filter size={14} /> Filters
                        </button>

                        <form
                            onSubmit={handleShopSearch}
                            className="flex items-center w-full sm:w-64 focus-within:sm:w-96 bg-white border border-slate-200 focus-within:border-emerald-500 focus-within:ring-4 focus-within:ring-emerald-500/10 rounded-full pl-4 pr-1.5 py-1.5 shadow-2xs transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                        >
                            <Search size={16} className="text-slate-400 shrink-0 mr-2.5" />
                            <input
                                type="text"
                                value={searchInput}
                                onChange={(e) => setSearchInput(e.target.value)}
                                placeholder="Search products..."
                                className="w-full bg-transparent text-sm text-slate-700 placeholder:text-slate-400 outline-none"
                            />
                            {searchInput && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setSearchInput('')
                                        if (search) updateFilters({ search: '' })
                                    }}
                                    className="p-1.5 text-slate-400 hover:text-slate-600 rounded-full motion-press cursor-pointer mr-1"
                                >
                                    <CrossfadeIcon iconKey="clear-shop"><X size={14} /></CrossfadeIcon>
                                </button>
                            )}
                            <MagneticButton
                                type="submit"
                                className="px-4 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer shrink-0"
                            >
                                Search
                            </MagneticButton>
                        </form>

                        {/* Sort Selector & Grid Density */}
                        <div className="flex items-center gap-2">
                            <span className="text-xs text-slate-500 font-medium hidden sm:inline">Sort by:</span>
                            <CustomSelect
                                variant="pill"
                                value={sortBy}
                                onChange={(val) => setSortBy(val)}
                                options={[
                                    { value: 'featured', label: 'Featured' },
                                    { value: 'popularity', label: 'Most Popular' },
                                    { value: 'bestselling', label: 'Best Selling' },
                                    { value: 'price_asc', label: 'Price: Low to High' },
                                    { value: 'price_desc', label: 'Price: High to Low' },
                                    { value: 'rating_desc', label: 'Avg. Customer Review' },
                                    { value: 'discount_desc', label: 'Discount: High to Low' },
                                    { value: 'newest', label: 'Newest Arrivals' },
                                ]}
                            />
                            <div className="hidden xl:flex items-center bg-slate-100 p-0.5 rounded-full border border-slate-200/70">
                                <button
                                    type="button"
                                    onClick={() => setGridDensity('comfort')}
                                    title="Comfortable 4-column grid"
                                    className={`p-1.5 rounded-full transition cursor-pointer ${gridDensity === 'comfort' ? 'bg-white text-emerald-700 shadow-2xs' : 'text-slate-400 hover:text-slate-700'}`}
                                >
                                    <LayoutGrid size={14} />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setGridDensity('compact')}
                                    title="Compact 5-column grid"
                                    className={`p-1.5 rounded-full transition cursor-pointer ${gridDensity === 'compact' ? 'bg-white text-emerald-700 shadow-2xs' : 'text-slate-400 hover:text-slate-700'}`}
                                >
                                    <Grid3x3 size={14} />
                                </button>
                            </div>
                        </div>
                    </div>
                </div>

                {/* 1-Click Parent & Child Category Strip */}
                {categoryTree.length > 1 && (
                    <div className="space-y-2">
                        <div className="overflow-x-auto no-scrollbar pb-0.5">
                            <TapPillGlide
                                activeId={activeParentNode ? activeParentNode.name : (categoryParam || 'All')}
                                onChange={(catName) => {
                                    const matched = categoryTree.find((p) => p.name.toLowerCase() === String(catName).toLowerCase())
                                    handleSelectCategory(matched?.name || 'All', matched?.id || null)
                                }}
                                className="bg-slate-100/90 p-1 rounded-full border border-slate-200/70 gap-0.5"
                                pillClassName="bg-slate-900 shadow-xs rounded-full"
                                activeTextClass="text-white font-bold"
                                inactiveTextClass="text-slate-600 hover:text-slate-900 font-semibold"
                                itemClassName="px-3.5 py-1.5 rounded-full text-xs whitespace-nowrap cursor-pointer"
                                items={categoryTree.slice(0, 12).map((parent) => ({
                                    id: parent.name,
                                    label: parent.name,
                                    badge: parent.children?.length > 0 ? parent.children.length : null,
                                }))}
                            />
                        </div>

                        {activeParentNode && activeParentNode.children?.length > 0 && (
                            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pl-1">
                                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider shrink-0">
                                    {activeParentNode.name}:
                                </span>
                                <TapPillGlide
                                    activeId={categoryParam || activeParentNode.name}
                                    onChange={(subName) => {
                                        if (subName === activeParentNode.name) {
                                            handleSelectCategory(activeParentNode.name, activeParentNode.id)
                                            return
                                        }
                                        const matchedChild = activeParentNode.children.find((c) => c.name.toLowerCase() === String(subName).toLowerCase())
                                        if (matchedChild) handleSelectCategory(matchedChild.name, matchedChild.id)
                                    }}
                                    className="bg-emerald-50/80 p-1 rounded-full border border-emerald-200/70 gap-0.5"
                                    pillClassName="bg-emerald-600 shadow-2xs rounded-full"
                                    activeTextClass="text-white font-bold"
                                    inactiveTextClass="text-emerald-800 hover:text-emerald-950 font-semibold"
                                    itemClassName="px-3 py-1 rounded-full text-[11px] whitespace-nowrap cursor-pointer"
                                    items={[
                                        { id: activeParentNode.name, label: `All ${activeParentNode.name}` },
                                        ...activeParentNode.children.map((ch) => ({ id: ch.name, label: ch.name })),
                                    ]}
                                />
                            </div>
                        )}
                    </div>
                )}

                {/* Active Filter Chips */}
                {hasActiveFilters && (
                    <div className="flex flex-wrap items-center gap-2 py-3 border-b border-slate-100 text-xs">
                        {categoryParam && (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-slate-900 text-white rounded-full font-medium">
                                Category: {categoryParam}
                                <button onClick={() => updateFilters({ category: '', categoryId: '' })} className="hover:text-rose-300 cursor-pointer"><X size={12} /></button>
                            </span>
                        )}
                        {search && (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-slate-900 text-white rounded-full font-medium">
                                "{search}"
                                <button onClick={() => updateFilters({ search: '' })} className="hover:text-rose-300 cursor-pointer"><X size={12} /></button>
                            </span>
                        )}
                        {(minPrice !== '' || maxPrice !== '') && (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-100 text-emerald-800 rounded-full font-semibold">
                                Price: {minPrice || '0'} – {maxPrice || '∞'}
                                <button onClick={() => { setMinPrice(''); setMaxPrice(''); setPriceInputMin(''); setPriceInputMax('') }} className="hover:text-rose-600 cursor-pointer"><X size={12} /></button>
                            </span>
                        )}
                        {minRating > 0 && (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-100 text-amber-800 rounded-full font-semibold">
                                {minRating}★ &amp; Up
                                <button onClick={() => setMinRating(0)} className="hover:text-rose-600 cursor-pointer"><X size={12} /></button>
                            </span>
                        )}
                        {minDiscount > 0 && (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-rose-100 text-rose-800 rounded-full font-semibold">
                                {minDiscount}%+ Off
                                <button onClick={() => setMinDiscount(0)} className="hover:text-rose-600 cursor-pointer"><X size={12} /></button>
                            </span>
                        )}
                        {exchangeOnly && (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-100 text-emerald-800 rounded-full font-semibold">
                                Exchange Eligible
                                <button onClick={() => setExchangeOnly(false)} className="hover:text-rose-600 cursor-pointer"><X size={12} /></button>
                            </span>
                        )}
                        {statusParam && (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-indigo-100 text-indigo-800 rounded-full font-semibold">
                                {statusParam.replace('_', ' ')}
                                <button onClick={() => updateFilters({ status: '' })} className="hover:text-rose-600 cursor-pointer"><X size={12} /></button>
                            </span>
                        )}
                        {storeIdParam && (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-slate-200 text-slate-800 rounded-full font-semibold">
                                Store: {stores.find(s => s.id === storeIdParam)?.name || storeIdParam.slice(0, 8)}
                                <button onClick={() => updateFilters({ storeId: '' })} className="hover:text-rose-600 cursor-pointer"><X size={12} /></button>
                            </span>
                        )}
                        <button onClick={clearFilters} className="text-slate-500 hover:text-slate-800 underline ml-1 cursor-pointer">
                            Clear all
                        </button>
                    </div>
                )}

                {/* Main Content: Left Sidebar + Product Grid */}
                <div className="flex gap-8 pt-6 mb-24 items-start">
                    {/* Desktop Filter Sidebar (Independent Scrollbar) */}
                    <aside className="hidden lg:block w-72 shrink-0 bg-white rounded-2xl border border-slate-200/90 p-5 sticky top-[148px] max-h-[calc(100vh-168px)] overflow-y-auto custom-scrollbar shadow-xs">
                        {filterSidebarContent}
                    </aside>

                    {/* Product Grid */}
                    <div className="flex-1 min-w-0">
                        <SkeletonHandoff
                            loading={isLoading && displayedProducts.length === 0}
                            skeleton={<DynamicLoader preset="shop" variant="grid" count={8} />}
                        >
                            {displayedProducts.length > 0 ? (
                                <StageFocusGroup className={`grid gap-4 sm:gap-5 ${
                                    gridDensity === 'compact'
                                        ? 'grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5'
                                        : 'grid-cols-2 md:grid-cols-3 xl:grid-cols-4'
                                }`}>
                                    {displayedProducts.map((product) => <ProductCard key={product.id} product={product} />)}
                                </StageFocusGroup>
                            ) : (
                                <RevealMask className="py-16 text-center space-y-3 w-full bg-white rounded-2xl border border-slate-200">
                                    <p className="text-slate-600 font-semibold">
                                        No products match your selected filters.
                                    </p>
                                    <p className="text-xs text-slate-400 max-w-sm mx-auto">
                                        Try adjusting your price range, rating, or clearing some filters to see more results.
                                    </p>
                                    <div className="pt-2">
                                        <MagneticButton
                                            onClick={clearFilters}
                                            className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-full text-xs font-semibold cursor-pointer"
                                        >
                                            Reset All Filters
                                        </MagneticButton>
                                    </div>
                                </RevealMask>
                            )}
                        </SkeletonHandoff>
                    </div>
                </div>
            </div>

            {/* Mobile Filter Drawer */}
            {mobileFiltersOpen && (
                <div className="fixed inset-0 z-50 lg:hidden flex">
                    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs" onClick={() => setMobileFiltersOpen(false)} />
                    <div className="relative bg-white w-80 max-w-[85vw] h-full overflow-y-auto p-5 z-10 shadow-2xl">
                        <div className="flex items-center justify-between mb-4">
                            <span className="font-bold text-slate-900">Filter Products</span>
                            <button onClick={() => setMobileFiltersOpen(false)} className="p-1 text-slate-500 hover:text-slate-800">
                                <X size={18} />
                            </button>
                        </div>
                        {filterSidebarContent}
                    </div>
                </div>
            )}
        </div>
    )
}

export default function Shop() {
    return (
        <Suspense fallback={<div className="max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8 py-8"><DynamicLoader preset="shop" variant="grid" count={8} /></div>}>
            <ShopContent />
        </Suspense>
    )
}
