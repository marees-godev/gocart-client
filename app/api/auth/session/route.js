import { NextResponse } from 'next/server'
import {
    COOKIE_NAMES,
    decodeJwtPayload,
    isTokenExpired,
    getTokenExpiresAtMs,
    extractSessionUserFromToken,
    setAuthCookies,
    clearAuthCookies,
    refreshBackendToken,
} from '@/lib/server/authCookies'

export async function GET(request) {
    const token = request.cookies.get(COOKIE_NAMES.token)?.value || null
    const refreshToken = request.cookies.get(COOKIE_NAMES.refreshToken)?.value || null
    const adminKey = request.cookies.get(COOKIE_NAMES.adminKey)?.value || null

    if (adminKey && !token) {
        return NextResponse.json({
            authenticated: true,
            isAdmin: true,
            user: {
                id: 'admin-root',
                name: 'System Administrator',
                email: 'admin@gocart.local',
                role: 'ADMIN',
            },
            expiresAt: null,
        })
    }

    if (!token && !refreshToken) {
        return NextResponse.json({ authenticated: false, user: null, expiresAt: null })
    }

    if ((!token || isTokenExpired(token)) && refreshToken) {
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
            const res = NextResponse.json({ authenticated: false, user: null, expiresAt: null })
            clearAuthCookies(res)
            return res
        }

        // Transient backend error: preserve existing cookies
        const fallbackUser = token ? extractSessionUserFromToken(token) : null
        return NextResponse.json({
            authenticated: Boolean(fallbackUser),
            user: fallbackUser,
            expiresAt: token ? getTokenExpiresAtMs(token) : null,
            transientError: true,
        })
    }

    if (token && isTokenExpired(token) && !refreshToken) {
        const res = NextResponse.json({ authenticated: false, user: null, expiresAt: null })
        clearAuthCookies(res)
        return res
    }

    const payload = decodeJwtPayload(token)
    if (!payload) {
        const res = NextResponse.json({ authenticated: false, user: null, expiresAt: null })
        clearAuthCookies(res)
        return res
    }

    return NextResponse.json({
        authenticated: true,
        user: extractSessionUserFromToken(token),
        expiresAt: getTokenExpiresAtMs(token),
    })
}

export async function POST(request) {
    try {
        const body = await request.json().catch(() => null)
        const adminKey = typeof body?.adminKey === 'string' ? body.adminKey.trim() : ''

        if (!adminKey) {
            return NextResponse.json({ error: 'Missing adminKey' }, { status: 400 })
        }

        const res = NextResponse.json({
            authenticated: true,
            isAdmin: true,
            user: {
                id: 'admin-root',
                name: 'System Administrator',
                email: 'admin@gocart.local',
                role: 'ADMIN',
            },
        })
        setAuthCookies(res, { adminKey })
        return res
    } catch {
        return NextResponse.json({ error: 'Invalid session request' }, { status: 400 })
    }
}
