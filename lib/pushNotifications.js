import { graphqlRequest } from '@/lib/apiClient'
import {
    GET_VAPID_PUBLIC_KEY_QUERY,
    REGISTER_PUSH_SUBSCRIPTION_MUTATION,
} from '@/lib/graphql/notification'

export function isPushSupported() {
    return (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        'serviceWorker' in navigator &&
        'PushManager' in window
    )
}

export function urlBase64ToUint8Array(base64String) {
    const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
    const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
    const rawData = window.atob(base64)
    const outputArray = new Uint8Array(rawData.length)
    for (let i = 0; i < rawData.length; ++i) {
        outputArray[i] = rawData.charCodeAt(i)
    }
    return outputArray
}

/**
 * Requests browser notification permission, registers `/sw.js`, and optionally
 * registers the Web Push subscription with the backend when authenticated.
 */
export async function enableBrowserPush({ isAuthenticated = true } = {}) {
    if (!isPushSupported()) {
        throw new Error('Web Push notifications are not supported in this browser')
    }

    const permission = await Notification.requestPermission()
    if (permission !== 'granted') {
        return { permission, subscription: null }
    }

    const registration = await navigator.serviceWorker.register('/sw.js')
    await navigator.serviceWorker.ready

    if (!isAuthenticated) {
        return { permission, subscription: null }
    }

    const vapidRes = await graphqlRequest(GET_VAPID_PUBLIC_KEY_QUERY)
    const publicKey = vapidRes?.vapidPublicKey?.publicKey
    if (!publicKey) {
        throw new Error('Server VAPID public key is not configured')
    }

    const pushSub = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
    })

    const raw = pushSub.toJSON()
    const regRes = await graphqlRequest(REGISTER_PUSH_SUBSCRIPTION_MUTATION, {
        input: {
            endpoint: raw.endpoint,
            p256dh: raw.keys?.p256dh || '',
            auth: raw.keys?.auth || '',
            userAgent: navigator.userAgent,
            deviceName: navigator.platform || 'Web Browser',
        },
    })

    return {
        permission,
        subscription: regRes?.registerPushSubscription || null,
    }
}
