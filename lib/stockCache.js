import { graphqlRequest } from './apiClient'
import { GET_STOCK_QUERY } from './graphql/inventory'

const STOCK_CACHE_TTL_MS = 60 * 1000
const STORAGE_KEY = 'gocart_stock_cache_v1'
const stockStore = new Map()
const pendingResolvers = new Map()
let queuedIds = new Set()
let flushTimer = null
let storageLoaded = false

function makeKey(productId, variantId = null) {
    return `${String(productId)}:${variantId ? String(variantId) : ''}`
}

function loadFromSessionStorage() {
    if (storageLoaded || typeof window === 'undefined') return
    storageLoaded = true
    try {
        const raw = sessionStorage.getItem(STORAGE_KEY)
        if (!raw) return
        const parsed = JSON.parse(raw)
        if (parsed && typeof parsed === 'object') {
            const now = Date.now()
            for (const [k, entry] of Object.entries(parsed)) {
                if (entry && now - entry.ts < STOCK_CACHE_TTL_MS) {
                    stockStore.set(k, entry)
                }
            }
        }
    } catch {
        // Ignore storage errors
    }
}

function persistToSessionStorage() {
    if (typeof window === 'undefined') return
    try {
        const obj = {}
        const now = Date.now()
        for (const [k, entry] of stockStore.entries()) {
            if (entry && now - entry.ts < STOCK_CACHE_TTL_MS) {
                obj[k] = entry
            }
        }
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(obj))
    } catch {
        // Ignore storage quota errors
    }
}

export function getCachedStock(productId, variantId = null) {
    if (!productId) return null
    loadFromSessionStorage()
    const key = makeKey(productId, variantId)
    const entry = stockStore.get(key)
    if (!entry) return null
    if (Date.now() - entry.ts > STOCK_CACHE_TTL_MS) {
        stockStore.delete(key)
        return null
    }
    return entry.data
}

export function setCachedStock(productId, variantId = null, data) {
    if (!productId || !data) return
    loadFromSessionStorage()
    stockStore.set(makeKey(productId, variantId), {
        data,
        ts: Date.now(),
    })
    persistToSessionStorage()
}

function resolveProductWaiters(productId, stockData) {
    const idStr = String(productId)
    const waiters = pendingResolvers.get(idStr)
    if (waiters) {
        pendingResolvers.delete(idStr)
        waiters.forEach((resolve) => resolve(stockData))
    }
}

async function executeBatchChunk(ids) {
    if (!ids.length) return
    const safePairs = ids.map((id, idx) => ({
        alias: `s${idx}`,
        id: String(id),
    }))

    const fields = safePairs
        .map(({ alias, id }) => `${alias}: stock(productId: ${JSON.stringify(id)}) { productId availableQuantity reservedQuantity }`)
        .join('\n  ')

    const batchQuery = `query BatchStock {\n  ${fields}\n}`

    try {
        const res = await graphqlRequest(batchQuery)
        if (res && typeof res === 'object') {
            safePairs.forEach(({ alias, id }) => {
                const st = res[alias]
                if (st && typeof st.availableQuantity === 'number') {
                    setCachedStock(id, null, st)
                    resolveProductWaiters(id, st)
                } else {
                    resolveProductWaiters(id, null)
                }
            })
            return
        }
    } catch {
        // Fallback to individual queries if batch fails
    }

    await Promise.allSettled(
        safePairs.map(async ({ id }) => {
            try {
                const r = await graphqlRequest(GET_STOCK_QUERY, { productId: id })
                const st = r?.stock
                if (st && typeof st.availableQuantity === 'number') {
                    setCachedStock(id, null, st)
                    resolveProductWaiters(id, st)
                } else {
                    resolveProductWaiters(id, null)
                }
            } catch {
                resolveProductWaiters(id, null)
            }
        })
    )
}

async function flushQueuedStock() {
    flushTimer = null
    const ids = Array.from(queuedIds)
    queuedIds.clear()
    if (!ids.length) return

    // Batch in chunks of 35 to keep GraphQL payload compact
    const chunks = []
    for (let i = 0; i < ids.length; i += 35) {
        chunks.push(ids.slice(i, i + 35))
    }
    await Promise.allSettled(chunks.map((chunk) => executeBatchChunk(chunk)))
}

export function requestBatchStock(productId) {
    if (!productId) return Promise.resolve(null)
    const cached = getCachedStock(productId, null)
    if (cached && typeof cached.availableQuantity === 'number') {
        return Promise.resolve(cached)
    }

    const idStr = String(productId)
    return new Promise((resolve) => {
        if (!pendingResolvers.has(idStr)) {
            pendingResolvers.set(idStr, [])
        }
        pendingResolvers.get(idStr).push(resolve)
        queuedIds.add(idStr)

        if (!flushTimer) {
            flushTimer = setTimeout(flushQueuedStock, 20)
        }
    })
}

export function prefetchBatchStock(productIds = []) {
    if (!Array.isArray(productIds) || productIds.length === 0) return
    const uncached = productIds
        .map((id) => String(id))
        .filter((id) => id && !getCachedStock(id, null))
    if (uncached.length === 0) return

    uncached.forEach((id) => queuedIds.add(id))
    if (!flushTimer) {
        flushTimer = setTimeout(flushQueuedStock, 10)
    }
}
