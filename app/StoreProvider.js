'use client'

import { useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'
import { Provider, useDispatch, useSelector } from 'react-redux'
import { makeStore } from '../lib/store'
import { setAuth, logout, setLoading } from '@/lib/features/auth/authSlice'
import { setCart, loadGuestCart, loadGuestCartItems, addToCart } from '@/lib/features/cart/cartSlice'
import { refreshAuthToken, clearAuthStorage, graphqlRequest } from '@/lib/apiClient'
import { GET_ME_QUERY } from '@/lib/graphql/user'
import { GET_PRODUCTS_QUERY, GET_CATEGORIES_QUERY } from '@/lib/graphql/product'
import { GET_ALL_STORES_QUERY } from '@/lib/graphql/store'
import { GET_CART_QUERY, ADD_TO_CART_MUTATION } from '@/lib/graphql/cart'
import { setProduct, setStores, setCategories, setLoading as setProductLoading } from '@/lib/features/product/productSlice'
import { detectCurrencyCodeFromEnv, setCurrency, CURRENCIES, COUNTRY_TO_CURRENCY } from '@/lib/features/currency/currencySlice'
import { prefetchBatchStock } from '@/lib/stockCache'
import { DialogProvider } from '@/components/DialogProvider'
import { UICustomizationProvider } from '@/components/UICustomizationContext'

function AuthInitializer() {
  const dispatch = useDispatch()
  const refreshTimerRef = useRef(null)
  const expiresAtRef = useRef(null)
  const userRef = useRef(null)

  useEffect(() => {
    let isMounted = true

    const scheduleProactiveRefresh = (expiresAtMs) => {
      if (refreshTimerRef.current) {
        clearTimeout(refreshTimerRef.current)
        refreshTimerRef.current = null
      }
      expiresAtRef.current = expiresAtMs || null
      if (!expiresAtMs || typeof window === 'undefined') return

      // Refresh 60s before expiry (minimum 5s delay to avoid tight loops)
      const refreshAtMs = expiresAtMs - 60 * 1000
      const delayMs = Math.max(5000, refreshAtMs - Date.now())
      // Cap at ~24 days to avoid 32-bit signed int overflow in setTimeout
      const safeDelayMs = Math.min(delayMs, 2147483647)

      refreshTimerRef.current = setTimeout(async () => {
        if (!isMounted) return
        const refreshed = await refreshAuthToken()
        if (refreshed?.expiresAt && isMounted) {
          scheduleProactiveRefresh(refreshed.expiresAt)
        }
      }, safeDelayMs)
    }

    const normalizeUser = (baseUser) => {
      if (!baseUser) return null
      const user = { ...baseUser }
      const computedFullName = `${user.firstName || ''} ${user.lastName || ''}`.trim()
      if (computedFullName && (!user.name || user.name === user.email?.split('@')[0])) {
        user.name = computedFullName
      }
      return user
    }

    const initializeAuth = async () => {
      if (typeof window === 'undefined') return

      // Remove any legacy auth keys from client storage
      try {
        localStorage.removeItem('token')
        localStorage.removeItem('refreshToken')
        localStorage.removeItem('user')
        localStorage.removeItem('adminKey')
      } catch {}

      try {
        const res = await fetch('/api/auth/session', {
          method: 'GET',
          credentials: 'include',
        })
        const session = await res.json().catch(() => null)
        if (!isMounted) return

        if (!session?.authenticated || !session?.user) {
          dispatch(setLoading(false))
          return
        }

        const initialUser = normalizeUser(session.user)
        userRef.current = initialUser
        dispatch(setAuth({ user: initialUser, token: null }))

        if (session.expiresAt) {
          scheduleProactiveRefresh(session.expiresAt)
        }

        if (session.isAdmin) {
          return
        }

        // Fetch fresh user profile from backend into Redux memory
        graphqlRequest(GET_ME_QUERY)
          .then((meRes) => {
            if (!isMounted) return
            const me = meRes?.me
            if (me) {
              const fullName = `${me.firstName || ''} ${me.lastName || ''}`.trim()
              const resolvedAvatar = me.avatarUrl || initialUser?.avatar || initialUser?.avatarUrl || null

              const freshUser = {
                ...initialUser,
                ...me,
                name:
                  fullName ||
                  me.username ||
                  (initialUser?.name && initialUser.name !== initialUser?.email?.split('@')[0]
                    ? initialUser.name
                    : '') ||
                  me.email?.split('@')[0] ||
                  'User',
                firstName: me.firstName || initialUser?.firstName || '',
                lastName: me.lastName || initialUser?.lastName || '',
                avatar: resolvedAvatar,
                avatarUrl: resolvedAvatar,
              }

              userRef.current = freshUser
              dispatch(setAuth({ user: freshUser, token: null }))
            }
          })
          .catch((err) => {
            console.warn('AuthInitializer profile fetch notice:', err)
          })
      } catch (err) {
        console.warn('Failed to initialize auth session:', err)
        if (isMounted) dispatch(setLoading(false))
      }
    }

    const handleTokenRefreshed = (event) => {
      if (!isMounted) return
      const nextUser = event?.detail?.user ? normalizeUser({ ...userRef.current, ...event.detail.user }) : userRef.current
      if (nextUser) {
        userRef.current = nextUser
        dispatch(setAuth({ user: nextUser, token: null }))
      }
      if (event?.detail?.expiresAt) {
        scheduleProactiveRefresh(event.detail.expiresAt)
      }
    }

    const handleSessionExpired = () => {
      if (!isMounted) return
      if (refreshTimerRef.current) {
        clearTimeout(refreshTimerRef.current)
        refreshTimerRef.current = null
      }
      expiresAtRef.current = null
      userRef.current = null
      dispatch(logout())
    }

    const handleVisibilityOrOnline = async () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
      if (!userRef.current) return
      if (expiresAtRef.current && Date.now() >= expiresAtRef.current - 30 * 1000) {
        const refreshed = await refreshAuthToken()
        if (refreshed?.expiresAt && isMounted) {
          scheduleProactiveRefresh(refreshed.expiresAt)
        }
      }
    }

    window.addEventListener('auth:token-refreshed', handleTokenRefreshed)
    window.addEventListener('auth:session-expired', handleSessionExpired)
    document.addEventListener('visibilitychange', handleVisibilityOrOnline)
    window.addEventListener('online', handleVisibilityOrOnline)

    initializeAuth()

    return () => {
      isMounted = false
      if (refreshTimerRef.current) {
        clearTimeout(refreshTimerRef.current)
        refreshTimerRef.current = null
      }
      window.removeEventListener('auth:token-refreshed', handleTokenRefreshed)
      window.removeEventListener('auth:session-expired', handleSessionExpired)
      document.removeEventListener('visibilitychange', handleVisibilityOrOnline)
      window.removeEventListener('online', handleVisibilityOrOnline)
    }
  }, [dispatch])

  return null
}

