import { graphqlRequest } from '@/lib/apiClient'
import { GENERATE_STORE_UPLOAD_URL_MUTATION } from '@/lib/graphql/store'

/**
 * Validates and uploads an image file using the merchant presigned upload endpoint.
 * Returns the publicUrl on success, or null if presigned upload is unavailable
 * (so callers can fall back to sending the File via GraphQL `Upload` scalar).
 */
export async function tryPresignedStoreUpload(file, imageType = 'product') {
    if (!file) return null

    if (file.type && !file.type.startsWith('image/')) {
        throw new Error(`${file.name || 'File'} is not a valid image file`)
    }

    if (file.size > 10 * 1024 * 1024) {
        throw new Error(`Image ${file.name || ''} exceeds 10MB limit`)
    }

    try {
        const cleanName = (file.name || 'image.png').replace(/[^a-zA-Z0-9.-]/g, '_')
        const contentType = file.type || 'image/png'

        const presignRes = await graphqlRequest(GENERATE_STORE_UPLOAD_URL_MUTATION, {
            input: {
                imageType,
                filename: cleanName,
                contentType,
            },
        })

        const payload = presignRes?.generateStoreUploadUrl
        if (payload?.uploadUrl && payload?.publicUrl) {
            const putRes = await fetch(payload.uploadUrl, {
                method: 'PUT',
                headers: { 'Content-Type': contentType },
                body: file,
            })

            if (putRes.ok) {
                return payload.publicUrl
            }
        }
    } catch {
        // Presigned URL generation or PUT failed; caller can fall back to GraphQL Upload scalar
    }

    return null
}

/**
 * Returns true if a URL is a non-empty persistent URL (not an ephemeral blob: URL).
 */
export function isPersistentImageUrl(url) {
    return typeof url === 'string' && url.trim().length > 0 && !url.trim().startsWith('blob:')
}
