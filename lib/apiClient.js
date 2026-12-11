const rawBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:5000'
const API_BASE_URL = rawBaseUrl.trim().replace(/\/+$/, '')
export const GRAPHQL_ENDPOINT = API_BASE_URL.endsWith('/graphql') || API_BASE_URL.endsWith('/query')
    ? API_BASE_URL
    : `${API_BASE_URL}/query`

// Minimum cookie lifetime (30 days) so middleware does not redirect before client refresh runs
const SESSION_COOKIE_MIN_MAX_AGE = 60 * 60 * 24 * 30

export function decodeJwtPayload(token) {
    if (!token || typeof token !== 'string') return null
    try {
        const parts = token.split('.')
        if (parts.length < 2 || !parts[1]) return null
        let base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/')
        const pad = base64.length % 4
        if (pad) {
            base64 += '='.repeat(4 - pad)
        }
        return JSON.parse(atob(base64))
    } catch {
        return null
    }
}

export function setAuthCookie(token, expiresIn) {
    if (typeof document === 'undefined' || !token) return
    const parsedExpires = Number(expiresIn)
    const maxAge = Number.isFinite(parsedExpires) && parsedExpires > 0
        ? Math.max(parsedExpires, SESSION_COOKIE_MIN_MAX_AGE)
        : SESSION_COOKIE_MIN_MAX_AGE
    document.cookie = `token=${token}; path=/; max-age=${maxAge}; SameSite=Lax`
}

export function clearAuthStorage({ notify = false } = {}) {
    if (typeof window === 'undefined') return
    localStorage.removeItem('token')
    localStorage.removeItem('refreshToken')
    localStorage.removeItem('user')
    document.cookie = 'token=; Max-Age=0; path=/;'
    if (notify) {
        window.dispatchEvent(new CustomEvent('auth:session-expired'))
    }
}

// Check if a JWT token is expired or about to expire (within 30 seconds)
export function isTokenExpired(token) {
    if (!token) return true
    const payload = decodeJwtPayload(token)
    if (!payload) return true
    if (!payload.exp) return false
    // Expired if current time in seconds is within 30s of payload.exp
    return Date.now() >= (payload.exp - 30) * 1000
}

// Global promise to prevent duplicate concurrent refresh requests
let refreshPromise = null

export async function refreshAuthToken() {
    if (typeof window === 'undefined') return null

    const storedRefreshToken = localStorage.getItem('refreshToken')
    if (!storedRefreshToken) return null

    // If a refresh is already in-flight, return the existing promise
    if (refreshPromise) return refreshPromise

    refreshPromise = (async () => {
        try {
            const refreshQuery = `
                mutation RefreshToken($input: RefreshTokenInput!) {
                    refreshToken(input: $input) {
                        token
                        refreshToken
                        role
                        tokenType
                        expiresIn
                    }
                }
            `

            const response = await fetch(GRAPHQL_ENDPOINT, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    query: refreshQuery,
                    variables: {
                        input: { refreshToken: storedRefreshToken }
                    }
                })
            })

            const result = await response.json().catch(() => null)
            const authPayload = result?.data?.refreshToken

            if (authPayload?.token) {
                // Update new tokens in localStorage
                localStorage.setItem('token', authPayload.token)
                if (authPayload.refreshToken) {
                    localStorage.setItem('refreshToken', authPayload.refreshToken)
                }

                // Update session cookie for middleware with long-lived max-age
                setAuthCookie(authPayload.token, authPayload.expiresIn)

                window.dispatchEvent(
                    new CustomEvent('auth:token-refreshed', {
                        detail: { token: authPayload.token }
                    })
                )

                return authPayload.token
            }

            // Only clear stored session when the server explicitly rejects the refresh token.
            // Transient failures (network offline, 5xx, gateway timeouts) must NOT log the user out.
            const errorMessage = result?.errors?.map((e) => e.message).join(', ') || ''
            const isExplicitAuthRejection =
                response.status === 401 ||
                response.status === 403 ||
                (Array.isArray(result?.errors) &&
                    result.errors.length > 0 &&
                    /expired|unauthorized|invalid|unauthenticated|revoked|not found|jwt|token/i.test(errorMessage))

            if (isExplicitAuthRejection) {
                console.warn('Refresh token rejected by server, clearing session:', errorMessage || response.status)
                clearAuthStorage({ notify: true })
            } else {
                console.warn('Transient failure refreshing token (keeping refreshToken):', response.status, errorMessage)
            }

            return null
        } catch (err) {
            // Network errors (e.g. offline, PC waking up, backend unreachable) are transient - keep refreshToken
            console.warn('Network/transient error while refreshing authentication token:', err)
            return null
        } finally {
            refreshPromise = null
        }
    })()

    return refreshPromise
}

