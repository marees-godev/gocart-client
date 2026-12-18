/**
 * Responsible frontend numeric limits to prevent absurd/inhuman values
 * before requests ever reach the backend.
 */
export const NUMERIC_LIMITS = {
    CART_MAX_QUANTITY: 99,
    PRICE_MIN: 0.01,
    PRICE_MAX: 1000000,
    TAX_MAX: 100000,
    WEIGHT_KG_MIN: 0.01,
    WEIGHT_KG_MAX: 1000,
    WEIGHT_GRAMS_MIN: 1,
    WEIGHT_GRAMS_MAX: 1000000,
    STOCK_MIN: 0,
    STOCK_MAX: 100000,
    RESTOCK_MIN: 1,
    RESTOCK_MAX: 100000,
    COUPON_PERCENT_MAX: 100,
    COUPON_FIXED_MAX: 100000,
    COUPON_MIN_ORDER_MAX: 1000000,
    COUPON_USAGE_LIMIT_MAX: 1000000,
    EXCHANGE_DISCOUNT_MAX: 100000,
}

/**
 * Sanitize and clamp a controlled numeric input string.
 * Allows empty string '' so users can clear & retype freely.
 */
export function clampNumericInput(rawValue, { min = 0, max = Number.MAX_SAFE_INTEGER, allowDecimal = true } = {}) {
    if (rawValue === '' || rawValue === null || rawValue === undefined) return ''
    const str = String(rawValue).trim()
    if (str === '') return ''

    // Disallow negative sign when min >= 0
    if (min >= 0 && str.startsWith('-')) {
        return String(min)
    }

    const parsed = allowDecimal ? parseFloat(str) : parseInt(str, 10)
    if (!Number.isFinite(parsed)) return ''

    if (parsed > max) return String(max)
    if (parsed < min && str.length >= String(min).length && !str.endsWith('.')) {
        return String(min)
    }

    if (!allowDecimal) {
        return String(Math.trunc(parsed))
    }

    return str
}

/**
 * Validate a finite number within [min, max] for form submission.
 * Returns { valid: boolean, value: number, error?: string }.
 */
export function validateNumericRange(rawValue, { label = 'Value', min = 0, max = Number.MAX_SAFE_INTEGER, required = true } = {}) {
    const isEmpty = rawValue === '' || rawValue === null || rawValue === undefined || String(rawValue).trim() === ''
    if (isEmpty) {
        if (!required) return { valid: true, value: 0 }
        return { valid: false, value: NaN, error: `${label} is required` }
    }

    const num = Number(rawValue)
    if (!Number.isFinite(num)) {
        return { valid: false, value: NaN, error: `${label} must be a valid number` }
    }
    if (num < min) {
        return { valid: false, value: num, error: `${label} must be at least ${min.toLocaleString()}` }
    }
    if (num > max) {
        return { valid: false, value: num, error: `${label} cannot exceed ${max.toLocaleString()}` }
    }
    return { valid: true, value: num }
}
