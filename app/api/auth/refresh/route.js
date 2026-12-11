import { NextResponse } from 'next/server'
import {
    COOKIE_NAMES,
    getTokenExpiresAtMs,
    extractSessionUserFromToken,
    setAuthCookies,
    clearAuthCookies,
    refreshBackendToken,
} from '@/lib/server/authCookies'

export async function POST(request) {
    const refreshToken = request.cookies.get(COOKIE_NAMES.refreshToken)?.value || null
    if (!refreshToken) {
        return NextResponse.json({ authenticated: false, rejected: true }, { status: 401 })
    }

    const refreshed = await refreshBackendToken(refreshToken)
    if (refreshed.ok && refreshed.authPayload?.token) {
        const nextToken = refreshed.authPayload.token
        const nextRefresh = refreshed.authPayload.refreshToken || refreshToken
        const user = extractSessionUserFromToken(nextToken, refreshed.authPayload.role)
        const expiresAt = getTokenExpiresAtMs(nextToken, refreshed.authPayload.expiresIn)

        const res = NextResponse.json({ authenticated: true, user, expiresAt })
        setAuthCookies(res, {
            token: nextToken,
            refreshToken: nextRefresh,
            expiresIn: refreshed.authPayload.expiresIn,
        })
        return res
    }

    if (refreshed.isExplicitAuthRejection) {
        const res = NextResponse.json(
            { authenticated: false, rejected: true, error: refreshed.errorMessage || 'Refresh token rejected' },
            { status: 401 }
        )
        clearAuthCookies(res)
        return res
    }

    return NextResponse.json(
        { authenticated: false, transient: true, error: refreshed.errorMessage || 'Backend unavailable' },
        { status: 503 }
    )
}
