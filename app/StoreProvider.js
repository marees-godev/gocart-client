'use client'

import { useEffect, useRef } from 'react'
import { Provider, useDispatch, useSelector } from 'react-redux'
import { makeStore } from '../lib/store'
import { setAuth, logout, setLoading } from '@/lib/features/auth/authSlice'
import { setCart, loadGuestCart, loadGuestCartItems, addToCart } from '@/lib/features/cart/cartSlice'
import { refreshAuthToken, isTokenExpired, decodeJwtPayload, setAuthCookie, clearAuthStorage, graphqlRequest } from '@/lib/apiClient'
import { GET_ME_QUERY } from '@/lib/graphql/user'
import { GET_PRODUCTS_QUERY } from '@/lib/graphql/product'
import { GET_ALL_STORES_QUERY } from '@/lib/graphql/store'
import { GET_CART_QUERY, ADD_TO_CART_MUTATION } from '@/lib/graphql/cart'
import { setProduct, setLoading as setProductLoading } from '@/lib/features/product/productSlice'
import { detectCurrencyCodeFromEnv, setCurrency, CURRENCIES, COUNTRY_TO_CURRENCY } from '@/lib/features/currency/currencySlice'
import { prefetchBatchStock } from '@/lib/stockCache'
import { DialogProvider } from '@/components/DialogProvider'

