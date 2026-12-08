export function parseShippingAddress(raw) {
    if (!raw) return null
    let obj = null

    if (typeof raw === 'object' && !Array.isArray(raw)) {
        obj = raw
    } else if (typeof raw === 'string') {
        const trimmed = raw.trim()
        if (!trimmed) return null
        if (trimmed.startsWith('{')) {
            try {
                const parsed = JSON.parse(trimmed)
                if (parsed && typeof parsed === 'object') {
                    obj = parsed
                }
            } catch {
                // Not valid JSON, fall back to plain string
            }
        }
        if (!obj) {
            return {
                formatted: trimmed,
                label: '',
                name: '',
                email: '',
                street: trimmed,
                cityLine: '',
                country: '',
                contact: '',
            }
        }
    } else {
        return null
    }

    const label = obj.label || obj.addressLabel || ''
    const name = obj.name || obj.fullName || obj.full_name || obj.recipientName || obj.customerName || ''
    const email = obj.email || obj.emailAddress || obj.email_address || ''
    const street = [
        obj.street || obj.addressLine || obj.address_line || obj.addressLine1 || obj.address || obj.line1,
        obj.addressLine2 || obj.line2 || obj.landmark,
    ].filter(Boolean).join(', ')
    const postal = obj.postal_code || obj.postalCode || obj.zip || obj.pincode || ''
    const cityState = [obj.city, obj.state].filter(Boolean).join(', ')
    const cityLine = [cityState, postal].filter(Boolean).join(' - ')
    const country = obj.country || ''
    const contact = obj.contact_number || obj.contactNumber || obj.phone_number || obj.phoneNumber || obj.phone || ''

    const formatted = [name, street, cityLine, country].filter(Boolean).join(', ')

    return {
        formatted: formatted || 'Address on file with order',
        label,
        name,
        email,
        street,
        cityLine,
        country,
        contact,
    }
}
