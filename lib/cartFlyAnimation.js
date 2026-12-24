'use client'

/**
 * Animates a signature GoCart green dot from a clicked Add-to-Cart button
 * to the navbar cart icon, then triggers a subtle cart bump.
 * Respects prefers-reduced-motion and skips if target elements aren't visible.
 */
export function flyGreenDotToCart(sourceEl) {
    if (typeof window === 'undefined' || typeof document === 'undefined') return

    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const cartTargets = Array.from(document.querySelectorAll('[data-gocart-cart-icon]'))
    const visibleCart = cartTargets.find((el) => {
        const rect = el.getBoundingClientRect()
        return rect.width > 0 && rect.height > 0
    })

    const bumpCart = () => {
        if (!visibleCart || prefersReduced) return
        visibleCart.classList.remove('gc-cart-bump')
        void visibleCart.offsetWidth
        visibleCart.classList.add('gc-cart-bump')
        setTimeout(() => visibleCart.classList.remove('gc-cart-bump'), 360)
    }

    if (prefersReduced || !sourceEl || !visibleCart) {
        bumpCart()
        return
    }

    const startRect = sourceEl.getBoundingClientRect()
    const endRect = visibleCart.getBoundingClientRect()

    if (startRect.width === 0 || endRect.width === 0) {
        bumpCart()
        return
    }

    const startX = startRect.left + startRect.width / 2
    const startY = startRect.top + startRect.height / 2
    const endX = endRect.left + endRect.width / 2
    const endY = endRect.top + endRect.height / 2

    const dot = document.createElement('span')
    dot.setAttribute('aria-hidden', 'true')
    Object.assign(dot.style, {
        position: 'fixed',
        left: `${startX - 6}px`,
        top: `${startY - 6}px`,
        width: '12px',
        height: '12px',
        borderRadius: '9999px',
        backgroundColor: '#00A63E',
        boxShadow: '0 0 0 4px rgba(0, 166, 62, 0.22)',
        zIndex: '999999',
        pointerEvents: 'none',
        transition: 'transform 360ms cubic-bezier(0.22, 1, 0.36, 1), opacity 360ms ease',
        transform: 'translate3d(0, 0, 0) scale(1)',
        opacity: '1',
    })

    document.body.appendChild(dot)

    requestAnimationFrame(() => {
        const dx = endX - startX
        const dy = endY - startY
        dot.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(0.65)`
        dot.style.opacity = '0.85'
    })

    setTimeout(() => {
        dot.remove()
        bumpCart()
    }, 365)
}
