import { NextResponse } from 'next/server'
import {
    COOKIE_NAMES,
    isTokenExpired,
    refreshBackendToken,
    setAuthCookies,
    clearAuthCookies,
} from '@/lib/server/authCookies'

function getWsBaseUrl() {
    const explicit = process.env.WS_BASE_URL || process.env.NEXT_PUBLIC_WS_URL
    if (explicit && explicit.trim()) {
        return explicit.trim().replace(/\/+$/, '')
    }
    const apiBase = (process.env.API_BASE_URL || process.env.NEXT_PUBLIC_API_BASE_URL || '').trim().replace(/\/+$/, '').replace(/\/(graphql|query)$/i, '')
    if (!apiBase || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(apiBase)) {
        return 'ws://localhost:8081'
    }
    return apiBase.replace(/^http:/i, 'ws:').replace(/^https:/i, 'wss:')
}

export async function GET(request) {
    let activeToken = request.cookies.get(COOKIE_NAMES.token)?.value || null
    let activeRefreshToken = request.cookies.get(COOKIE_NAMES.refreshToken)?.value || null
    let pendingCookieUpdate = null
    let shouldClearCookies = false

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
            shouldClearCookies = true
        } else {
            activeToken = null
        }
    } else if (activeToken && isTokenExpired(activeToken)) {
        activeToken = null
    }

    if (!activeToken) {
        const res = NextResponse.json(
            { authenticated: false, token: null, wsUrl: getWsBaseUrl() },
            { status: 401 }
        )
        if (shouldClearCookies) clearAuthCookies(res)
        return res
    }

    const res = NextResponse.json({
        authenticated: true,
        token: activeToken,
        wsUrl: getWsBaseUrl(),
    })
    if (pendingCookieUpdate) {
        setAuthCookies(res, pendingCookieUpdate)
    }
    return res
}
