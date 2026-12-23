'use client'

import { useEffect, useState } from "react"
import { toast } from "react-hot-toast"
import { NUMERIC_LIMITS, clampNumericInput, validateNumericRange } from "@/lib/numericLimits"
import Link from "next/link"
import {
    Plus,
    Package,
    RefreshCw,
    PlusCircle,
    Trash2,
    ExternalLink,
    Edit3,
    X,
    CheckCircle2,
    Scale,
    ArrowLeftRight,
    Tag,
    DollarSign,
    Save,
    Search,
    ImagePlus
} from "lucide-react"
import DynamicLoader from "@/components/DynamicLoader"
import { graphqlRequest } from "@/lib/apiClient"
import { tryPresignedStoreUpload, isPersistentImageUrl } from "@/lib/imageUpload"
import {
    GET_PRODUCTS_QUERY,
    UPDATE_PRODUCT_MUTATION,
    DELETE_PRODUCT_MUTATION,
    DELETE_PRODUCT_VARIANT_MUTATION,
    PRODUCT_REPORTS_QUERY,
    GET_CATEGORIES_QUERY
} from "@/lib/graphql/product"
import { useStore } from "@/components/store/StoreLayout"
import { useCurrency } from "@/lib/features/currency/useCurrency"
import { useDialog } from "@/components/DialogProvider"
import { HoldToConfirmButton } from "@/components/motion"

const PRODUCT_STATUSES = [
    { value: 'PUBLISHED', label: 'Published (Live)' },
    { value: 'DRAFT', label: 'Draft' },
    { value: 'IN_STOCK', label: 'In Stock' },
    { value: 'OUT_OF_STOCK', label: 'Out of Stock' },
    { value: 'LOW_STOCK', label: 'Low Stock' },
]