export async function graphqlRequest(query, variables = {}, options = {}, isRetry = false) {
    let token = typeof window !== 'undefined' ? localStorage.getItem('token') : null

    // Proactively refresh token if expired
    if (token && isTokenExpired(token)) {
        const refreshed = await refreshAuthToken()
        if (refreshed) {
            token = refreshed
        } else {
            // Do not send an expired Bearer token, but preserve refreshToken/user on transient errors
            token = null
        }
    } else if (!token && typeof window !== 'undefined' && localStorage.getItem('refreshToken')) {
        const refreshed = await refreshAuthToken()
        if (refreshed) {
            token = refreshed
        }
    }

    // Only attach X-Admin-Key if explicitly requested or if no user/merchant token is present
    const adminKey = options.adminKey || (options.requireAdmin ? (typeof window !== 'undefined' ? localStorage.getItem('adminKey') || process.env.NEXT_PUBLIC_ADMIN_KEY : process.env.NEXT_PUBLIC_ADMIN_KEY) : null)

    // Extract any File / Blob objects in variables for GraphQL Multipart Request Spec
    const extractFiles = (value, path = 'variables', files = []) => {
        if (typeof File !== 'undefined' && value instanceof File) {
            files.push({ path, file: value })
            return null
        }
        if (typeof Blob !== 'undefined' && value instanceof Blob) {
            files.push({ path, file: value })
            return null
        }
        if (Array.isArray(value)) {
            return value.map((item, idx) => extractFiles(item, `${path}.${idx}`, files))
        }
        if (value && typeof value === 'object' && Object.prototype.toString.call(value) === '[object Object]') {
            const clone = {}
            for (const key of Object.keys(value)) {
                clone[key] = extractFiles(value[key], `${path}.${key}`, files)
            }
            return clone
        }
        return value
    }

    const extractedFiles = []
    const sanitizedVariables = extractFiles(variables, 'variables', extractedFiles)
    const isMultipart = extractedFiles.length > 0 && typeof FormData !== 'undefined'

    const headers = {
        ...(!isMultipart ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(!token && adminKey ? { 'X-Admin-Key': adminKey } : {}),
        ...options.headers,
    }

    try {
        // Sanitize non-breaking spaces (\u00A0) that cause GraphQL syntax errors
        const cleanQuery = typeof query === 'string' ? query.replace(/\u00A0/g, ' ') : query

        let requestBody
        if (isMultipart) {
            const formData = new FormData()
            formData.append('operations', JSON.stringify({
                query: cleanQuery,
                variables: sanitizedVariables,
            }))
            const fileMap = {}
            extractedFiles.forEach((entry, idx) => {
                fileMap[String(idx)] = [entry.path]
            })
            formData.append('map', JSON.stringify(fileMap))
            extractedFiles.forEach((entry, idx) => {
                const filename = entry.file?.name || `upload-${idx}.png`
                formData.append(String(idx), entry.file, filename)
            })
            requestBody = formData
        } else {
            requestBody = JSON.stringify({
                query: cleanQuery,
                variables,
            })
        }

        const response = await fetch(GRAPHQL_ENDPOINT, {
            method: 'POST',
            headers,
            body: requestBody,
            ...options
        })

        // Check for HTTP 401 Unauthorized
        if (response.status === 401) {
            if (!isRetry && typeof window !== 'undefined' && localStorage.getItem('refreshToken')) {
                const newToken = await refreshAuthToken()
                if (newToken) {
                    return graphqlRequest(query, variables, options, true)
                }
                // If refreshAuthToken failed transiently, refreshToken is still in localStorage;
                // only clear session if refreshToken was already invalidated or this was a retry.
                if (!localStorage.getItem('refreshToken')) {
                    clearAuthStorage({ notify: true })
                }
            } else if (isRetry) {
                clearAuthStorage({ notify: true })
            }

            const authError = new Error('Unauthorized session. Please log in again.')
            authError.isAuthError = true
            throw authError
        }

        const result = await response.json().catch(() => null)

        if (!result) {
            throw new Error(`Server returned non-JSON response (${response.status} ${response.statusText})`)
        }

        // Check GraphQL errors
        if (result.errors && result.errors.length > 0) {
            const errorMessage = result.errors.map(e => e.message).join(', ')

            // Check if error is related to expired or invalid token or missing authentication
            const isTokenError = /expired|invalid token|unauthenticated|authentication required|not authenticated|jwt/i.test(errorMessage)
            const isAuthError = isTokenError || /unauthorized/i.test(errorMessage)
            if (isAuthError) {
                if (!isRetry && typeof window !== 'undefined' && localStorage.getItem('refreshToken')) {
                    const newToken = await refreshAuthToken()
                    if (newToken) {
                        return graphqlRequest(query, variables, options, true)
                    }
                } else if (isRetry && isTokenError) {
                    // Only clear session on retry if the token itself is still rejected as invalid/expired
                    clearAuthStorage({ notify: true })
                }
            }

            const error = new Error(errorMessage || 'GraphQL Request Failed')
            error.isAuthError = isAuthError
            throw error
        }

        if (!response.ok) {
            const errorMessage = result.message || result.error || `Request failed (${response.status} ${response.statusText})`
            throw new Error(errorMessage)
        }

        if (!result.data) {
            throw new Error(result.message || result.error || 'Server returned an empty data payload')
        }

        return result.data
    } catch (error) {
        const isAuthNotice = error.isAuthError || /expired|unauthorized|invalid token|unauthenticated|authentication required|not authenticated|jwt/i.test(error?.message || '')
        if (isAuthNotice) {
            console.warn('GraphQL Authentication Notice:', error.message)
        } else {
            console.error('GraphQL Error:', error)
        }

        if (error.name === 'TypeError' && error.message === 'Failed to fetch') {
            throw new Error(`Unable to reach backend at "${GRAPHQL_ENDPOINT}". Check if the backend is running and the URL in .env.local is valid.`)
        }
        throw error
    }
}