function isCatalogRoute(pathname) {
  if (!pathname) return true
  return (
    pathname === '/' ||
    pathname.startsWith('/shop') ||
    pathname.startsWith('/product') ||
    pathname.startsWith('/best-selling') ||
    pathname.startsWith('/cart')
  )
}

function isNonShopperPortal(pathname) {
  if (!pathname) return false
  return (
    pathname.startsWith('/delivery') ||
    pathname.startsWith('/store') ||
    pathname.startsWith('/merchant') ||
    pathname.startsWith('/login')
  )
}

function ProductInitializer() {
  const dispatch = useDispatch()
  const pathname = usePathname()
  const hasFetchedRef = useRef(false)
  const needsCatalog = isCatalogRoute(pathname)

  useEffect(() => {
    // 1. Try restoring previously cached backend products/stores/categories for instant display
    let hydratedAllFresh = false
    if (typeof window !== 'undefined') {
      const cachedAt = Number(localStorage.getItem('gocart_catalog_cached_at') || 0)
      const isFresh = cachedAt > 0 && Date.now() - cachedAt < 60 * 1000
      let hasProds = false
      let hasStores = false
      let hasCats = false

      const cached = localStorage.getItem('gocart_cached_products')
      if (cached) {
        try {
          const parsed = JSON.parse(cached)
          if (Array.isArray(parsed) && parsed.length > 0) {
            dispatch(setProduct(parsed))
            hasProds = true
            if (needsCatalog && !isFresh) prefetchBatchStock(parsed.map(p => p.id))
          }
        } catch {}
      }
      const cachedStores = localStorage.getItem('gocart_cached_stores')
      if (cachedStores) {
        try {
          const parsed = JSON.parse(cachedStores)
          if (Array.isArray(parsed) && parsed.length > 0) {
            dispatch(setStores(parsed))
            hasStores = true
          }
        } catch {}
      }
      const cachedCats = localStorage.getItem('gocart_cached_categories')
      if (cachedCats) {
        try {
          const parsed = JSON.parse(cachedCats)
          if (Array.isArray(parsed) && parsed.length > 0) {
            dispatch(setCategories(parsed))
            hasCats = true
          }
        } catch {}
      }
      hydratedAllFresh = isFresh && hasProds && hasStores && hasCats
    }

    if (!needsCatalog || hasFetchedRef.current || hydratedAllFresh) {
      if (!needsCatalog) dispatch(setProductLoading(false))
      return
    }
    hasFetchedRef.current = true

    const loadProducts = async () => {
      try {
        const [prodRes, storesRes, catsRes] = await Promise.allSettled([
          graphqlRequest(GET_PRODUCTS_QUERY, { filter: { limit: 100 } }, { cacheTtlMs: 60 * 1000 }),
          graphqlRequest(GET_ALL_STORES_QUERY, { limit: 100 }, { cacheTtlMs: 60 * 1000 }),
          graphqlRequest(GET_CATEGORIES_QUERY, { limit: 50 }, { cacheTtlMs: 60 * 1000 }),
        ])
        const fetchedList = prodRes.status === 'fulfilled' ? prodRes.value?.products?.products : null
        const fetchedStores = storesRes.status === 'fulfilled' ? storesRes.value?.stores?.stores : []
        const fetchedCats = catsRes.status === 'fulfilled' ? catsRes.value?.categories?.categories : []

        if (Array.isArray(fetchedStores)) {
          dispatch(setStores(fetchedStores))
          if (typeof window !== 'undefined') {
            try {
              localStorage.setItem('gocart_cached_stores', JSON.stringify(fetchedStores))
            } catch {}
          }
        }

        if (Array.isArray(fetchedCats)) {
          dispatch(setCategories(fetchedCats))
          if (typeof window !== 'undefined') {
            try {
              localStorage.setItem('gocart_cached_categories', JSON.stringify(fetchedCats))
            } catch {}
          }
        }

        const storeMap = new Map((Array.isArray(fetchedStores) ? fetchedStores : []).map(s => [String(s.id), s]))
        const catMap = new Map((Array.isArray(fetchedCats) ? fetchedCats : []).map(c => [String(c.id), c]))

        if (Array.isArray(fetchedList) && fetchedList.length > 0) {
          const enriched = fetchedList.map(p => {
            const matchedStore = p.store || (p.storeId ? storeMap.get(String(p.storeId)) : null)
            const matchedCat = (p.category && typeof p.category === 'object' ? p.category : null) || (p.categoryId ? catMap.get(String(p.categoryId)) : null)
            return {
              ...p,
              ...(matchedStore ? { store: matchedStore } : {}),
              ...(matchedCat ? { category: matchedCat } : {}),
            }
          })
          if (typeof window !== 'undefined') {
            try {
              localStorage.setItem('gocart_cached_products', JSON.stringify(enriched))
              localStorage.setItem('gocart_catalog_cached_at', String(Date.now()))
            } catch {}
          }
          dispatch(setProduct(enriched))
          prefetchBatchStock(enriched.map(p => p.id))
        } else {
          dispatch(setProductLoading(false))
        }
      } catch (err) {
        console.warn('Could not load products from backend:', err)
        dispatch(setProductLoading(false))
      }
    }

    loadProducts()
  }, [dispatch, needsCatalog])

  return null
}

