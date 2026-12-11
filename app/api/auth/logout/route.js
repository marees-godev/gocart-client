import { NextResponse } from 'next/server'
import { clearAuthCookies } from '@/lib/server/authCookies'

export async function POST() {
    const res = NextResponse.json({ ok: true })
    clearAuthCookies(res)
    return res
}
