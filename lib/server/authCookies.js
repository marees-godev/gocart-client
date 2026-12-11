const rawBaseUrl = process.env.API_BASE_URL || process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:5000'
const API_BASE_URL = rawBaseUrl.trim().replace(/\/+$/, '')

export const BACKEND_GRAPHQL_ENDPOINT =
    API_BASE_URL.endsWith('/graphql') || API_BASE_URL.endsWith('/query')
        ? API_BASE_URL
        : `${API_BASE_URL}/query`

export const COOKIE_NAMES = {
    token: 'token',
    refreshToken: 'refreshToken',
    adminKey: 'adminKey',
}

// Minimum cookie lifetime (30 days) so middleware/session survives short access-token expiry until refresh runs
const SESSION_COOKIE_MIN_MAX_AGE = 60 * 60 * 24 * 30
const IS_PROD = process.env.NODE_ENV === 'production'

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
        return JSON.parse(Buffer.from(base64, 'base64').toString('utf8'))
    } catch {
        return null
    }
}

export function isTokenExpired(token) {
    if (!token) return true
    const payload = decodeJwtPayload(token)
    if (!payload) return true
    if (!payload.exp) return false
    return Date.now() >= (payload.exp - 30) * 1000
}

export function getTokenExpiresAtMs(token, expiresIn) {
    const payload = decodeJwtPayload(token)
    if (payload?.exp) {
        return payload.exp * 1000
    }
    const parsed = Number(expiresIn)
    if (Number.isFinite(parsed) && parsed > 0) {
        return Date.now() + parsed * 1000
    }
    return null
}

export function extractSessionUserFromToken(token, fallbackRole = 'CUSTOMER') {
    const payload = decodeJwtPayload(token)
    if (!payload) return null
    return {
        id: payload.user_id || payload.userId || payload.id || payload.sub || '',
        name: payload.name || payload.username || payload.email?.split('@')[0] || 'User',
        firstName: payload.first_name || payload.firstName || '',
        lastName: payload.last_name || payload.lastName || '',
        username: payload.username || '',
        email: payload.email || '',
        role: payload.role || fallbackRole,
    }
}

export function setAuthCookies(response, { token, refreshToken, expiresIn, adminKey } = {}) {
    const parsedExpires = Number(expiresIn)
    const tokenMaxAge =
        Number.isFinite(parsedExpires) && parsedExpires > 0
            ? Math.max(parsedExpires, SESSION_COOKIE_MIN_MAX_AGE)
            : SESSION_COOKIE_MIN_MAX_AGE

    if (token) {
        response.cookies.set(COOKIE_NAMES.token, token, {
            httpOnly: true,
            secure: IS_PROD,
            sameSite: 'lax',
            path: '/',
            maxAge: tokenMaxAge,
        })
    }

    if (refreshToken) {
        response.cookies.set(COOKIE_NAMES.refreshToken, refreshToken, {
            httpOnly: true,
            secure: IS_PROD,
            sameSite: 'lax',
            path: '/',
            maxAge: SESSION_COOKIE_MIN_MAX_AGE,
        })
    }

    if (adminKey) {
        response.cookies.set(COOKIE_NAMES.adminKey, adminKey, {
            httpOnly: true,
            secure: IS_PROD,
            sameSite: 'lax',
            path: '/',
            maxAge: SESSION_COOKIE_MIN_MAX_AGE,
        })
    }
}

export function clearAuthCookies(response) {
    for (const name of Object.values(COOKIE_NAMES)) {
        response.cookies.set(name, '', {
            httpOnly: true,
            secure: IS_PROD,
            sameSite: 'lax',
            path: '/',
            maxAge: 0,
        })
    }
}

export async function refreshBackendToken(storedRefreshToken) {
    if (!storedRefreshToken) {
        return { ok: false, status: 401, isExplicitAuthRejection: true, errorMessage: 'Missing refresh token' }
    }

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

    try {
        const response = await fetch(BACKEND_GRAPHQL_ENDPOINT, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                query: refreshQuery,
                variables: { input: { refreshToken: storedRefreshToken } },
            }),
        })

        const result = await response.json().catch(() => null)
        const authPayload = result?.data?.refreshToken

        if (authPayload?.token) {
            return { ok: true, status: response.status, authPayload }
        }

        const errorMessage = result?.errors?.map((e) => e.message).join(', ') || ''
        const isExplicitAuthRejection =
            response.status === 401 ||
            response.status === 403 ||
            (Array.isArray(result?.errors) &&
                result.errors.length > 0 &&
                /expired|unauthorized|invalid|unauthenticated|revoked|not found|jwt|token/i.test(errorMessage))

        return {
            ok: false,
            status: response.status,
            isExplicitAuthRejection,
            errorMessage,
        }
    } catch (err) {
        return {
            ok: false,
            status: 503,
            isExplicitAuthRejection: false,
            errorMessage: err?.message || 'Network error refreshing token',
        }
    }
}

/**
 * Inspects a GraphQL `data` object for any auth payload containing `token`
 * (e.g. login, register, googleAuth, facebookAuth, refreshToken), extracts the
 * tokens for HttpOnly cookie storage, and strips raw tokens from the client payload.
 */
export function sanitizeAuthPayloads(data) {
    if (!data || typeof data !== 'object') {
        return { sanitizedData: data, extractedAuth: null }
    }

    let extractedAuth = null
    const cloned = Array.isArray(data) ? [...data] : { ...data }

    for (const key of Object.keys(cloned)) {
        const val = cloned[key]
        if (val && typeof val === 'object' && typeof val.token === 'string' && val.token.length > 0) {
            extractedAuth = {
                token: val.token,
                refreshToken: val.refreshToken || null,
                expiresIn: val.expiresIn,
                role: val.role,
            }

            const sessionUser = extractSessionUserFromToken(val.token, val.role)
            const expiresAt = getTokenExpiresAtMs(val.token, val.expiresIn)
            const { token: _t, refreshToken: _rt, ...safeFields } = val

            cloned[key] = {
                ...safeFields,
                authenticated: true,
                expiresAt,
                sessionUser,
            }
        }
    }

    return { sanitizedData: cloned, extractedAuth }
}