export default function StoreManageProducts() {
    const { formatPrice, symbol } = useCurrency()
    const { storeInfo, storeProducts, ensureStoreProducts } = useStore()
    const { confirm: confirmDialog } = useDialog()

    const [loading, setLoading] = useState(() => !storeProducts)
    const [refreshing, setRefreshing] = useState(false)
    const [products, setProducts] = useState(() => storeProducts || [])
    const [categories, setCategories] = useState([])
    const [deletingId, setDeletingId] = useState(null)
    const [searchFilter, setSearchFilter] = useState('')
    const [statusFilter, setStatusFilter] = useState('')

    // Edit Product Modal State
    const [editingProduct, setEditingProduct] = useState(null)
    const [editImageFile, setEditImageFile] = useState(null)
    const [editForm, setEditForm] = useState({
        name: '',
        brand: '',
        description: '',
        price: '',
        mrp: '',
        tax: '',
        weight: '',
        weightUnit: 'KG',
        status: 'PUBLISHED',
        imageUrl: '',
        isExchangeEligible: false,
        maxExchangeDiscount: '',
        categoryId: ''
    })
    const [isSavingEdit, setIsSavingEdit] = useState(false)
    const [reports, setReports] = useState([])
    const [deletingVariantId, setDeletingVariantId] = useState(null)

    const fetchReports = async () => {
        try {
            const res = await graphqlRequest(PRODUCT_REPORTS_QUERY, { limit: 20, offset: 0 })
            if (Array.isArray(res?.productReports?.reports)) {
                setReports(res.productReports.reports)
            }
        } catch {
            // silent if no reports or offline
        }
    }

    const fetchCategories = async () => {
        try {
            const data = await graphqlRequest(GET_CATEGORIES_QUERY, { limit: 100 })
            if (data?.categories?.categories) {
                setCategories(data.categories.categories)
            }
        } catch {
            // Silently fallback
        }
    }

    const fetchProducts = async (force = false) => {
        if (!storeInfo?.id) {
            setLoading(false)
            setRefreshing(false)
            return
        }

        try {
            const activeProducts = await ensureStoreProducts({ force, limit: 100 })
            setProducts(Array.isArray(activeProducts) ? activeProducts : [])
        } catch (err) {
            console.error("Failed to load products from API:", err)
            setProducts([])
        } finally {
            setLoading(false)
            setRefreshing(false)
        }
    }

    useEffect(() => {
        fetchCategories()
        if (storeInfo?.id) {
            fetchReports()
            fetchProducts(false)
        }
    }, [storeInfo?.id])

    const handleRefresh = () => {
        setRefreshing(true)
        fetchProducts(true)
    }

    const openEditModal = (product) => {
        if (String(product?.status || '').toUpperCase() === 'SUSPENDED') {
            toast.error('Suspended products cannot be updated or modified.')
            return
        }
        setEditingProduct(product)
        setEditImageFile(null)
        setEditForm({
            name: product.name || '',
            brand: product.brand || '',
            description: product.description || '',
            price: product.price?.toString() || '',
            mrp: product.mrp?.toString() || '',
            tax: (product.tax ?? '0.00').toString(),
            weight: (product.weight ?? '0.50').toString(),
            weightUnit: String(product.weightUnit || 'KG').toUpperCase() === 'GRAM' ? 'GRAM' : 'KG',
            status: product.status || 'PUBLISHED',
            imageUrl: product.imageUrl || (Array.isArray(product.images) && product.images[0]) || '',
            isExchangeEligible: Boolean(product.isExchangeEligible),
            maxExchangeDiscount: (product.maxExchangeDiscount ?? '0.00').toString(),
            categoryId: product.categoryId || ''
        })
    }

    const handleSaveEdit = async (e) => {
        e.preventDefault()
        if (!editingProduct?.id) return

        if (!editForm.name.trim()) {
            toast.error('Product Name is required')
            return
        }
        const priceCheck = validateNumericRange(editForm.price, {
            label: 'Offer Price',
            min: NUMERIC_LIMITS.PRICE_MIN,
            max: NUMERIC_LIMITS.PRICE_MAX,
        })
        if (!priceCheck.valid) {
            toast.error(priceCheck.error)
            return
        }
        const mrpCheck = validateNumericRange(editForm.mrp, {
            label: 'MRP',
            min: NUMERIC_LIMITS.PRICE_MIN,
            max: NUMERIC_LIMITS.PRICE_MAX,
        })
        if (!mrpCheck.valid) {
            toast.error(mrpCheck.error)
            return
        }
        const taxCheck = validateNumericRange(editForm.tax, {
            label: 'Tax',
            min: 0,
            max: NUMERIC_LIMITS.TAX_MAX,
            required: false,
        })
        if (!taxCheck.valid) {
            toast.error(taxCheck.error)
            return
        }
        const isGram = editForm.weightUnit === 'GRAM'
        const weightCheck = validateNumericRange(editForm.weight, {
            label: isGram ? 'Weight (g)' : 'Weight (kg)',
            min: isGram ? NUMERIC_LIMITS.WEIGHT_GRAMS_MIN : NUMERIC_LIMITS.WEIGHT_KG_MIN,
            max: isGram ? NUMERIC_LIMITS.WEIGHT_GRAMS_MAX : NUMERIC_LIMITS.WEIGHT_KG_MAX,
        })
        if (!weightCheck.valid) {
            toast.error(weightCheck.error)
            return
        }
        if (editForm.isExchangeEligible) {
            const exCheck = validateNumericRange(editForm.maxExchangeDiscount, {
                label: 'Max Exchange Discount',
                min: 0,
                max: NUMERIC_LIMITS.EXCHANGE_DISCOUNT_MAX,
                required: false,
            })
            if (!exCheck.valid) {
                toast.error(exCheck.error)
                return
            }
        }

        setIsSavingEdit(true)
        const toastId = toast.loading('Saving product updates...')

        const input = {
            name: editForm.name.trim(),
            description: editForm.description.trim() || null,
            price: parseFloat(editForm.price),
            mrp: parseFloat(editForm.mrp),
            tax: editForm.tax ? parseFloat(editForm.tax) : 0,
            weight: parseFloat(editForm.weight) || (editForm.weightUnit === 'GRAM' ? 500 : 0.5),
            weightUnit: editForm.weightUnit || 'KG',
            status: editForm.status,
            isExchangeEligible: Boolean(editForm.isExchangeEligible),
            maxExchangeDiscount: editForm.isExchangeEligible ? (parseFloat(editForm.maxExchangeDiscount) || 0) : 0,
            categoryId: editForm.categoryId || undefined
        }

        if (editImageFile) {
            try {
                const publicUrl = await tryPresignedStoreUpload(editImageFile, 'product')
                if (publicUrl) {
                    input.imageUrl = publicUrl
                } else {
                    input.imagesUpload = [editImageFile]
                }
            } catch (uploadErr) {
                toast.error(uploadErr.message || 'Invalid image file', { id: toastId })
                setIsSavingEdit(false)
                return
            }
        } else if (isPersistentImageUrl(editForm.imageUrl)) {
            input.imageUrl = editForm.imageUrl.trim()
        }

        try {
            const data = await graphqlRequest(UPDATE_PRODUCT_MUTATION, {
                id: editingProduct.id,
                input
            })

            if (data?.updateProduct) {
                setProducts(prev => prev.map(p => p.id === editingProduct.id ? { ...p, ...data.updateProduct } : p))
                toast.success(`Product "${input.name}" updated successfully!`, { id: toastId })
                setEditingProduct(null)
            }
        } catch (err) {
            console.error("Failed to update product:", err)
            toast.error(err.message || 'Failed to update product', { id: toastId })
        } finally {
            setIsSavingEdit(false)
        }
    }

    const toggleStock = async (productId) => {
        const product = products.find(p => p.id === productId)
        if (!product) return

        const statusUpper = String(product.status || '').toUpperCase()
        if (statusUpper === 'SUSPENDED') {
            toast.error('Suspended products cannot be updated or modified.')
            return
        }
        const currentInStock = statusUpper === 'OUT_OF_STOCK'
            ? false
            : statusUpper
                ? (statusUpper === 'IN_STOCK' || statusUpper === 'PUBLISHED' || statusUpper === 'LOW_STOCK')
                : (product.inStock !== false)
        const nextStatus = currentInStock ? 'OUT_OF_STOCK' : 'IN_STOCK'

        // Optimistic UI update
        setProducts(prev => prev.map(p => {
            if (p.id === productId) {
                return { ...p, status: nextStatus, inStock: !currentInStock }
            }
            return p
        }))

        try {
            await graphqlRequest(UPDATE_PRODUCT_MUTATION, {
                id: productId,
                input: { status: nextStatus }
            })
            toast.success(`Product marked as ${nextStatus === 'IN_STOCK' ? 'in stock' : 'out of stock'}`)
        } catch (err) {
            console.error("Failed to update product stock:", err)
            // Revert on error
            setProducts(prev => prev.map(p => {
                if (p.id === productId) {
                    return { ...p, status: product.status, inStock: currentInStock }
                }
                return p
            }))
            toast.error(err.message || "Failed to update product status on server")
        }
    }

    const handleDeleteProduct = async (productId, productName) => {
        const confirmed = await confirmDialog({
            title: 'Delete Product',
            description: `Are you sure you want to delete "${productName}"? This action cannot be undone.`,
            confirmText: 'Delete Product',
            variant: 'danger',
        })
        if (!confirmed) {
            return
        }

        setDeletingId(productId)
        try {
            const res = await graphqlRequest(DELETE_PRODUCT_MUTATION, { id: productId })
            if (res?.deleteProduct?.success === false) {
                throw new Error(res.deleteProduct.message || 'Failed to delete product from server')
            }
            setProducts(prev => prev.filter(p => p.id !== productId))
            toast.success(res?.deleteProduct?.message || `Product "${productName}" deleted successfully`)
        } catch (err) {
            console.error("Failed to delete product:", err)
            toast.error(err.message || "Failed to delete product from server")
        } finally {
            setDeletingId(null)
        }
    }

    if (loading) return <DynamicLoader preset="merchant" variant="list" count={5} />

    return (
        <div className="w-full text-slate-700 pb-20 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
                        <Package className="text-emerald-600" size={24} />
                        Manage Products
                    </h1>
                    <p className="text-sm text-slate-500 mt-1">
                        Catalog inventory for <span className="font-semibold text-slate-800">{storeInfo?.name || "your store"}</span> ({products.length} items)
                    </p>
                </div>

                <div className="flex items-center gap-2.5">
                    <button
                        onClick={handleRefresh}
                        disabled={refreshing}
                        className="p-2.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 transition cursor-pointer"
                        title="Refresh catalog"
                    >
                        <RefreshCw size={16} className={refreshing ? "animate-spin" : ""} />
                    </button>
                    <Link
                        href="/store/add-product"
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-slate-900 text-white rounded-xl text-xs font-semibold hover:bg-slate-800 transition shadow-sm cursor-pointer"
                    >
                        <Plus size={16} /> Add Product
                    </Link>
                </div>
            </div>

            {/* Backend Search & Status Filter Bar */}
            <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                    <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                        type="text"
                        value={searchFilter}
                        onChange={(e) => setSearchFilter(e.target.value)}
                        placeholder="Search store products by name, SKU, or brand..."
                        className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-xs text-slate-800 focus:border-emerald-500 outline-none"
                    />
                </div>
                <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-xs text-slate-700 focus:border-emerald-500 outline-none cursor-pointer"
                >
                    <option value="">All Statuses</option>
                    {PRODUCT_STATUSES.map(s => (
                        <option key={s.value} value={s.value}>{s.label}</option>
                    ))}
                </select>
            </div>

            {products.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-3xl p-12 text-center space-y-4 shadow-sm">
                    <div className="w-16 h-16 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                        <Package size={32} />
                    </div>
                    <div className="space-y-1">
                        <h2 className="text-lg font-bold text-slate-800">No Products Listed Yet</h2>
                        <p className="text-sm text-slate-500 max-w-md mx-auto">
                            Your store catalog is currently empty. Add your first item with custom pricing, variants, and stock counts.
                        </p>
                    </div>
                    <div className="pt-2">
                        <Link
                            href="/store/add-product"
                            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm shadow-md transition active:scale-95 cursor-pointer"
                        >
                            <PlusCircle size={16} /> Add Your First Product
                        </Link>
                    </div>
                </div>
            ) : (
                <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-slate-50/80 text-slate-600 uppercase text-[11px] font-semibold tracking-wider border-b border-slate-200">
                                <tr>
                                    <th className="px-5 py-3.5">Product</th>
                                    <th className="px-4 py-3.5 hidden md:table-cell">SKU</th>
                                    <th className="px-4 py-3.5">Weight / Tax</th>
                                    <th className="px-4 py-3.5 hidden sm:table-cell">Status</th>
                                    <th className="px-4 py-3.5">MRP</th>
                                    <th className="px-4 py-3.5">Offer Price</th>
                                    <th className="px-4 py-3.5 hidden lg:table-cell">Exchange</th>
                                    <th className="px-4 py-3.5 text-center">In Stock</th>
                                    <th className="px-4 py-3.5 text-center">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-slate-700">
                                {products.map((product) => {
                                    const imgSrc = product.imageUrl || (Array.isArray(product.images) && product.images[0]) || null

                                    return (
                                        <tr key={product.id} className="hover:bg-slate-50/60 transition">
                                            <td className="px-5 py-4">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-11 h-11 rounded-lg border border-slate-200 bg-slate-100 flex items-center justify-center shrink-0 overflow-hidden">
                                                        {imgSrc ? (
                                                            <img
                                                                src={imgSrc}
                                                                alt={product.name}
                                                                className="w-full h-full object-cover"
                                                                onError={(e) => { e.currentTarget.style.display = 'none' }}
                                                            />
                                                        ) : (
                                                            <Package size={18} className="text-slate-400" />
                                                        )}
                                                    </div>
                                                    <div className="max-w-xs">
                                                        <p className="font-semibold text-slate-900 line-clamp-1">{product.name}</p>
                                                        <p className="text-xs text-slate-500 line-clamp-1">{product.description || 'No description'}</p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-4 py-4 hidden md:table-cell font-mono text-xs text-slate-500">
                                                {product.sku || 'N/A'}
                                            </td>
                                            <td className="px-4 py-4 text-xs space-y-0.5">
                                                <div className="font-medium text-slate-700 flex items-center gap-1">
                                                    <Scale size={13} className="text-slate-400" />
                                                    {product.weight ? `${product.weight} ${String(product.weightUnit || 'KG').toUpperCase() === 'GRAM' ? 'g' : 'kg'}` : '0.50 kg'}
                                                </div>
                                                <div className="text-[11px] text-slate-400">
                                                    Tax: {formatPrice(product.tax || 0)}
                                                </div>
                                            </td>
                                            <td className="px-4 py-4 hidden sm:table-cell">
                                                {(() => {
                                                    const statusUpper = String(product.status || (product.inStock ? 'IN_STOCK' : 'OUT_OF_STOCK')).toUpperCase()
                                                    const badgeStyle = statusUpper === 'OUT_OF_STOCK'
                                                        ? { pill: 'bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-500/30', dot: 'bg-rose-500 shadow-[0_0_6px_rgba(244,63,94,0.75)]' }
                                                        : statusUpper === 'PUBLISHED' || statusUpper === 'IN_STOCK'
                                                        ? { pill: 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30', dot: 'bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.75)]' }
                                                        : statusUpper === 'DRAFT'
                                                        ? { pill: 'bg-slate-100 dark:bg-slate-500/15 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-500/30', dot: 'bg-slate-400' }
                                                        : { pill: 'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-500/30', dot: 'bg-amber-500 shadow-[0_0_6px_rgba(245,158,11,0.75)]' }
                                                    return (
                                                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${badgeStyle.pill}`}>
                                                            <span className={`size-1.5 rounded-full ${badgeStyle.dot}`} />
                                                            {statusUpper.replace(/_/g, ' ')}
                                                        </span>
                                                    )
                                                })()}
                                            </td>
                                            <td className="px-4 py-4 text-slate-400 line-through text-xs">
                                                {formatPrice(product.mrp)}
                                            </td>
                                            <td className="px-4 py-4 font-semibold text-slate-900">
                                                {formatPrice(product.price)}
                                            </td>
                                            <td className="px-4 py-4 hidden lg:table-cell">
                                                {product.isExchangeEligible ? (
                                                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full border border-blue-200">
                                                        <ArrowLeftRight size={11} /> Eligible
                                                    </span>
                                                ) : (
                                                    <span className="text-[11px] text-slate-400">
                                                        No return
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-4 py-4 text-center">
                                                <label className={`relative inline-flex items-center text-gray-900 ${String(product.status || '').toUpperCase() === 'SUSPENDED' ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer'}`}>
                                                    <input
                                                        type="checkbox"
                                                        className="sr-only peer"
                                                        disabled={String(product.status || '').toUpperCase() === 'SUSPENDED'}
                                                        onChange={() => toggleStock(product.id)}
                                                        checked={(() => {
                                                            const statusUpper = String(product.status || '').toUpperCase()
                                                            if (statusUpper === 'OUT_OF_STOCK') return false
                                                            if (statusUpper) return statusUpper === 'IN_STOCK' || statusUpper === 'PUBLISHED' || statusUpper === 'LOW_STOCK'
                                                            return product.inStock !== false
                                                        })()}
                                                    />
                                                    <div className="w-9 h-5 bg-slate-300 rounded-full peer peer-checked:bg-emerald-600 transition-colors duration-200"></div>
                                                    <span className="dot absolute left-1 top-1 w-3 h-3 bg-white rounded-full transition-transform duration-200 ease-in-out peer-checked:translate-x-4"></span>
                                                </label>
                                            </td>
                                            <td className="px-4 py-4 text-center">
                                                <div className="flex items-center justify-center gap-1.5">
                                                    <button
                                                        onClick={() => openEditModal(product)}
                                                        disabled={String(product.status || '').toUpperCase() === 'SUSPENDED'}
                                                        className="p-1.5 text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                                                        title={String(product.status || '').toUpperCase() === 'SUSPENDED' ? 'Suspended products cannot be edited' : 'Edit product details, pricing, weight & policy'}
                                                    >
                                                        <Edit3 size={15} />
                                                    </button>
                                                    <Link
                                                        href={`/product/${product.id}`}
                                                        target="_blank"
                                                        className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition"
                                                        title="View on store"
                                                    >
                                                        <ExternalLink size={15} />
                                                    </Link>
                                                    <HoldToConfirmButton
                                                        onConfirm={() => handleDeleteProduct(product.id, product.name)}
                                                        disabled={deletingId === product.id}
                                                        idleLabel="Hold"
                                                        holdingLabel="Deleting..."
                                                        confirmedLabel="Deleted"
                                                        duration={650}
                                                        variant="danger"
                                                        className="px-2 py-1 rounded-lg text-[11px]"
                                                    >
                                                        <Trash2 size={13} />
                                                    </HoldToConfirmButton>
                                                </div>
                                            </td>
                                        </tr>
                                    )
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* Edit Product Modal */}
            {editingProduct && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 animate-in fade-in"
                    onClick={() => setEditingProduct(null)}
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 shadow-2xl border border-slate-200 space-y-6"
                    >
                        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                            <div>
                                <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                                    <Edit3 size={20} className="text-emerald-600" /> Edit Product Catalog Entry
                                </h3>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    Update SKU details, pricing, delivery weight & exchange policies.
                                </p>
                            </div>
                            <button
                                onClick={() => setEditingProduct(null)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <form onSubmit={handleSaveEdit} className="space-y-5 text-sm">
                            {/* Product Name */}
                            <div>
                                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                                    Product Name *
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={editForm.name}
                                    onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-emerald-500 outline-none text-slate-900 text-sm font-semibold"
                                />
                            </div>

                            {/* Brand & Image Upload */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                                        Brand
                                    </label>
                                    <input
                                        type="text"
                                        value={editForm.brand}
                                        onChange={(e) => setEditForm({ ...editForm, brand: e.target.value })}
                                        placeholder="e.g. Sony, Apple"
                                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-emerald-500 outline-none text-slate-900 text-xs"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                                        Primary Image
                                    </label>
                                    <div className="flex items-center gap-2">
                                        <input
                                            type="text"
                                            value={editImageFile ? editImageFile.name : editForm.imageUrl}
                                            onChange={(e) => {
                                                setEditImageFile(null)
                                                setEditForm({ ...editForm, imageUrl: e.target.value })
                                            }}
                                            placeholder="https://... or upload file"
                                            className="flex-1 px-3 py-2.5 rounded-xl border border-slate-200 focus:border-emerald-500 outline-none text-slate-900 text-xs"
                                        />
                                        <label className="inline-flex items-center gap-1 px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold cursor-pointer shrink-0">
                                            <ImagePlus size={14} /> Upload
                                            <input
                                                type="file"
                                                accept="image/*"
                                                className="hidden"
                                                onChange={(e) => {
                                                    const f = e.target.files?.[0]
                                                    if (f) setEditImageFile(f)
                                                    e.target.value = ''
                                                }}
                                            />
                                        </label>
                                    </div>
                                </div>
                            </div>

                            {/* Description */}
                            <div>
                                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                                    Description
                                </label>
                                <textarea
                                    rows={3}
                                    value={editForm.description}
                                    onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-emerald-500 outline-none text-slate-900 text-xs resize-y"
                                />
                            </div>

                            {/* Pricing & Logistics Matrix */}
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                                <div>
                                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600 mb-1">
                                        Offer Price ({symbol}) *
                                    </label>
                                    <input
                                        type="number"
                                        step="0.01"
                                        min="0"
                                        max={NUMERIC_LIMITS.PRICE_MAX}
                                        required
                                        value={editForm.price}
                                        onChange={(e) => setEditForm({ ...editForm, price: clampNumericInput(e.target.value, { min: 0, max: NUMERIC_LIMITS.PRICE_MAX }) })}
                                        className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-emerald-500 outline-none text-xs font-bold text-slate-900"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600 mb-1">
                                        MRP ({symbol}) *
                                    </label>
                                    <input
                                        type="number"
                                        step="0.01"
                                        min="0"
                                        max={NUMERIC_LIMITS.PRICE_MAX}
                                        required
                                        value={editForm.mrp}
                                        onChange={(e) => setEditForm({ ...editForm, mrp: clampNumericInput(e.target.value, { min: 0, max: NUMERIC_LIMITS.PRICE_MAX }) })}
                                        className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-emerald-500 outline-none text-xs font-bold text-slate-900"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600 mb-1">
                                        Tax ({symbol})
                                    </label>
                                    <input
                                        type="number"
                                        step="0.01"
                                        min="0"
                                        max={NUMERIC_LIMITS.TAX_MAX}
                                        value={editForm.tax}
                                        onChange={(e) => setEditForm({ ...editForm, tax: clampNumericInput(e.target.value, { min: 0, max: NUMERIC_LIMITS.TAX_MAX }) })}
                                        className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-emerald-500 outline-none text-xs text-slate-900"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600 mb-1">
                                        Weight *
                                    </label>
                                    <div className="flex gap-1.5">
                                        <input
                                            type="number"
                                            step={editForm.weightUnit === 'GRAM' ? '1' : '0.01'}
                                            min={editForm.weightUnit === 'GRAM' ? NUMERIC_LIMITS.WEIGHT_GRAMS_MIN : NUMERIC_LIMITS.WEIGHT_KG_MIN}
                                            max={editForm.weightUnit === 'GRAM' ? NUMERIC_LIMITS.WEIGHT_GRAMS_MAX : NUMERIC_LIMITS.WEIGHT_KG_MAX}
                                            required
                                            value={editForm.weight}
                                            onChange={(e) => setEditForm({
                                                ...editForm,
                                                weight: clampNumericInput(e.target.value, {
                                                    min: 0,
                                                    max: editForm.weightUnit === 'GRAM' ? NUMERIC_LIMITS.WEIGHT_GRAMS_MAX : NUMERIC_LIMITS.WEIGHT_KG_MAX,
                                                    allowDecimal: editForm.weightUnit !== 'GRAM',
                                                })
                                            })}
                                            className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-emerald-500 outline-none text-xs font-bold text-slate-900"
                                        />
                                        <select
                                            aria-label="Weight unit"
                                            value={editForm.weightUnit}
                                            onChange={(e) => setEditForm({ ...editForm, weightUnit: e.target.value })}
                                            className="px-2 py-2 rounded-xl border border-slate-200 bg-white focus:border-emerald-500 outline-none text-xs font-bold text-slate-900"
                                        >
                                            <option value="KG">KG</option>
                                            <option value="GRAM">GRAM</option>
                                        </select>
                                    </div>
                                </div>
                            </div>

                            {/* Status & Category */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                                        Product Status
                                    </label>
                                    <select
                                        value={editForm.status}
                                        onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white focus:border-emerald-500 outline-none text-xs text-slate-800"
                                    >
                                        {PRODUCT_STATUSES.map(s => (
                                            <option key={s.value} value={s.value}>{s.label}</option>
                                        ))}
                                    </select>
                                </div>

                                {categories.length > 0 && (
                                    <div>
                                        <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                                            Category
                                        </label>
                                        <select
                                            value={editForm.categoryId}
                                            onChange={(e) => setEditForm({ ...editForm, categoryId: e.target.value })}
                                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white focus:border-emerald-500 outline-none text-xs text-slate-800"
                                        >
                                            {categories.map(c => (
                                                <option key={c.id} value={c.id}>{c.name}</option>
                                            ))}
                                        </select>
                                    </div>
                                )}
                            </div>

                            {/* Exchange Policy */}
                            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="font-semibold text-slate-800 text-xs flex items-center gap-1.5">
                                            <ArrowLeftRight size={14} className="text-blue-600" /> Doorstep Return & Exchange Eligibility
                                        </p>
                                        <p className="text-[11px] text-slate-500 mt-0.5">
                                            Enable customer doorstep returns and logistics exchange pickups
                                        </p>
                                    </div>
                                    <label className="relative inline-flex items-center cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={editForm.isExchangeEligible}
                                            onChange={(e) => setEditForm({ ...editForm, isExchangeEligible: e.target.checked })}
                                            className="sr-only peer"
                                        />
                                        <div className="w-10 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600"></div>
                                    </label>
                                </div>

                                {editForm.isExchangeEligible && (
                                    <div className="pt-2 border-t border-slate-200/80 animate-in fade-in">
                                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                            Max Exchange Discount ({symbol})
                                        </label>
                                        <input
                                            type="number"
                                            step="0.01"
                                            min="0"
                                            max={NUMERIC_LIMITS.EXCHANGE_DISCOUNT_MAX}
                                            value={editForm.maxExchangeDiscount}
                                            onChange={(e) => setEditForm({ ...editForm, maxExchangeDiscount: clampNumericInput(e.target.value, { min: 0, max: NUMERIC_LIMITS.EXCHANGE_DISCOUNT_MAX }) })}
                                            placeholder="5.00"
                                            className="w-full sm:w-1/2 px-3 py-1.5 rounded-lg border border-slate-200 bg-white focus:border-blue-500 outline-none text-xs font-semibold"
                                        />
                                    </div>
                                )}
                            </div>

                            {/* Existing Variants (with Delete Variant support) */}
                            {Array.isArray(editingProduct.variants) && editingProduct.variants.length > 0 && (
                                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                                    <p className="font-semibold text-slate-800 text-xs">
                                        Product Variants ({editingProduct.variants.length})
                                    </p>
                                    <div className="space-y-1.5 max-h-36 overflow-y-auto">
                                        {editingProduct.variants.map((v) => (
                                            <div key={v.id} className="flex items-center justify-between bg-white px-3 py-2 rounded-xl border border-slate-200 text-xs">
                                                <div>
                                                    <span className="font-semibold text-slate-800">{v.name}</span>
                                                    <span className="text-slate-400 ml-2 font-mono">{v.sku}</span>
                                                </div>
                                                <button
                                                    type="button"
                                                    disabled={deletingVariantId === v.id}
                                                    onClick={async () => {
                                                        setDeletingVariantId(v.id)
                                                        try {
                                                            const res = await graphqlRequest(DELETE_PRODUCT_VARIANT_MUTATION, {
                                                                productId: editingProduct.id,
                                                                id: v.id,
                                                            })
                                                            if (res?.deleteProductVariant?.success) {
                                                                setEditingProduct((prev) => ({
                                                                    ...prev,
                                                                    variants: prev.variants.filter((x) => x.id !== v.id),
                                                                }))
                                                                setProducts((prev) =>
                                                                    prev.map((p) =>
                                                                        p.id === editingProduct.id
                                                                            ? { ...p, variants: (p.variants || []).filter((x) => x.id !== v.id) }
                                                                            : p
                                                                    )
                                                                )
                                                                toast.success(res.deleteProductVariant.message || 'Variant deleted')
                                                            } else {
                                                                toast.error(res?.deleteProductVariant?.message || 'Failed to delete variant')
                                                            }
                                                        } catch (err) {
                                                            toast.error(err.message || 'Failed to delete variant')
                                                        } finally {
                                                            setDeletingVariantId(null)
                                                        }
                                                    }}
                                                    className="text-rose-600 hover:text-rose-700 font-semibold cursor-pointer disabled:opacity-50"
                                                >
                                                    {deletingVariantId === v.id ? 'Deleting...' : 'Delete'}
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Actions */}
                            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                                <button
                                    type="button"
                                    onClick={() => setEditingProduct(null)}
                                    className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition cursor-pointer"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={isSavingEdit}
                                    className="px-6 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50"
                                >
                                    {isSavingEdit ? (
                                        <RefreshCw size={14} className="animate-spin" />
                                    ) : (
                                        <Save size={14} />
                                    )}
                                    Save Product
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
            {/* Product Reports Section */}
            {reports.length > 0 && (
                <div className="bg-white rounded-2xl border border-amber-200 p-5 space-y-3 mt-6">
                    <h2 className="text-sm font-bold text-slate-800">
                        Customer Product Reports ({reports.length})
                    </h2>
                    <div className="divide-y divide-slate-100 text-xs">
                        {reports.map((rep) => (
                            <div key={rep.id} className="py-2.5 flex items-center justify-between gap-3">
                                <div>
                                    <p className="font-semibold text-slate-800">{rep.reason.replace(/_/g, ' ')}</p>
                                    <p className="text-slate-500">{rep.description || 'No description provided'}</p>
                                </div>
                                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                                    {rep.status}
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    )
}
