'use client'
import { Search, ShoppingCart, LayoutDashboard, ShieldCheck, User as UserIcon, LogOut, Truck, Package, X, ArrowRight, Loader2, Clock, Trash2, Sun, Moon, SlidersHorizontal, ChevronDown, Briefcase, Settings, Globe } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { useRouter, usePathname } from "next/navigation";
import { useState, useEffect, useRef, useMemo } from "react";
import { useDispatch, useSelector } from "react-redux";
import { logout } from "@/lib/features/auth/authSlice";
import { graphqlRequest, invalidateGraphqlCache } from "@/lib/apiClient";
import { LOGOUT_MUTATION } from "@/lib/graphql/auth";
import {
    SEARCH_PRODUCTS_QUERY,
} from "@/lib/graphql/product";
import {
    DEFAULT_RECENT_SEARCH_LIMIT,
    normalizeSearchQuery,
    clearSearchSessionId,
    fetchRecentSearches,
    recordRecentSearch,
    deleteRecentSearch,
    clearMyRecentSearches,
} from "@/lib/recentSearches";
import { useCurrency } from "@/lib/features/currency/useCurrency";
import CurrencySelector from "./CurrencySelector";
import NotificationBell from "./NotificationBell";
import { promptLoginModal } from "./AuthModalContext";
import { CrossfadeIcon, MagneticButton, OriginAwareMenu, TapPillGlide } from "./motion";
import { useUICustomization } from "./UICustomizationContext";

const SEARCH_CACHE_TTL_MS = 45 * 1000
const SEARCH_LISTBOX_ID = "navbar-search-listbox"

function mergeSuggestions(backendResults, localResults, limit = 6) {
    const seen = new Set()
    return [...backendResults, ...localResults]
        .filter((product) => {
            const id = String(product.id)
            if (seen.has(id)) return false
            seen.add(id)
            return true
        })
        .slice(0, limit)
}