function CurrencyInitializer() {
  const dispatch = useDispatch()
  const hasInitializedRef = useRef(false)

  useEffect(() => {
    if (hasInitializedRef.current) return
    hasInitializedRef.current = true

    if (typeof window === 'undefined') return

    // 1. Check if user already chose currency manually
    const savedCurrency = localStorage.getItem('gocart_currency')
    if (savedCurrency && CURRENCIES[savedCurrency]) {
      dispatch(setCurrency({ code: savedCurrency, isManual: true }))
      return
    }

    // 2. Synchronous location detection via browser timezone & locale
    const detected = detectCurrencyCodeFromEnv()
    dispatch(setCurrency({ code: detected, isManual: false }))

    // 3. Asynchronous refinement via GeoIP
    const checkGeoLocation = async () => {
      try {
        const controller = new AbortController()
        const timeoutId = setTimeout(() => controller.abort(), 2500)
        const res = await fetch('https://get.geojs.io/v1/ip/country.json', {
          signal: controller.signal,
        })
        clearTimeout(timeoutId)
        if (res.ok) {
          const data = await res.json()
          const countryCode = data?.country?.toUpperCase()
          if (countryCode && COUNTRY_TO_CURRENCY[countryCode]) {
            const targetCurrency = COUNTRY_TO_CURRENCY[countryCode]
            if (!localStorage.getItem('gocart_currency')) {
              dispatch(setCurrency({ code: targetCurrency, isManual: false }))
            }
          }
        }
      } catch {
        // Fallback to timezone detection already applied
      }
    }

    checkGeoLocation()
  }, [dispatch])

  return null
}

