/**
 * Validates a phone number string across forms (10-15 digits, optional leading +,
 * standard formatting characters like spaces, hyphens, parentheses, and dots).
 */
export function validatePhoneNumber(value, { required = true, label = 'Phone number' } = {}) {
    const trimmed = String(value || '').trim();
    const digits = trimmed.replace(/\D/g, '');

    if (!trimmed) {
        if (required) {
            return { valid: false, error: `${label} is required`, normalized: '' };
        }
        return { valid: true, error: null, normalized: '' };
    }

    if (!/^[+\d\s\-().]+$/.test(trimmed) || trimmed.indexOf('+') > 0) {
        return {
            valid: false,
            error: `Enter a valid ${label.toLowerCase()}`,
            normalized: trimmed,
        };
    }

    if (digits.length < 10 || digits.length > 15) {
        return {
            valid: false,
            error: `${label} must be 10–15 digits`,
            normalized: trimmed,
        };
    }

    if (/^(\d)\1+$/.test(digits)) {
        return {
            valid: false,
            error: `Enter a valid ${label.toLowerCase()}`,
            normalized: trimmed,
        };
    }

    return { valid: true, error: null, normalized: trimmed };
}
