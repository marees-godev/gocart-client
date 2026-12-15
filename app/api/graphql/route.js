import { NextResponse } from 'next/server'
import {
    BACKEND_GRAPHQL_ENDPOINT,
    COOKIE_NAMES,
    isTokenExpired,
    setAuthCookies,
    clearAuthCookies,
    refreshBackendToken,
    sanitizeAuthPayloads,
} from '@/lib/server/authCookies'

const AUTH_ERROR_PATTERN =
    /expired|invalid token|unauthenticated|authentication required|not authenticated|jwt|unauthorized/i

export async function POST(request) {
    let activeToken = request.cookies.get(COOKIE_NAMES.token)?.value || null
    let activeRefreshToken = request.cookies.get(COOKIE_NAMES.refreshToken)?.value || null
    const cookieAdminKey = request.cookies.get(COOKIE_NAMES.adminKey)?.value || null
    const requireAdmin = request.headers.get('x-require-admin') === 'true'
    const activeAdminKey = requireAdmin ? cookieAdminKey || process.env.ADMIN_KEY || null : null

    let pendingCookieUpdate = null
    let shouldClearCookies = false

    // Proactively refresh expired/missing access token when refreshToken cookie exists
    if ((!activeToken || isTokenExpired(activeToken)) && activeRefreshToken) {
        const refreshed = await refreshBackendToken(activeRefreshToken)
        if (refreshed.ok && refreshed.authPayload?.token) {
            activeToken = refreshed.authPayload.token
            activeRefreshToken = refreshed.authPayload.refreshToken || activeRefreshToken
            pendingCookieUpdate = {
                token: activeToken,
                refreshToken: activeRefreshToken,
                expiresIn: refreshed.authPayload.expiresIn,
            }
        } else if (refreshed.isExplicitAuthRejection) {
            activeToken = null
            activeRefreshToken = null
            shouldClearCookies = true
        } else {
            // Transient failure: do not send expired Bearer token
            activeToken = null
        }
    } else if (activeToken && isTokenExpired(activeToken)) {
        activeToken = null
    }

    const contentType = request.headers.get('content-type') || ''
    const isMultipart = contentType.includes('multipart/form-data')

    let rawJsonBody = null
    let formDataBody = null

    if (isMultipart) {
        formDataBody = await request.formData()
    } else {
        rawJsonBody = await request.text()
    }

    const forwardHeaders = (tokenToUse) => {
        const headers = {}
        if (!isMultipart) {
            headers['Content-Type'] = 'application/json'
        }
        if (tokenToUse) {
            headers['Authorization'] = `Bearer ${tokenToUse}`
        } else if (activeAdminKey) {
            headers['X-Admin-Key'] = activeAdminKey
        }
        return headers
    }

    const executeBackendFetch = async (tokenToUse) => {
        return fetch(BACKEND_GRAPHQL_ENDPOINT, {
            method: 'POST',
            headers: forwardHeaders(tokenToUse),
            body: isMultipart ? formDataBody : rawJsonBody,
        })
    }

    try {
        let backendResponse = await executeBackendFetch(activeToken)
        let result = await backendResponse.json().catch(() => null)

        const hasGraphqlAuthError =
            Array.isArray(result?.errors) &&
            result.errors.some((e) => AUTH_ERROR_PATTERN.test(e?.message || ''))

        // Retry once on 401 or GraphQL auth error if we have a refreshToken
        if ((backendResponse.status === 401 || hasGraphqlAuthError) && activeRefreshToken) {
            const refreshed = await refreshBackendToken(activeRefreshToken)
            if (refreshed.ok && refreshed.authPayload?.token) {
                activeToken = refreshed.authPayload.token
                activeRefreshToken = refreshed.authPayload.refreshToken || activeRefreshToken
                pendingCookieUpdate = {
                    token: activeToken,
                    refreshToken: activeRefreshToken,
                    expiresIn: refreshed.authPayload.expiresIn,
                }
                shouldClearCookies = false

                backendResponse = await executeBackendFetch(activeToken)
                result = await backendResponse.json().catch(() => null)
            } else if (refreshed.isExplicitAuthRejection) {
                shouldClearCookies = true
                pendingCookieUpdate = null
            }
        }

        if (!result) {
            const res = NextResponse.json(
                {
                    errors: [
                        {
                            message: `Server returned non-JSON response (${backendResponse.status} ${backendResponse.statusText})`,
                        },
                    ],
                },
                { status: backendResponse.status || 502 }
            )
            if (shouldClearCookies) clearAuthCookies(res)
            else if (pendingCookieUpdate) setAuthCookies(res, pendingCookieUpdate)
            return res
        }

        // Intercept any auth mutation payload (login, register, googleAuth, facebookAuth, etc.)
        if (result.data) {
            if (Object.prototype.hasOwnProperty.call(result.data, 'logout')) {
                shouldClearCookies = true
                pendingCookieUpdate = null
            }
            const { sanitizedData, extractedAuth } = sanitizeAuthPayloads(result.data)
            result = { ...result, data: sanitizedData }
            if (extractedAuth?.token) {
                pendingCookieUpdate = {
                    token: extractedAuth.token,
                    refreshToken: extractedAuth.refreshToken || activeRefreshToken,
                    expiresIn: extractedAuth.expiresIn,
                }
                shouldClearCookies = false
            }
        }

        const res = NextResponse.json(result, { status: backendResponse.status })
        if (shouldClearCookies) {
            clearAuthCookies(res)
        } else if (pendingCookieUpdate) {
            setAuthCookies(res, pendingCookieUpdate)
        }
        return res
    } catch (err) {
        const res = NextResponse.json(
            {
                errors: [
                    {
                        message: `Unable to reach backend at "${BACKEND_GRAPHQL_ENDPOINT}". ${err?.message || ''}`.trim(),
                    },
                ],
            },
            { status: 502 }
        )
        if (shouldClearCookies) clearAuthCookies(res)
        return res
    }
}