function AuthInitializer() {
  const dispatch = useDispatch()
  const refreshTimerRef = useRef(null)

  useEffect(() => {
    let isMounted = true

    const scheduleProactiveRefresh = (activeToken) => {
      if (refreshTimerRef.current) {
        clearTimeout(refreshTimerRef.current)
        refreshTimerRef.current = null
      }
      if (!activeToken || typeof window === 'undefined') return
      if (!localStorage.getItem('refreshToken')) return

      const payload = decodeJwtPayload(activeToken)
      if (!payload?.exp) return

      // Refresh 60s before expiry (minimum 5s delay to avoid tight loops)
      const refreshAtMs = (payload.exp - 60) * 1000
      const delayMs = Math.max(5000, refreshAtMs - Date.now())
      // Cap at ~24 days to avoid 32-bit signed int overflow in setTimeout
      const safeDelayMs = Math.min(delayMs, 2147483647)

      refreshTimerRef.current = setTimeout(async () => {
        if (!isMounted) return
        const currentRefresh = localStorage.getItem('refreshToken')
        if (!currentRefresh) return
        const nextToken = await refreshAuthToken()
        if (nextToken && isMounted) {
          scheduleProactiveRefresh(nextToken)
        }
      }, safeDelayMs)
    }

    const resolveCachedUser = (storedUser, activeToken) => {
      let user = null
      if (storedUser) {
        try {
          user = JSON.parse(storedUser)
        } catch {
          user = null
        }
      }

      if (!user && activeToken) {
        const decoded = decodeJwtPayload(activeToken)
        if (decoded) {
          user = {
            id: decoded.userId || decoded.id || decoded.sub || '',
            name: decoded.name || decoded.email?.split('@')[0] || 'User',
            email: decoded.email || '',
            role: decoded.role || 'CUSTOMER',
          }
        }
      }

      if (user) {
        const computedFullName = `${user.firstName || ''} ${user.lastName || ''}`.trim()
        if (computedFullName && (!user.name || user.name === user.email?.split('@')[0])) {
          user.name = computedFullName
        }

        const resolvedId = user?.id || user?.userId
        if (resolvedId && (!user.avatar && !user.avatarUrl)) {
          const dedicatedAvatar = localStorage.getItem(`user_avatar_${resolvedId}`)
          if (dedicatedAvatar) {
            user.avatar = dedicatedAvatar
            user.avatarUrl = dedicatedAvatar
          }
        }
      }

      return user
    }

    const initializeAuth = async () => {
      if (typeof window === 'undefined') return

      let token = localStorage.getItem('token')
      const refreshToken = localStorage.getItem('refreshToken')
      const storedUser = localStorage.getItem('user')

      const adminKey = localStorage.getItem('adminKey')
      if (adminKey) {
        document.cookie = `adminKey=${adminKey}; path=/; max-age=2592000; SameSite=Lax`
        
        let adminUser = {
          id: 'admin-root',
          name: 'System Administrator',
          email: 'admin@gocart.local',
          role: 'ADMIN',
        }
        if (storedUser) {
          try { adminUser = JSON.parse(storedUser) } catch {}
        }

        if (!token) {
          const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
          const payload = btoa(JSON.stringify({
            sub: 'admin-root',
            name: adminUser.name || 'System Administrator',
            email: adminUser.email || 'admin@gocart.local',
            role: 'ADMIN',
            exp: Math.floor(Date.now() / 1000) + (86400 * 30),
          }))
          token = `${header}.${payload}.${btoa('admin_signature')}`
          localStorage.setItem('token', token)
        }

        setAuthCookie(token, 2592000)
        dispatch(setAuth({ user: adminUser, token }))
        return
      }

      if (!token && !refreshToken) {
        dispatch(setLoading(false))
        return
      }

      // Check if token expired or missing and refresh using refresh token
      if ((!token || isTokenExpired(token)) && refreshToken) {
        const refreshedToken = await refreshAuthToken()
        if (refreshedToken) {
          token = refreshedToken
        } else if (!localStorage.getItem('refreshToken')) {
          // Server explicitly rejected refreshToken
          token = null
        } else {
          // Transient error (e.g. PC just booted, network/backend temporarily unreachable):
          // keep cached user session alive and retry when online/visible
          const fallbackUser = resolveCachedUser(storedUser, token)
          if (fallbackUser) {
            if (token) setAuthCookie(token)
            dispatch(setAuth({ user: fallbackUser, token: token || null }))
          } else {
            dispatch(setLoading(false))
          }
          return
        }
      } else if (token && isTokenExpired(token) && !refreshToken) {
        // Token is expired and cannot be refreshed - clean up upfront
        clearAuthStorage()
        token = null
      }

      if (token) {
        const user = resolveCachedUser(storedUser, token)
        const resolvedId = user?.id || user?.userId

        // Keep cookie in sync so middleware doesn't reject routes on refresh
        setAuthCookie(token)

        dispatch(setAuth({ user, token }))
        scheduleProactiveRefresh(token)

        // Fetch fresh user profile from backend in background to populate real name & avatar
        graphqlRequest(GET_ME_QUERY)
          .then((res) => {
            if (!isMounted) return
            const me = res?.me
            if (me) {
              const fullName = `${me.firstName || ''} ${me.lastName || ''}`.trim()
              const uid = me.id || resolvedId
              const dedicatedAvatar = uid && typeof window !== 'undefined'
                ? localStorage.getItem(`user_avatar_${uid}`)
                : null
              const resolvedAvatar = me.avatarUrl || user?.avatar || user?.avatarUrl || dedicatedAvatar || null

              const freshUser = {
                ...user,
                ...me,
                name: fullName || me.username || (user?.name && user.name !== user?.email?.split('@')[0] ? user.name : '') || me.email?.split('@')[0] || 'User',
                firstName: me.firstName || user?.firstName || '',
                lastName: me.lastName || user?.lastName || '',
                avatar: resolvedAvatar,
                avatarUrl: resolvedAvatar,
              }

              const latestToken = localStorage.getItem('token') || token
              localStorage.setItem('user', JSON.stringify(freshUser))
              dispatch(setAuth({ user: freshUser, token: latestToken }))
            }
          })
          .catch((err) => {
            console.warn('AuthInitializer profile fetch notice:', err)
            // Only log out if refreshToken was explicitly cleared (session rejected)
            if (typeof window !== 'undefined' && !localStorage.getItem('refreshToken')) {
              clearAuthStorage()
              dispatch(logout())
            }
          })
      } else {
        dispatch(setLoading(false))
      }
    }

    const handleTokenRefreshed = (event) => {
      if (!isMounted) return
      const newToken = event?.detail?.token || localStorage.getItem('token')
      if (!newToken) return
      const user = resolveCachedUser(localStorage.getItem('user'), newToken)
      dispatch(setAuth({ user, token: newToken }))
      scheduleProactiveRefresh(newToken)
    }

    const handleSessionExpired = () => {
      if (!isMounted) return
      if (refreshTimerRef.current) {
        clearTimeout(refreshTimerRef.current)
        refreshTimerRef.current = null
      }
      dispatch(logout())
    }

    const handleVisibilityOrOnline = async () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
      const currentRefresh = localStorage.getItem('refreshToken')
      if (!currentRefresh) return
      const currentToken = localStorage.getItem('token')
      if (!currentToken || isTokenExpired(currentToken)) {
        const refreshed = await refreshAuthToken()
        if (refreshed && isMounted) {
          scheduleProactiveRefresh(refreshed)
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

function ProductInitializer() {
  const dispatch = useDispatch()
  const hasFetchedRef = useRef(false)

  useEffect(() => {
    // 1. Try restoring previously cached backend products for instant display
    if (typeof window !== 'undefined') {
      const cached = localStorage.getItem('gocart_cached_products')
      if (cached) {
        try {
          const parsed = JSON.parse(cached)
          if (Array.isArray(parsed) && parsed.length > 0) {
            dispatch(setProduct(parsed))
            prefetchBatchStock(parsed.map(p => p.id))
          }
        } catch {}
      }
    }

    if (hasFetchedRef.current) return
    hasFetchedRef.current = true

    const loadProducts = async () => {
      try {
        const [prodRes, storesRes] = await Promise.allSettled([
          graphqlRequest(GET_PRODUCTS_QUERY, { filter: { limit: 100 } }),
          graphqlRequest(GET_ALL_STORES_QUERY, { limit: 100 }),
        ])
        const fetchedList = prodRes.status === 'fulfilled' ? prodRes.value?.products?.products : null
        const fetchedStores = storesRes.status === 'fulfilled' ? storesRes.value?.stores?.stores : []
        const storeMap = new Map((Array.isArray(fetchedStores) ? fetchedStores : []).map(s => [String(s.id), s]))

        if (Array.isArray(fetchedList) && fetchedList.length > 0) {
          const enriched = fetchedList.map(p => {
            const matchedStore = p.store || (p.storeId ? storeMap.get(String(p.storeId)) : null)
            return matchedStore ? { ...p, store: matchedStore } : p
          })
          if (typeof window !== 'undefined') {
            localStorage.setItem('gocart_cached_products', JSON.stringify(enriched))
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
  }, [dispatch])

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
  const isAuthenticated = useSelector((state) => state.auth.isAuthenticated)
  const authLoading = useSelector((state) => state.auth.loading)
  const cartSynced = useSelector((state) => state.cart.synced)
  const hasSyncedRef = useRef(false)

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
  }, [isAuthenticated, authLoading, dispatch])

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
      <DialogProvider>
        {children}
      </DialogProvider>
    </Provider>
  )
}