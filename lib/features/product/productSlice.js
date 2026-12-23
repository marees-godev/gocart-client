import { createSlice } from '@reduxjs/toolkit'
import { assets } from '@/assets/assets'

// Helper to normalize backend products into the structure expected by UI components
export function normalizeProduct(p) {
    if (!p) return null

    // Determine images array
    let images = []
    if (Array.isArray(p.images) && p.images.length > 0) {
        images = p.images.filter(Boolean)
    }
    if (images.length === 0 && p.imageUrl) {
        images = [p.imageUrl]
    }
    if (images.length === 0) {
        images = [assets.product_img1]
    }

    // Filter active (non-deleted) variants and normalize numeric fields
    const activeVariants = Array.isArray(p.variants)
        ? p.variants
            .filter(v => v && !v.deletedAt && String(v.status || '').toUpperCase() !== 'DELETED')
            .map(v => ({
                ...v,
                price: typeof v.price === 'number' ? v.price : parseFloat(v.price) || 0,
                mrp: typeof v.mrp === 'number' ? v.mrp : parseFloat(v.mrp) || 0,
                stock: typeof v.stock === 'number' ? v.stock : parseInt(v.stock, 10) || 0,
                availableQuantity: typeof v.availableQuantity === 'number' ? v.availableQuantity : (parseInt(v.availableQuantity, 10) || parseInt(v.stock, 10) || 0),
                lowStockThreshold: typeof v.lowStockThreshold === 'number' ? v.lowStockThreshold : null,
            }))
        : []

    // A product only displays ratings if verified reviews exist
    const hasRealRatings = Array.isArray(p.rating) && p.rating.length > 0
    const avgRating = hasRealRatings
        ? (p.rating.reduce((acc, curr) => acc + (curr.rating || 0), 0) / p.rating.length)
        : (typeof p.avgRating === 'number' ? p.avgRating : (typeof p.verifiedRating === 'number' ? p.verifiedRating : 0))
    const ratingList = hasRealRatings ? p.rating : []

    const rawCatName = p.category?.name || (typeof p.category === 'string' ? p.category : null)
    const categoryName = rawCatName && rawCatName !== 'General' ? rawCatName : null

    const storeObj = p.store || (p.storeId ? {
        id: p.storeId,
        name: p.storeName || null,
    } : null)

    const rawPrice = typeof p.price === 'number' ? p.price : parseFloat(p.price) || 0
    const price = rawPrice > 0 ? rawPrice : (activeVariants[0]?.price || 0)
    let mrp = typeof p.mrp === 'number' ? p.mrp : parseFloat(p.mrp) || 0
    if (!mrp || mrp < price) {
        mrp = activeVariants[0]?.mrp && activeVariants[0].mrp >= price ? activeVariants[0].mrp : price
    }

    return {
        ...p,
        id: String(p.id),
        name: p.name || 'Product',
        description: p.description || '',
        price,
        mrp,
        images,
        imageUrl: images[0],
        category: categoryName,
        variants: activeVariants,
        availableQuantity: typeof p.availableQuantity === 'number' ? p.availableQuantity : activeVariants.reduce((sum, v) => sum + (v.availableQuantity || 0), 0),
        weightUnit: p.weightUnit || 'KG',
        rating: ratingList,
        avgRating,
        store: storeObj,
        inStock: p.status ? (String(p.status).toUpperCase() !== 'OUT_OF_STOCK' && String(p.status).toUpperCase() !== 'DRAFT') : (p.inStock !== false),
    }
}

const productSlice = createSlice({
    name: 'product',
    initialState: {
        list: [],
        stores: [],
        categories: [],
        storesLoaded: false,
        categoriesLoaded: false,
        loading: true,
    },
    reducers: {
        setProduct: (state, action) => {
            state.list = Array.isArray(action.payload)
                ? action.payload
                    .filter(p => !p.deletedAt)
                    .map(normalizeProduct)
                : []
            state.loading = false
        },
        setStores: (state, action) => {
            state.stores = Array.isArray(action.payload) ? action.payload : []
            state.storesLoaded = true
        },
        setCategories: (state, action) => {
            state.categories = Array.isArray(action.payload)
                ? action.payload.filter(c => c && c.isActive !== false)
                : []
            state.categoriesLoaded = true
        },
        clearProduct: (state) => {
            state.list = []
            state.loading = false
        },
        setLoading: (state, action) => {
            state.loading = action.payload
        }
    }
})

export const { setProduct, setStores, setCategories, clearProduct, setLoading } = productSlice.actions

export default productSlice.reducer
