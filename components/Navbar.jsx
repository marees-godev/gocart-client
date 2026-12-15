'use client'
import { Search, ShoppingCart, LayoutDashboard, ShieldCheck, User as UserIcon, LogOut, Truck, Package, X, ArrowRight, Loader2, Clock, Trash2 } from "lucide-react";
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
    const { formatPrice } = useCurrency()
    const [searchTerm, setSearchTerm] = useState("")
    const [showSuggestions, setShowSuggestions] = useState(false)
    const [remoteSuggestions, setRemoteSuggestions] = useState([])
    const [searchingRemote, setSearchingRemote] = useState(false)
    const [recentSearches, setRecentSearches] = useState([])
    const [activeIndex, setActiveIndex] = useState(-1)
    const searchContainerRef = useRef(null)
    const searchCacheRef = useRef(new Map())
    const latestRequestIdRef = useRef(0)
    const abortControllerRef = useRef(null)

    const catalogProducts = useSelector(state => state.product.list || [])
    const cartCount = useSelector(state => state.cart.total)
    const { user, isAuthenticated } = useSelector(state => state.auth)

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

    // Load recent search history directly from backend (user-scoped or anonymous session-scoped)
    useEffect(() => {
        if (typeof window === 'undefined') return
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
                    if (!cancelled) setRecentSearches(list)
                } else {
                    if (wasAuthenticatedRef.current) {
                        wasAuthenticatedRef.current = false
                        setRecentSearches([])
                    }
                    // Only query guest recent searches if this browser already has a search session
                    const existingGuestSid = localStorage.getItem('gocart_search_session_id')
                    if (!existingGuestSid) {
                        guestSearchesRef.current = []
                        if (!cancelled) setRecentSearches([])
                        return
                    }
                    const list = await fetchRecentSearches({ isAuthenticated: false, limit: DEFAULT_RECENT_SEARCH_LIMIT })
                    if (!cancelled) {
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
    }, [isAuthenticated, user?.id])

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
        <nav className="relative bg-white">
            <div className="max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex items-center justify-between gap-4 py-4">

                    <Link href="/" className="relative text-3xl sm:text-4xl font-semibold text-slate-700 shrink-0">
                        <span className="text-green-600">go</span>cart<span className="text-green-600 text-4xl sm:text-5xl">.</span>
                    </Link>

                    {/* Desktop Search Bar with Autofill Suggestions (hidden on /shop which has its own search bar) */}
                    {!isShopPage && (
                    <div ref={searchContainerRef} className="hidden md:block flex-1 max-w-lg mx-4 relative">
                        <form
                            onSubmit={handleSearch}
                            className="flex items-center w-full bg-slate-50/90 hover:bg-white focus-within:bg-white border border-slate-200 focus-within:border-emerald-500 focus-within:ring-4 focus-within:ring-emerald-500/10 rounded-full pl-4 pr-1.5 py-1.5 shadow-2xs transition-all duration-200"
                        >
                            <Search size={16} className="text-slate-400 shrink-0 mr-2.5" />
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
                            {searchingRemote && (
                                <Loader2 size={14} className="animate-spin text-emerald-600 mr-1.5 shrink-0" />
                            )}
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
                                    className="p-1 text-slate-400 hover:text-slate-600 rounded-full transition cursor-pointer mr-1"
                                    title="Clear search"
                                >
                                    <X size={14} />
                                </button>
                            )}
                            <button
                                type="submit"
                                className="px-4 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white text-xs font-semibold transition cursor-pointer shrink-0 shadow-2xs"
                            >
                                Search
                            </button>
                        </form>

                        {showSuggestions && !searchTerm.trim() && recentSearches.length > 0 && (
                            <div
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
                            </div>
                        )}

                        {showSuggestions && searchTerm.trim() && (
                            <div
                                id={SEARCH_LISTBOX_ID}
                                role="listbox"
                                aria-label="Product search suggestions"
                                className="absolute left-0 right-0 mt-2 bg-white rounded-2xl shadow-xl border border-slate-200/90 z-50 overflow-hidden"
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
                        )}
                    </div>
                    )}

                    {/* Mobile Navigation Icons */}
                    <div className="flex sm:hidden items-center gap-3.5 text-slate-600">
                        <NotificationBell />
                        <Link href="/orders" className="p-1 hover:text-green-600 transition" title="My Orders">
                            <Package size={20} />
                        </Link>
                        <Link href="/cart" className="relative p-1 hover:text-green-600 transition" title="Cart">
                            <ShoppingCart size={20} />
                            {cartCount > 0 && (
                                <span className="absolute -top-1 -right-1 text-[9px] text-white bg-green-600 size-4 rounded-full flex items-center justify-center font-bold">
                                    {cartCount}
                                </span>
                            )}
                        </Link>
                        {isAuthenticated ? (
                            <Link href="/profile" className="p-1 hover:text-green-600 transition" title="My Profile">
                                <UserIcon size={20} />
                            </Link>
                        ) : (
                            <button
                                type="button"
                                onClick={() => promptLoginModal('Sign in to your account')}
                                className="px-3.5 py-1 bg-green-600 hover:bg-green-700 text-white rounded-full text-xs font-semibold"
                            >
                                Login
                            </button>
                        )}
                    </div>

                    <div className="hidden sm:flex items-center gap-4 lg:gap-6 text-slate-600">
                        <Link href="/" className="hover:text-green-600 transition">Home</Link>
                        <Link href="/shop" className="hover:text-green-600 transition">Shop</Link>
                        <Link href="/orders" className="flex items-center gap-1.5 hover:text-green-600 transition">
                            <Package size={17} /> Orders
                        </Link>
                        <Link href="/cart" className="relative flex items-center gap-1.5 hover:text-green-600 transition">
                            <ShoppingCart size={18} />
                            Cart
                            {cartCount > 0 && (
                                <span className="absolute -top-1.5 -right-2 text-[9px] text-white bg-green-600 size-4 rounded-full flex items-center justify-center font-bold">
                                    {cartCount}
                                </span>
                            )}
                        </Link>

                        {isAuthenticated && user?.role === 'MERCHANT' && (
                            <Link
                                href="/store"
                                className="flex items-center gap-1.5 px-3.5 py-1.5 bg-green-50 text-green-700 border border-green-200 rounded-full text-xs font-semibold hover:bg-green-100 transition"
                            >
                                <LayoutDashboard size={14} /> Merchant Panel
                            </Link>
                        )}
                        {isAuthenticated && user?.role === 'ADMIN' && (
                            <a
                                href={process.env.NEXT_PUBLIC_ADMIN_URL || "http://localhost:3001"}
                                className="flex items-center gap-1.5 px-3.5 py-1.5 bg-purple-50 text-purple-700 border border-purple-200 rounded-full text-xs font-semibold hover:bg-purple-100 transition"
                            >
                                <ShieldCheck size={14} /> Admin Console
                            </a>
                        )}
                        {isAuthenticated && user?.role === 'DELIVERY_PARTNER' && (
                            <Link
                                href="/delivery"
                                className="flex items-center gap-1.5 px-3.5 py-1.5 bg-amber-50 text-amber-700 border border-amber-200 rounded-full text-xs font-semibold hover:bg-amber-100 transition"
                            >
                                <Truck size={14} /> Delivery Hub
                            </Link>
                        )}
                        <CurrencySelector />
                        <NotificationBell />

                        {/* Auth Buttons */}
                        {isAuthenticated ? (
                            <div className="flex items-center gap-3">
                                <Link href="/profile" className="flex items-center gap-1.5 text-sm font-medium text-slate-800">
                                    {user?.avatarUrl || user?.avatar ? (
                                        <div className="w-6 h-6 rounded-full overflow-hidden ring-1 ring-slate-200 shrink-0">
                                            <Image
                                                src={user.avatarUrl || user.avatar}
                                                alt={displayName}
                                                width={24}
                                                height={24}
                                                unoptimized
                                                className="w-full h-full object-cover"
                                            />
                                        </div>
                                    ) : (
                                        <UserIcon size={16} />
                                    )}
                                    <span>{displayName}</span>
                                </Link>
                                <button
                                    onClick={handleLogout}
                                    className="p-2 text-slate-500 hover:text-red-600 transition"
                                    title="Logout"
                                >
                                    <LogOut size={18} />
                                </button>
                            </div>
                        ) : (
                            <button 
                                type="button"
                                onClick={() => promptLoginModal('Sign in to your account')}
                                className="px-8 py-2 bg-indigo-500 hover:bg-indigo-600 transition text-white rounded-full font-medium text-sm cursor-pointer shadow-xs active:scale-95"
                            >
                                Login
                            </button>
                        )}
                    </div>
                </div>
            </div>
            <hr className="border-gray-200" />
        </nav>
    )
}

export default Navbar