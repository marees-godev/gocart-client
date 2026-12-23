let cachedWsAuth = null
let inFlightWsAuthPromise = null
const failedWsBases = new Map() // wsBaseUrl -> failedAt timestamp
const WS_FAILURE_COOLDOWN_MS = 60 * 1000

async function getSharedWsToken() {
    const now = Date.now()
    if (cachedWsAuth && cachedWsAuth.expiresAt > now) {
        return cachedWsAuth
    }
    if (inFlightWsAuthPromise) {
        return inFlightWsAuthPromise
    }

    inFlightWsAuthPromise = (async () => {
        try {
            const tokenRes = await fetch('/api/auth/ws-token', { credentials: 'include' })
            const tokenData = await tokenRes.json().catch(() => null)
            if (!tokenRes.ok || !tokenData?.token) {
                return null
            }
            const entry = {
                token: tokenData.token,
                wsUrl: tokenData.wsUrl,
                expiresAt: Date.now() + 60 * 1000,
            }
            cachedWsAuth = entry
            return entry
        } catch {
            return null
        } finally {
            inFlightWsAuthPromise = null
        }
    })()

    return inFlightWsAuthPromise
}

export function clearWsTokenCache() {
    cachedWsAuth = null
    failedWsBases.clear()
}

export function buildDeliveryTrackingWsUrl(wsBaseUrl, { orderId, deliveryId, trackingNumber, token } = {}) {
    const base = String(wsBaseUrl || 'ws://localhost:8081').trim().replace(/\/+$/, '')
    let path = '/ws/deliveries/tracking'
    const params = new URLSearchParams()

    if (orderId) {
        path = `/ws/orders/${encodeURIComponent(String(orderId))}/tracking`
    } else if (trackingNumber) {
        path = `/ws/deliveries/${encodeURIComponent(String(trackingNumber))}/tracking`
    } else if (deliveryId) {
        params.set('delivery_id', String(deliveryId))
    }

    if (token) {
        params.set('token', String(token))
    }

    const qs = params.toString()
    return `${base}${path}${qs ? `?${qs}` : ''}`
}

export function normalizeTrackingEvent(raw) {
    if (!raw || typeof raw !== 'object') return null

    const trackingUpdates = Array.isArray(raw.tracking_updates)
        ? raw.tracking_updates.map((u, idx) => ({
            id: u.id || `ws-${idx}-${u.created_at || Date.now()}`,
            status: u.status,
            location: u.location || null,
            notes: u.notes || null,
            createdAt: u.created_at || u.createdAt || new Date().toISOString(),
        }))
        : null

    return {
        eventType: raw.event_type || raw.eventType || '',
        deliveryId: raw.delivery_id || raw.deliveryId || null,
        orderId: raw.order_id || raw.orderId || null,
        trackingNumber: raw.tracking_number || raw.trackingNumber || null,
        deliveryPartner: raw.delivery_partner || raw.deliveryPartner || null,
        previousStatus: raw.previous_status || raw.previousStatus || null,
        status: raw.status || null,
        location: raw.location || null,
        notes: raw.notes || null,
        estimatedDeliveryAt: raw.estimated_delivery || raw.estimatedDeliveryAt || null,
        deliveredAt: raw.actual_delivery || raw.deliveredAt || null,
        trackingUpdates,
        error: raw.error || null,
        code: raw.code || null,
        timestamp: raw.timestamp || new Date().toISOString(),
    }
}

export function connectDeliveryTrackingSocket({
    orderId,
    deliveryId,
    trackingNumber,
    onEvent,
    onStatusChange,
    onError,
} = {}) {
    if (typeof window === 'undefined' || (!orderId && !deliveryId && !trackingNumber)) {
        return () => {}
    }

    let closedByCaller = false
    let socket = null
    let retryTimer = null
    let retryCount = 0
    let everOpened = false
    const MAX_RETRIES = 3

    const connect = async () => {
        if (closedByCaller) return
        onStatusChange?.('connecting')

        try {
            const tokenData = await getSharedWsToken()
            if (!tokenData?.token) {
                onStatusChange?.('disconnected')
                return
            }

            const baseKey = String(tokenData.wsUrl || '').trim()
            const lastFailedAt = failedWsBases.get(baseKey)
            if (lastFailedAt && Date.now() - lastFailedAt < WS_FAILURE_COOLDOWN_MS) {
                onStatusChange?.('unavailable')
                return
            }

            if (closedByCaller) return
            const wsUrl = buildDeliveryTrackingWsUrl(tokenData.wsUrl, {
                orderId,
                deliveryId,
                trackingNumber,
                token: tokenData.token,
            })

            socket = new WebSocket(wsUrl)

            socket.onopen = () => {
                everOpened = true
                retryCount = 0
                failedWsBases.delete(baseKey)
                onStatusChange?.('connected')
            }

            socket.onmessage = (msg) => {
                try {
                    const parsed = JSON.parse(msg.data)
                    const normalized = normalizeTrackingEvent(parsed)
                    if (!normalized) return
                    if (normalized.eventType === 'delivery.error' || normalized.error) {
                        onError?.(normalized.error || 'Delivery tracking error', normalized.code)
                        return
                    }
                    onEvent?.(normalized)
                } catch {
                    // Ignore malformed frames
                }
            }

            socket.onerror = () => {
                onStatusChange?.('error')
            }

            socket.onclose = () => {
                if (closedByCaller) {
                    onStatusChange?.('disconnected')
                    return
                }
                // If the initial handshake never succeeded (e.g., WS port not exposed),
                // do not spam retries across all order cards.
                if (!everOpened) {
                    failedWsBases.set(baseKey, Date.now())
                    onStatusChange?.('unavailable')
                    return
                }
                onStatusChange?.('disconnected')
                if (retryCount < MAX_RETRIES) {
                    const delayMs = Math.min(1000 * 2 ** retryCount, 8000)
                    retryCount += 1
                    retryTimer = setTimeout(connect, delayMs)
                }
            }
        } catch {
            onStatusChange?.('error')
        }
    }

    connect()

    return () => {
        closedByCaller = true
        if (retryTimer) clearTimeout(retryTimer)
        if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) {
            socket.close()
        }
    }
}
