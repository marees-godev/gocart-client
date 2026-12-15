import { graphqlRequest } from '@/lib/apiClient'
import {
    MY_RECENT_SEARCHES_QUERY,
    RECORD_RECENT_SEARCH_MUTATION,
    DELETE_RECENT_SEARCH_MUTATION,
    CLEAR_MY_RECENT_SEARCHES_MUTATION,
} from '@/lib/graphql/product'

const SESSION_ID_KEY = 'gocart_search_session_id'
export const DEFAULT_RECENT_SEARCH_LIMIT = 12

export function normalizeSearchQuery(raw) {
    return String(raw || '').trim().replace(/\s+/g, ' ')
}

export function getOrCreateSearchSessionId() {
    if (typeof window === 'undefined') return undefined
    let sid = localStorage.getItem(SESSION_ID_KEY)
    if (!sid) {
        sid = typeof crypto !== 'undefined' && crypto.randomUUID
            ? `sess_${crypto.randomUUID()}`
            : `sess_${Math.random().toString(36).slice(2)}_${Date.now()}`
        localStorage.setItem(SESSION_ID_KEY, sid)
    }
    return sid
}

export function clearSearchSessionId() {
    if (typeof window === 'undefined') return
    localStorage.removeItem(SESSION_ID_KEY)
}

export async function fetchRecentSearches({ isAuthenticated, limit = DEFAULT_RECENT_SEARCH_LIMIT }) {
    const sessionId = isAuthenticated ? undefined : getOrCreateSearchSessionId()
    const res = await graphqlRequest(MY_RECENT_SEARCHES_QUERY, {
        ...(sessionId ? { sessionId } : {}),
        limit,
    })
    return Array.isArray(res?.myRecentSearches) ? res.myRecentSearches.slice(0, limit) : []
}

export async function recordRecentSearch({ query, isAuthenticated }) {
    const normalized = normalizeSearchQuery(query)
    if (!normalized) return null
    const sessionId = isAuthenticated ? undefined : getOrCreateSearchSessionId()
    const res = await graphqlRequest(RECORD_RECENT_SEARCH_MUTATION, {
        searchQuery: normalized,
        ...(sessionId ? { sessionId } : {}),
    })
    return res?.recordRecentSearch || null
}

export async function deleteRecentSearch({ id, isAuthenticated }) {
    if (!id) return false
    const sessionId = isAuthenticated ? undefined : getOrCreateSearchSessionId()
    const res = await graphqlRequest(DELETE_RECENT_SEARCH_MUTATION, {
        id: String(id),
        ...(sessionId ? { sessionId } : {}),
    })
    return Boolean(res?.deleteRecentSearch)
}

export async function clearMyRecentSearches({ isAuthenticated }) {
    const sessionId = isAuthenticated ? undefined : getOrCreateSearchSessionId()
    const res = await graphqlRequest(CLEAR_MY_RECENT_SEARCHES_MUTATION, {
        ...(sessionId ? { sessionId } : {}),
    })
    return Boolean(res?.clearMyRecentSearches)
}