const Navbar = () => {

    const router = useRouter()
    const pathname = usePathname()
    const isShopPage = pathname === '/shop'
    const dispatch = useDispatch()
    const { formatPrice, code: currencyCode, setCurrency, allCurrencies } = useCurrency()
    const { isDark, toggleTheme, setIsCustomizerOpen } = useUICustomization()
    const [searchTerm, setSearchTerm] = useState("")
    const [showSuggestions, setShowSuggestions] = useState(false)
    const [remoteSuggestions, setRemoteSuggestions] = useState([])
    const [searchingRemote, setSearchingRemote] = useState(false)
    const [recentSearches, setRecentSearches] = useState([])
    const [activeIndex, setActiveIndex] = useState(-1)
    const [searchFocused, setSearchFocused] = useState(false)
    const [workspaceOpen, setWorkspaceOpen] = useState(false)
    const [profileOpen, setProfileOpen] = useState(false)
    const searchContainerRef = useRef(null)
    const workspaceRef = useRef(null)
    const profileRef = useRef(null)
    const searchCacheRef = useRef(new Map())
    const latestRequestIdRef = useRef(0)
    const abortControllerRef = useRef(null)

    const catalogProducts = useSelector(state => state.product.list || [])
    const cartCount = useSelector(state => state.cart.total)
    const { user, isAuthenticated } = useSelector(state => state.auth)

    const authorizedWorkspaces = useMemo(() => {
        if (!isAuthenticated || !user) return []
        const roles = new Set([
            ...(user.role ? [String(user.role).toUpperCase()] : []),
            ...(Array.isArray(user.roles) ? user.roles.map((r) => String(r).toUpperCase()) : []),
        ])
        const list = []
        if (roles.has('MERCHANT')) {
            list.push({
                id: 'merchant',
                label: 'Merchant Dashboard',
                description: 'Manage products, orders and sales',
                href: '/store',
                icon: LayoutDashboard,
            })
        }
        if (roles.has('DELIVERY_PARTNER')) {
            list.push({
                id: 'delivery',
                label: 'Delivery Dashboard',
                description: 'Manage deliveries and assigned orders',
                href: '/delivery',
                icon: Truck,
            })
        }
        if (roles.has('ADMIN')) {
            list.push({
                id: 'admin',
                label: 'Admin Console',
                description: 'Platform governance and moderation',
                href: process.env.NEXT_PUBLIC_ADMIN_URL || 'http://localhost:3001',
                external: true,
                icon: ShieldCheck,
            })
        }
        return list
    }, [isAuthenticated, user])

    useEffect(() => {
        const handleOutsideDropdown = (e) => {
            if (workspaceRef.current && !workspaceRef.current.contains(e.target)) {
                setWorkspaceOpen(false)
            }
            if (profileRef.current && !profileRef.current.contains(e.target)) {
                setProfileOpen(false)
            }
        }
        document.addEventListener('mousedown', handleOutsideDropdown)
        return () => document.removeEventListener('mousedown', handleOutsideDropdown)
    }, [])

    // Instant local preview matches from Redux catalog
    const localSuggestions = useMemo(() => {
        const q = searchTerm.trim().toLowerCase()
        if (!q) return []
        return catalogProducts
            .filter((p) => {
                const name = (p.name || "").toLowerCase()
                const desc = (p.description || "").toLowerCase()
                return name.includes(q) || desc.includes(q)
            })
            .slice(0, 6)
    }, [searchTerm, catalogProducts])

    const wasAuthenticatedRef = useRef(false)
    const guestSearchesRef = useRef([])
    const loadedSearchKeyRef = useRef(null)

    // Lazy-load recent search history only when the user focuses the search bar
    useEffect(() => {
        if (typeof window === 'undefined' || !searchFocused) return
        const loadKey = isAuthenticated ? `auth:${user?.id || '1'}` : 'guest'
        if (loadedSearchKeyRef.current === loadKey) return
        let cancelled = false

        const loadHistory = async () => {
            try {
                if (isAuthenticated) {
                    const justLoggedIn = !wasAuthenticatedRef.current
                    wasAuthenticatedRef.current = true
                    if (justLoggedIn && guestSearchesRef.current.length > 0) {
                        const toMigrate = [...guestSearchesRef.current].reverse()
                        guestSearchesRef.current = []
                        for (const item of toMigrate) {
                            await recordRecentSearch({ query: item.searchQuery, isAuthenticated: true }).catch(() => null)
                        }
                        clearSearchSessionId()
                    }
                    const list = await fetchRecentSearches({ isAuthenticated: true, limit: DEFAULT_RECENT_SEARCH_LIMIT })
                    if (!cancelled) {
                        loadedSearchKeyRef.current = loadKey
                        setRecentSearches(list)
                    }
                } else {
                    if (wasAuthenticatedRef.current) {
                        wasAuthenticatedRef.current = false
                        setRecentSearches([])
                    }
                    // Only query guest recent searches if this browser already has a search session
                    const existingGuestSid = localStorage.getItem('gocart_search_session_id')
                    if (!existingGuestSid) {
                        guestSearchesRef.current = []
                        loadedSearchKeyRef.current = loadKey
                        if (!cancelled) setRecentSearches([])
                        return
                    }
                    const list = await fetchRecentSearches({ isAuthenticated: false, limit: DEFAULT_RECENT_SEARCH_LIMIT })
                    if (!cancelled) {
                        loadedSearchKeyRef.current = loadKey
                        guestSearchesRef.current = list
                        setRecentSearches(list)
                    }
                }
            } catch {
                if (!cancelled) setRecentSearches([])
            }
        }

        loadHistory()
        return () => { cancelled = true }
    }, [searchFocused, isAuthenticated, user?.id])

    // Live backend search autofill (debounced + cached)
    useEffect(() => {
        const q = searchTerm.trim()
        if (q.length < 2) {
            setRemoteSuggestions([])
            setSearchingRemote(false)
            return
        }

        const cacheKey = q.toLowerCase()
        const cached = searchCacheRef.current.get(cacheKey)
        if (cached && Date.now() - cached.ts < SEARCH_CACHE_TTL_MS) {
            setRemoteSuggestions(cached.results)
            setSearchingRemote(false)
            return
        }

        const reqId = ++latestRequestIdRef.current
        setSearchingRemote(true)

        const timer = setTimeout(() => {
            graphqlRequest(SEARCH_PRODUCTS_QUERY, {
                query: q,
                filter: { limit: 6 },
            })
                .then((res) => {
                    if (reqId !== latestRequestIdRef.current) return
                    const list = (res?.searchProducts?.products || []).filter((p) => !p.deletedAt).slice(0, 6)
                    searchCacheRef.current.set(cacheKey, { ts: Date.now(), results: list })
                    setRemoteSuggestions(list)
                })
                .catch(() => {
                    if (reqId === latestRequestIdRef.current) {
                        setRemoteSuggestions([])
                    }
                })
                .finally(() => {
                    if (reqId === latestRequestIdRef.current) {
                        setSearchingRemote(false)
                    }
                })
        }, 250)

        return () => clearTimeout(timer)
    }, [searchTerm])

    // Prioritize backend-ranked results, then deduplicated local preview matches
    const suggestions = useMemo(
        () => mergeSuggestions(remoteSuggestions, localSuggestions, 6),
        [remoteSuggestions, localSuggestions]
    )

    useEffect(() => {
        const handleClickOutside = (e) => {
            if (searchContainerRef.current && !searchContainerRef.current.contains(e.target)) {
                setShowSuggestions(false)
            }
        }
        document.addEventListener("mousedown", handleClickOutside)
        return () => document.removeEventListener("mousedown", handleClickOutside)
    }, [])

    const persistAndRecordSearch = (rawQuery) => {
        const q = normalizeSearchQuery(rawQuery)
        if (!q) return ''
        recordRecentSearch({ query: q, isAuthenticated })
            .then((saved) => {
                if (saved) {
                    setRecentSearches((prev) => {
                        const next = [
                            saved,
                            ...prev.filter((r) => r.id !== saved.id && (r.searchQuery || '').toLowerCase() !== (saved.searchQuery || '').toLowerCase()),
                        ].slice(0, DEFAULT_RECENT_SEARCH_LIMIT)
                        if (!isAuthenticated) guestSearchesRef.current = next
                        return next
                    })
                }
            })
            .catch(() => {})
        return q
    }

    const handleSearch = (e) => {
        e.preventDefault()
        if (activeIndex >= 0 && suggestions[activeIndex]) {
            const picked = suggestions[activeIndex]
            setShowSuggestions(false)
            setActiveIndex(-1)
            router.push(`/product/${picked.id}`)
            return
        }
        const q = persistAndRecordSearch(searchTerm)
        setShowSuggestions(false)
        router.push(q ? `/shop?search=${encodeURIComponent(q)}` : '/shop')
    }

    const handleDeleteRecentSearch = async (id, e) => {
        e.stopPropagation()
        e.preventDefault()
        setRecentSearches((prev) => prev.filter((r) => r.id !== id))
        deleteRecentSearch({ id, isAuthenticated }).catch(() => {})
    }

    const handleClearRecentSearches = async () => {
        setRecentSearches([])
        clearMyRecentSearches({ isAuthenticated }).catch(() => {})
    }

    const handleSearchKeyDown = (e) => {
        if (!showSuggestions || suggestions.length === 0) return
        if (e.key === "ArrowDown") {
            e.preventDefault()
            setActiveIndex((prev) => (prev + 1) % suggestions.length)
        } else if (e.key === "ArrowUp") {
            e.preventDefault()
            setActiveIndex((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1))
        } else if (e.key === "Escape") {
            setShowSuggestions(false)
            setActiveIndex(-1)
        }
    }

    // Compute user-friendly display name (prioritize real firstName/lastName)
    const displayName = (user?.firstName || user?.lastName)
        ? `${user.firstName || ''} ${user.lastName || ''}`.trim()
        : (user?.name && !user.name.includes('@') && user.name !== user?.email?.split('@')[0])
        ? user.name
        : user?.username || user?.name || user?.email?.split('@')[0] || 'User'

    const handleLogout = async () => {
        try {
            await Promise.allSettled([
                Promise.race([
                    graphqlRequest(LOGOUT_MUTATION).catch(() => null),
                    new Promise((resolve) => setTimeout(resolve, 400)),
                ]),
                fetch('/api/auth/logout', { method: 'POST', credentials: 'include', keepalive: true }).catch(() => null),
            ])
        } finally {
            invalidateGraphqlCache()
            window.location.replace('/')
        }
    }

    return (
        <nav className="relative bg-[#FAF8F4] dark:bg-[#171716]">
            <div className="max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex items-center justify-between gap-4 py-3.5">

                    <Link href="/" className="relative text-2xl sm:text-3xl font-semibold tracking-tight text-[#1C1B19] dark:text-[#F0EEE9] shrink-0">
                        go cart<span className="text-[#9A7D52] dark:text-[#B49A70]">.</span>
                    </Link>

                    {/* Desktop Search Bar with Search Expand + Origin-Aware Suggestions */}
                    {!isShopPage && (
                    <div
                        ref={searchContainerRef}
                        className={`hidden md:block flex-1 mx-3 relative transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                            searchFocused || showSuggestions ? 'max-w-md' : 'max-w-xs lg:max-w-sm'
                        }`}
                    >
                        <form
                            onSubmit={handleSearch}
                            className={`flex items-center w-full border rounded-lg pl-3.5 pr-1.5 py-1.5 transition-all duration-200 ${
                                searchFocused || showSuggestions
                                    ? 'bg-white dark:bg-[#22211F] border-[#9A7D52] dark:border-[#B49A70] ring-2 ring-[#B49A70]/15'
                                    : 'bg-[#F3F0EA] dark:bg-[#22211F] hover:bg-white dark:hover:bg-[#2C2A26] border-[#E4DFD6] dark:border-[#393630]'
                            }`}
                        >
                            <CrossfadeIcon iconKey={searchingRemote ? 'spin' : 'search'} className="mr-2.5 shrink-0">
                                {searchingRemote ? (
                                    <Loader2 size={15} className="animate-spin text-[#9A7D52] dark:text-[#B49A70]" />
                                ) : (
                                    <Search size={15} className={`transition-colors ${searchFocused ? 'text-[#9A7D52] dark:text-[#B49A70]' : 'text-[#66625B] dark:text-[#B8B4AB]'}`} />
                                )}
                            </CrossfadeIcon>
                            <input
                                type="text"
                                role="combobox"
                                aria-label="Search products"
                                aria-autocomplete="list"
                                aria-expanded={Boolean(showSuggestions && (searchTerm.trim() || recentSearches.length > 0))}
                                aria-controls={SEARCH_LISTBOX_ID}
                                aria-activedescendant={
                                    showSuggestions && activeIndex >= 0 && suggestions[activeIndex]
                                        ? `navbar-search-option-${activeIndex}`
                                        : undefined
                                }
                                value={searchTerm}
                                onFocus={() => {
                                    setSearchFocused(true)
                                    if (!searchTerm.trim() && recentSearches.length === 0) {
                                        fetchRecentSearches({
                                            isAuthenticated,
                                            limit: DEFAULT_RECENT_SEARCH_LIMIT,
                                        }).then((list) => {
                                            if (list.length > 0) {
                                                if (!isAuthenticated) guestSearchesRef.current = list
                                                setRecentSearches(list)
                                                setShowSuggestions(true)
                                            }
                                        }).catch(() => {})
                                    }
                                    if (searchTerm.trim() || recentSearches.length > 0) {
                                        setShowSuggestions(true)
                                    }
                                }}
                                onBlur={() => setSearchFocused(false)}
                                onChange={(e) => {
                                    const val = e.target.value
                                    setSearchTerm(val)
                                    setShowSuggestions(Boolean(val.trim()) || recentSearches.length > 0)
                                    setActiveIndex(-1)
                                }}
                                onKeyDown={handleSearchKeyDown}
                                placeholder="Search gadgets, audio, watches, brands..."
                                className="w-full bg-transparent text-sm text-slate-700 placeholder:text-slate-400 outline-none"
                            />
                            {searchTerm && (
                                <button
                                    type="button"
                                    aria-label="Clear search"
                                    onClick={() => {
                                        setSearchTerm("")
                                        setRemoteSuggestions([])
                                        setShowSuggestions(false)
                                        setActiveIndex(-1)
                                    }}
                                    className="p-1.5 text-slate-400 hover:text-slate-600 rounded-full motion-press cursor-pointer mr-1"
                                    title="Clear search"
                                >
                                    <CrossfadeIcon iconKey="clear">
                                        <X size={14} />
                                    </CrossfadeIcon>
                                </button>
                            )}
                            <MagneticButton
                                type="submit"
                                className="px-4 py-1.5 rounded-md bg-[#1C1B19] hover:bg-[#33312D] dark:bg-[#B49A70] dark:hover:bg-[#c4aa80] text-[#FAF8F4] dark:text-[#171716] text-xs font-semibold cursor-pointer shrink-0 transition-colors"
                            >
                                Search
                            </MagneticButton>
                        </form>

                        <OriginAwareMenu
                            open={Boolean(showSuggestions && !searchTerm.trim() && recentSearches.length > 0)}
                            onClose={() => setShowSuggestions(false)}
                            origin="top"
                            className="absolute left-0 right-0 mt-2 bg-white rounded-2xl shadow-xl border border-slate-200/90 z-50 overflow-hidden"
                        >
                                <div className="flex items-center justify-between px-4 py-2.5 bg-slate-50 border-b border-slate-100">
                                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                                        <Clock size={12} /> Recent Searches
                                    </span>
                                    <button
                                        type="button"
                                        onClick={handleClearRecentSearches}
                                        className="text-[11px] font-semibold text-rose-600 hover:underline flex items-center gap-1 cursor-pointer"
                                    >
                                        <Trash2 size={11} /> Clear all
                                    </button>
                                </div>
                                <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto">
                                    {recentSearches.map((item) => (
                                        <div
                                            key={item.id}
                                            className="flex items-center justify-between gap-2 px-4 py-2.5 hover:bg-slate-50 transition text-xs"
                                        >
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setSearchTerm(item.searchQuery)
                                                    setShowSuggestions(false)
                                                    persistAndRecordSearch(item.searchQuery)
                                                    router.push(`/shop?search=${encodeURIComponent(item.searchQuery)}`)
                                                }}
                                                className="flex items-center gap-2.5 flex-1 text-left text-slate-700 font-medium cursor-pointer truncate"
                                            >
                                                <Clock size={13} className="text-slate-400 shrink-0" />
                                                <span className="truncate">{item.searchQuery}</span>
                                            </button>
                                            <button
                                                type="button"
                                                onClick={(e) => handleDeleteRecentSearch(item.id, e)}
                                                aria-label={`Remove ${item.searchQuery}`}
                                                className="p-1 text-slate-400 hover:text-rose-600 rounded-md cursor-pointer"
                                            >
                                                <X size={13} />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                        </OriginAwareMenu>

                        <OriginAwareMenu
                            open={Boolean(showSuggestions && searchTerm.trim())}
                            onClose={() => setShowSuggestions(false)}
                            origin="top"
                            className="absolute left-0 right-0 mt-2 bg-white rounded-2xl shadow-xl border border-slate-200/90 z-50 overflow-hidden"
                        >
                            <div
                                id={SEARCH_LISTBOX_ID}
                                role="listbox"
                                aria-label="Product search suggestions"
                            >
                                {searchingRemote && suggestions.length === 0 ? (
                                    <div className="px-4 py-5 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
                                        <Loader2 size={14} className="animate-spin text-emerald-600" />
                                        <span>Searching…</span>
                                    </div>
                                ) : suggestions.length > 0 ? (
                                    <>
                                        <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
                                            {suggestions.map((item, idx) => {
                                                const thumb = (Array.isArray(item.images) && item.images[0]) || item.imageUrl || "/favicon.ico"
                                                const isActive = idx === activeIndex
                                                return (
                                                    <Link
                                                        key={item.id}
                                                        id={`navbar-search-option-${idx}`}
                                                        role="option"
                                                        aria-selected={isActive}
                                                        href={`/product/${item.id}`}
                                                        onClick={() => setShowSuggestions(false)}
                                                        className={`flex items-center justify-between gap-3 px-4 py-2.5 text-xs transition ${
                                                            isActive ? "bg-emerald-50" : "hover:bg-slate-50"
                                                        }`}
                                                    >
                                                        <div className="flex items-center gap-3 min-w-0">
                                                            <div className="size-9 rounded-lg bg-slate-100 border border-slate-200/70 p-1 shrink-0 flex items-center justify-center overflow-hidden">
                                                                <Image
                                                                    src={thumb}
                                                                    alt={item.name}
                                                                    width={36}
                                                                    height={36}
                                                                    unoptimized
                                                                    className="w-full h-full object-contain"
                                                                />
                                                            </div>
                                                            <div className="min-w-0">
                                                                <p className="font-semibold text-slate-800 truncate">{item.name}</p>
                                                                <p className="text-[11px] text-slate-400 truncate">
                                                                    {item.sku ? `SKU: ${item.sku}` : "Product"}
                                                                </p>
                                                            </div>
                                                        </div>
                                                        <span className="font-bold text-emerald-700 shrink-0">
                                                            {formatPrice(item.price || 0)}
                                                        </span>
                                                    </Link>
                                                )
                                            })}
                                        </div>
                                        <Link
                                            href={`/shop?search=${encodeURIComponent(searchTerm.trim())}`}
                                            onClick={() => setShowSuggestions(false)}
                                            className="flex items-center justify-center gap-1.5 px-4 py-2.5 bg-slate-50 border-t border-slate-100 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 transition"
                                        >
                                            <span>See all results for "{searchTerm.trim()}"</span>
                                            <ArrowRight size={13} />
                                        </Link>
                                    </>
                                ) : (
                                    <div className="px-4 py-5 text-center text-xs text-slate-400">
                                        No products found.
                                    </div>
                                )}
                            </div>
                        </OriginAwareMenu>
                    </div>
                    )}

                    {/* Mobile Navigation Icons (Fitts's Law: >=40px tap targets) */}
                    <div className="flex sm:hidden items-center gap-1 text-slate-600 dark:text-slate-300">
                        <button
                            type="button"
                            onClick={(e) => toggleTheme(e)}
                            aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
                            title={isDark ? "Light mode" : "Dark mode"}
                            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-emerald-600 motion-press cursor-pointer"
                        >
                            {isDark ? (
                                <Sun key="sun-mobile" size={18} className="theme-icon-rotate" />
                            ) : (
                                <Moon key="moon-mobile" size={18} className="theme-icon-rotate" />
                            )}
                        </button>
                        <button
                            type="button"
                            onClick={() => setIsCustomizerOpen(true)}
                            aria-label="Customize UI sections and theme"
                            title="Customize UI"
                            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-emerald-600 motion-press cursor-pointer"
                        >
                            <SlidersHorizontal size={18} />
                        </button>
                        <NotificationBell />
                        <Link href="/orders" className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full hover:bg-slate-100 hover:text-green-600 motion-press" title="My Orders">
                            <Package size={20} />
                        </Link>
                        <Link href="/cart" className="relative min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full hover:bg-slate-100 hover:text-green-600 motion-press" title="Cart">
                            <ShoppingCart size={20} />
                            {cartCount > 0 && (
                                <span className="absolute top-1 right-1 text-[9px] text-white bg-green-600 size-4 rounded-full flex items-center justify-center font-bold motion-pulse-confirm">
                                    {cartCount}
                                </span>
                            )}
                        </Link>
                        {isAuthenticated ? (
                            <Link href="/profile" className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full hover:bg-slate-100 hover:text-green-600 motion-press" title="My Profile">
                                <UserIcon size={20} />
                            </Link>
                        ) : (
                            <MagneticButton
                                type="button"
                                onClick={() => promptLoginModal('Sign in to your account')}
                                className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-full text-xs font-semibold"
                            >
                                Login
                            </MagneticButton>
                        )}
                    </div>

                    <div className="hidden sm:flex items-center gap-3 lg:gap-4 text-[#66625B] dark:text-[#B8B4AB]">
                        <TapPillGlide
                            activeId={
                                pathname === '/' ? 'home' :
                                pathname.startsWith('/shop') ? 'shop' :
                                pathname.startsWith('/orders') ? 'orders' :
                                pathname.startsWith('/cart') ? 'cart' : ''
                            }
                            onChange={(id) => {
                                const routes = { home: '/', shop: '/shop', orders: '/orders', cart: '/cart' }
                                if (routes[id]) router.push(routes[id])
                            }}
                            className="bg-[#F3F0EA] dark:bg-[#22211F] p-1 rounded-lg border border-[#E4DFD6] dark:border-[#393630]"
                            pillClassName="bg-white dark:bg-[#2C2A26] border border-[#E4DFD6] dark:border-[#393630]"
                            activeTextClass="text-[#1C1B19] dark:text-[#F0EEE9] font-semibold"
                            inactiveTextClass="text-[#66625B] dark:text-[#B8B4AB] hover:text-[#1C1B19] dark:hover:text-[#F0EEE9] font-medium"
                            itemClassName="px-3 py-1.5 text-xs rounded-md cursor-pointer"
                            items={[
                                { id: 'home', label: 'Home' },
                                { id: 'shop', label: 'Shop' },
                                { id: 'orders', label: 'Orders', icon: <Package size={14} /> },
                                {
                                    id: 'cart',
                                    label: 'Bag',
                                    icon: <ShoppingCart size={14} />,
                                    badge: cartCount > 0 ? cartCount : null,
                                },
                            ]}
                        />

                        {authorizedWorkspaces.length > 0 && (
                            <div ref={workspaceRef} className="relative">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setWorkspaceOpen((o) => !o)
                                        setProfileOpen(false)
                                    }}
                                    aria-expanded={workspaceOpen}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E4DFD6] dark:border-[#393630] bg-transparent hover:bg-[#F3F0EA] dark:hover:bg-[#22211F] text-xs font-medium text-[#1C1B19] dark:text-[#F0EEE9] transition-colors cursor-pointer"
                                >
                                    <Briefcase size={14} className="text-[#9A7D52] dark:text-[#B49A70]" />
                                    <span>Workspace</span>
                                    <ChevronDown
                                        size={13}
                                        className={`text-[#66625B] dark:text-[#B8B4AB] transition-transform duration-200 ${workspaceOpen ? 'rotate-180' : ''}`}
                                    />
                                </button>

                                <OriginAwareMenu
                                    open={workspaceOpen}
                                    onClose={() => setWorkspaceOpen(false)}
                                    origin="top-right"
                                    className="absolute right-0 mt-2 w-72 bg-[#FAF8F4] dark:bg-[#22211F] rounded-xl border border-[#E4DFD6] dark:border-[#393630] py-1.5 z-50 shadow-lg"
                                >
                                    <div className="px-3.5 py-2 border-b border-[#E4DFD6] dark:border-[#393630]">
                                        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#66625B] dark:text-[#B8B4AB]">
                                            Workspaces
                                        </p>
                                    </div>
                                    <div className="p-1.5 space-y-1">
                                        {authorizedWorkspaces.map((ws) => {
                                            const Icon = ws.icon
                                            const content = (
                                                <>
                                                    <div className="size-8 rounded-lg bg-[#F3F0EA] dark:bg-[#2C2A26] border border-[#E4DFD6] dark:border-[#393630] flex items-center justify-center text-[#9A7D52] dark:text-[#B49A70] shrink-0">
                                                        <Icon size={15} />
                                                    </div>
                                                    <div className="min-w-0">
                                                        <p className="text-xs font-semibold text-[#1C1B19] dark:text-[#F0EEE9]">
                                                            {ws.label}
                                                        </p>
                                                        <p className="text-[11px] text-[#66625B] dark:text-[#B8B4AB] truncate">
                                                            {ws.description}
                                                        </p>
                                                    </div>
                                                </>
                                            )
                                            if (ws.external) {
                                                return (
                                                    <a
                                                        key={ws.id}
                                                        href={ws.href}
                                                        onClick={() => setWorkspaceOpen(false)}
                                                        className="flex items-center gap-3 px-2.5 py-2 rounded-lg hover:bg-[#F3F0EA] dark:hover:bg-[#2C2A26] transition-colors"
                                                    >
                                                        {content}
                                                    </a>
                                                )
                                            }
                                            return (
                                                <Link
                                                    key={ws.id}
                                                    href={ws.href}
                                                    onClick={() => setWorkspaceOpen(false)}
                                                    className="flex items-center gap-3 px-2.5 py-2 rounded-lg hover:bg-[#F3F0EA] dark:hover:bg-[#2C2A26] transition-colors"
                                                >
                                                    {content}
                                                </Link>
                                            )
                                        })}
                                    </div>
                                </OriginAwareMenu>
                            </div>
                        )}

                        {!isAuthenticated && <CurrencySelector />}

                        <button
                            type="button"
                            onClick={(e) => toggleTheme(e)}
                            aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
                            title={isDark ? "Switch to light mode" : "Switch to dark mode"}
                            className="p-2 rounded-lg border border-[#E4DFD6] dark:border-[#393630] bg-transparent hover:bg-[#F3F0EA] dark:hover:bg-[#22211F] text-[#66625B] dark:text-[#B8B4AB] hover:text-[#1C1B19] dark:hover:text-[#F0EEE9] transition-colors cursor-pointer"
                        >
                            {isDark ? (
                                <Sun key="sun-desktop" size={16} className="theme-icon-rotate" />
                            ) : (
                                <Moon key="moon-desktop" size={16} className="theme-icon-rotate" />
                            )}
                        </button>
                        <button
                            type="button"
                            onClick={() => setIsCustomizerOpen(true)}
                            aria-label="Customize UI theme and homepage sections"
                            title="Customize theme & sections"
                            className="p-2 rounded-lg border border-[#E4DFD6] dark:border-[#393630] bg-transparent hover:bg-[#F3F0EA] dark:hover:bg-[#22211F] text-[#66625B] dark:text-[#B8B4AB] hover:text-[#1C1B19] dark:hover:text-[#F0EEE9] transition-colors cursor-pointer"
                        >
                            <SlidersHorizontal size={16} />
                        </button>
                        <NotificationBell />

                        {/* Account / Auth */}
                        {isAuthenticated ? (
                            <div ref={profileRef} className="relative">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setProfileOpen((o) => !o)
                                        setWorkspaceOpen(false)
                                    }}
                                    aria-expanded={profileOpen}
                                    className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-[#E4DFD6] dark:border-[#393630] hover:bg-[#F3F0EA] dark:hover:bg-[#22211F] text-xs font-medium text-[#1C1B19] dark:text-[#F0EEE9] transition-colors cursor-pointer"
                                >
                                    {user?.avatarUrl || user?.avatar ? (
                                        <div className="w-5 h-5 rounded-full overflow-hidden ring-1 ring-[#E4DFD6] dark:ring-[#393630] shrink-0">
                                            <Image
                                                src={user.avatarUrl || user.avatar}
                                                alt={displayName}
                                                width={20}
                                                height={20}
                                                unoptimized
                                                className="w-full h-full object-cover"
                                            />
                                        </div>
                                    ) : (
                                        <UserIcon size={15} className="text-[#9A7D52] dark:text-[#B49A70]" />
                                    )}
                                    <span className="max-w-[110px] truncate">{displayName}</span>
                                    <ChevronDown
                                        size={13}
                                        className={`text-[#66625B] dark:text-[#B8B4AB] transition-transform duration-200 ${profileOpen ? 'rotate-180' : ''}`}
                                    />
                                </button>

                                <OriginAwareMenu
                                    open={profileOpen}
                                    onClose={() => setProfileOpen(false)}
                                    origin="top-right"
                                    className="absolute right-0 mt-2 w-64 bg-[#FAF8F4] dark:bg-[#22211F] rounded-xl border border-[#E4DFD6] dark:border-[#393630] py-1.5 z-50 shadow-lg"
                                >
                                    <div className="px-3.5 py-2.5 border-b border-[#E4DFD6] dark:border-[#393630]">
                                        <p className="text-xs font-semibold text-[#1C1B19] dark:text-[#F0EEE9] truncate">
                                            {displayName}
                                        </p>
                                        {user?.email && (
                                            <p className="text-[11px] text-[#66625B] dark:text-[#B8B4AB] truncate">
                                                {user.email}
                                            </p>
                                        )}
                                    </div>

                                    <div className="p-1.5 space-y-0.5">
                                        <Link
                                            href="/profile"
                                            onClick={() => setProfileOpen(false)}
                                            className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium text-[#1C1B19] dark:text-[#F0EEE9] hover:bg-[#F3F0EA] dark:hover:bg-[#2C2A26] transition-colors"
                                        >
                                            <Settings size={14} className="text-[#9A7D52] dark:text-[#B49A70]" />
                                            <span>Account Settings</span>
                                        </Link>
                                        <Link
                                            href="/orders"
                                            onClick={() => setProfileOpen(false)}
                                            className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium text-[#1C1B19] dark:text-[#F0EEE9] hover:bg-[#F3F0EA] dark:hover:bg-[#2C2A26] transition-colors"
                                        >
                                            <Package size={14} className="text-[#9A7D52] dark:text-[#B49A70]" />
                                            <span>Orders</span>
                                        </Link>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setProfileOpen(false)
                                                setIsCustomizerOpen(true)
                                            }}
                                            className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium text-[#1C1B19] dark:text-[#F0EEE9] hover:bg-[#F3F0EA] dark:hover:bg-[#2C2A26] transition-colors cursor-pointer text-left"
                                        >
                                            <SlidersHorizontal size={14} className="text-[#9A7D52] dark:text-[#B49A70]" />
                                            <span>Customize Appearance</span>
                                        </button>
                                    </div>

                                    {/* Currency Switcher inside Account Menu */}
                                    <div className="px-3.5 py-2 border-t border-[#E4DFD6] dark:border-[#393630] flex items-center justify-between gap-2">
                                        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#66625B] dark:text-[#B8B4AB]">
                                            <Globe size={13} className="text-[#9A7D52] dark:text-[#B49A70]" />
                                            Currency
                                        </span>
                                        <CurrencySelector compact />
                                    </div>

                                    <div className="p-1.5 border-t border-[#E4DFD6] dark:border-[#393630]">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setProfileOpen(false)
                                                handleLogout()
                                            }}
                                            className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer text-left"
                                        >
                                            <LogOut size={14} />
                                            <span>Sign Out</span>
                                        </button>
                                    </div>
                                </OriginAwareMenu>
                            </div>
                        ) : (
                            <button 
                                type="button"
                                onClick={() => promptLoginModal('Sign in to your account')}
                                className="px-5 py-2 bg-[#1C1B19] hover:bg-[#33312D] dark:bg-[#B49A70] dark:hover:bg-[#c4aa80] text-[#FAF8F4] dark:text-[#171716] rounded-lg font-medium text-xs cursor-pointer transition-colors"
                            >
                                Sign In
                            </button>
                        )}
                    </div>
                </div>
            </div>
            <hr className="border-[#E4DFD6] dark:border-[#393630]" />
        </nav>
    )
}

export default Navbar