import { setCart } from './cartSlice'

let pendingCount = 0
let syncChain = Promise.resolve()

/**
 * Serializes backend cart mutations and only reconciles Redux with `setCart`
 * once all queued rapid mutations have settled, preventing stale responses
 * from resetting optimistic updates.
 */
export function enqueueCartSync(dispatch, mutationFn) {
    pendingCount += 1

    syncChain = syncChain
        .then(async () => {
            const cartPayload = await mutationFn()
            return cartPayload
        })
        .then((cartPayload) => {
            pendingCount = Math.max(0, pendingCount - 1)
            if (pendingCount === 0 && cartPayload) {
                dispatch(setCart(cartPayload))
            }
        })
        .catch((err) => {
            pendingCount = Math.max(0, pendingCount - 1)
            console.warn('Backend cart sync notice:', err)
        })

    return syncChain
}

/**
 * Resolves once any in-flight backend cart mutations have completed.
 */
export function waitForCartSync() {
    return syncChain
}
