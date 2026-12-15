export const GRAPHQL_ENDPOINT = '/api/graphql'

export function decodeJwtPayload(token) {
    if (!token || typeof token !== 'string') return null
    try {
        const parts = token.split('.')
        if (parts.length < 2 || !parts[1]) return null
        let base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/')
        const pad = base64.length % 4
        if (pad) {
            base64 += '='.repeat(4 - pad)
        }
        return JSON.parse(atob(base64))
    } catch {
        return null
    }
}

/**
 * Legacy no-op kept for call-site compatibility; HttpOnly cookies are set
 * server-side by /api/graphql and /api/auth/session.
 */
export function setAuthCookie() {}

export function clearAuthStorage({ notify = false } = {}) {
    if (typeof window === 'undefined') return
    // Clean up any legacy client-stored auth artifacts
    try {
        localStorage.removeItem('token')
        localStorage.removeItem('refreshToken')
        localStorage.removeItem('user')
        localStorage.removeItem('adminKey')
    } catch {}

    fetch('/api/auth/logout', { method: 'POST', credentials: 'include', keepalive: true }).catch(() => {})

    if (notify) {
        window.dispatchEvent(new CustomEvent('auth:session-expired'))
    }
}

export function isTokenExpired(token) {
    if (!token) return true
    const payload = decodeJwtPayload(token)
    if (!payload) return true
    if (!payload.exp) return false
    return Date.now() >= (payload.exp - 30) * 1000
}

// Global promise to prevent duplicate concurrent refresh requests
let refreshPromise = null

export async function refreshAuthToken() {
    if (typeof window === 'undefined') return null
    if (refreshPromise) return refreshPromise

    refreshPromise = (async () => {
        try {
            const response = await fetch('/api/auth/refresh', {
                method: 'POST',
                credentials: 'include',
            })

            const result = await response.json().catch(() => null)

            if (response.ok && result?.authenticated) {
                window.dispatchEvent(
                    new CustomEvent('auth:token-refreshed', {
                        detail: { user: result.user || null, expiresAt: result.expiresAt || null },
                    })
                )
                return result
            }

            if (response.status === 401 || result?.rejected) {
                clearAuthStorage({ notify: true })
                return null
            }

            return null
        } catch (err) {
            console.warn('Network/transient error while refreshing authentication session:', err)
            return null
        } finally {
            refreshPromise = null
        }
    })()

    return refreshPromise
}

export async function graphqlRequest(query, variables = {}, options = {}, isRetry = false) {
    // Extract any File / Blob objects in variables for GraphQL Multipart Request Spec
    const extractFiles = (value, path = 'variables', files = []) => {
        if (typeof File !== 'undefined' && value instanceof File) {
            files.push({ path, file: value })
            return null
        }
        if (typeof Blob !== 'undefined' && value instanceof Blob) {
            files.push({ path, file: value })
            return null
        }
        if (Array.isArray(value)) {
            return value.map((item, idx) => extractFiles(item, `${path}.${idx}`, files))
        }
        if (value && typeof value === 'object' && Object.prototype.toString.call(value) === '[object Object]') {
            const clone = {}
            for (const key of Object.keys(value)) {
                clone[key] = extractFiles(value[key], `${path}.${key}`, files)
            }
            return clone
        }
        return value
    }

    const extractedFiles = []
    const sanitizedVariables = extractFiles(variables, 'variables', extractedFiles)
    const isMultipart = extractedFiles.length > 0 && typeof FormData !== 'undefined'

    const { requireAdmin, adminKey: _ignoredAdminKey, headers: customHeaders, ...fetchOptions } = options

    const headers = {
        ...(!isMultipart ? { 'Content-Type': 'application/json' } : {}),
        ...(requireAdmin ? { 'x-require-admin': 'true' } : {}),
        ...customHeaders,
    }

    try {
        // Sanitize non-breaking spaces (\u00A0) that cause GraphQL syntax errors
        const cleanQuery = typeof query === 'string' ? query.replace(/\u00A0/g, ' ') : query

        let requestBody
        if (isMultipart) {
            const formData = new FormData()
            formData.append(
                'operations',
                JSON.stringify({
                    query: cleanQuery,
                    variables: sanitizedVariables,
                })
            )
            const fileMap = {}
            extractedFiles.forEach((entry, idx) => {
                fileMap[String(idx)] = [entry.path]
            })
            formData.append('map', JSON.stringify(fileMap))
            extractedFiles.forEach((entry, idx) => {
                const filename = entry.file?.name || `upload-${idx}.png`
                formData.append(String(idx), entry.file, filename)
            })
            requestBody = formData
        } else {
            requestBody = JSON.stringify({
                query: cleanQuery,
                variables,
            })
        }

        const response = await fetch(GRAPHQL_ENDPOINT, {
            method: 'POST',
            credentials: 'include',
            headers,
            body: requestBody,
            ...fetchOptions,
        })

        if (response.status === 401) {
            if (!isRetry && typeof window !== 'undefined') {
                const refreshed = await refreshAuthToken()
                if (refreshed?.authenticated) {
                    return graphqlRequest(query, variables, options, true)
                }
            } else if (isRetry) {
                clearAuthStorage({ notify: true })
            }

            const authError = new Error('Unauthorized session. Please log in again.')
            authError.isAuthError = true
            throw authError
        }

        const result = await response.json().catch(() => null)

        if (!result) {
            throw new Error(`Server returned non-JSON response (${response.status} ${response.statusText})`)
        }

        if (result.errors && result.errors.length > 0) {
            const errorMessage = result.errors.map((e) => e.message).join(', ')
            const isTokenError = /expired|invalid token|unauthenticated|authentication required|not authenticated|jwt/i.test(
                errorMessage
            )
            const isAuthError = isTokenError || /unauthorized/i.test(errorMessage)

            if (isAuthError && isRetry && isTokenError) {
                clearAuthStorage({ notify: true })
            }

            const error = new Error(errorMessage || 'GraphQL Request Failed')
            error.isAuthError = isAuthError
            throw error
        }

        if (!response.ok) {
            const errorMessage =
                result.message || result.error || `Request failed (${response.status} ${response.statusText})`
            throw new Error(errorMessage)
        }

        if (!result.data) {
            throw new Error(result.message || result.error || 'Server returned an empty data payload')
        }

        return result.data
    } catch (error) {
        const isAuthNotice =
            error.isAuthError ||
            /expired|unauthorized|invalid token|unauthenticated|authentication required|not authenticated|jwt/i.test(
                error?.message || ''
            )
        if (isAuthNotice) {
            console.warn('GraphQL Authentication Notice:', error.message)
        } else {
            console.error('GraphQL Error:', error)
        }

        if (error.name === 'TypeError' && error.message === 'Failed to fetch') {
            throw new Error(`Unable to reach API proxy at "${GRAPHQL_ENDPOINT}".`)
        }
        throw error
    }
}