/**
 * CartInitializer — Hybrid Cart Synchronization
 *
 * Guest state: items are stored in localStorage (via cartSlice reducers).
 * On authentication:
 *   1. Push every un-synced local item to the backend cart-service (addToCart mutations).
 *   2. Fetch the authoritative backend cart and replace local Redux state via setCart.
 * On logout / unauthenticated: restore guest cart from localStorage into Redux.
 */
function CartInitializer() {
  const dispatch = useDispatch()
  const pathname = usePathname()
  const isAuthenticated = useSelector((state) => state.auth.isAuthenticated)
  const authLoading = useSelector((state) => state.auth.loading)
  const cartSynced = useSelector((state) => state.cart.synced)
  const hasSyncedRef = useRef(false)
  const skipCartSync = isNonShopperPortal(pathname)

  // On mount (before auth resolved): seed Redux with the guest localStorage cart
  useEffect(() => {
    const guestItemList = loadGuestCartItems()
    if (guestItemList.length > 0) {
      for (const item of guestItemList) {
        if (item?.productId && item?.quantity > 0) {
          dispatch(addToCart({
            productId: item.productId,
            variantId: item.variantId || null,
            quantity: Number(item.quantity),
            ...(item.unitPrice !== undefined ? { unitPrice: item.unitPrice } : {}),
          }))
        }
      }
      return
    }
    const guestItems = loadGuestCart()
    const hasItems = Object.keys(guestItems).length > 0
    if (hasItems) {
      for (const [productId, qty] of Object.entries(guestItems)) {
        for (let i = 0; i < qty; i++) {
          dispatch(addToCart({ productId }))
        }
      }
    }
  }, [dispatch])

  // When authentication resolves: sync local → backend then fetch authoritative cart
  useEffect(() => {
    if (skipCartSync) return
    if (authLoading) return               // wait until auth is resolved
    if (!isAuthenticated) {
      hasSyncedRef.current = false        // reset so next login triggers sync
      return
    }
    if (hasSyncedRef.current) return      // already synced this session
    hasSyncedRef.current = true

    const syncCart = async () => {
      try {
        // 1. Push any local guest items to the backend
        const guestItemList = loadGuestCartItems()
        const guestItems = loadGuestCart()
        const pushPromises = []
        if (guestItemList.length > 0) {
          for (const item of guestItemList) {
            if (item?.productId && item?.quantity > 0) {
              pushPromises.push(
                graphqlRequest(ADD_TO_CART_MUTATION, {
                  input: {
                    productId: String(item.productId),
                    ...(item.variantId ? { variantId: String(item.variantId) } : {}),
                    quantity: Number(item.quantity),
                  },
                }).catch(() => null)
              )
            }
          }
        } else {
          for (const [productId, qty] of Object.entries(guestItems)) {
            if (qty > 0) {
              pushPromises.push(
                graphqlRequest(ADD_TO_CART_MUTATION, {
                  input: {
                    productId: String(productId),
                    quantity: Number(qty),
                  },
                }).catch(() => null)
              )
            }
          }
        }
        if (pushPromises.length > 0) {
          await Promise.all(pushPromises)
        }

        // 2. Fetch authoritative backend cart and replace local state
        const data = await graphqlRequest(GET_CART_QUERY)
        if (data?.cart) {
          dispatch(setCart(data.cart))
        } else if (Array.isArray(data?.cart?.items)) {
          dispatch(setCart(data.cart.items))
        }
      } catch (err) {
        console.warn('CartInitializer sync notice:', err)
      }
    }

    syncCart()
  }, [isAuthenticated, authLoading, dispatch, skipCartSync])

  return null
}

export default function StoreProvider({ children }) {
  const storeRef = useRef(undefined)
  if (!storeRef.current) {
    // Create the store instance the first time this renders
    storeRef.current = makeStore()
  }

  return (
    <Provider store={storeRef.current}>
      <AuthInitializer />
      <ProductInitializer />
      <CurrencyInitializer />
      <CartInitializer />
      <UICustomizationProvider>
        <DialogProvider>
          {children}
        </DialogProvider>
      </UICustomizationProvider>
    </Provider>
  )
}