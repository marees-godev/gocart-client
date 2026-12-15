'use client'

import React, { useState, useEffect } from 'react'
import { useSelector } from 'react-redux'
import {
    Warehouse,
    Plus,
    Edit3,
    Trash2,
    MapPin,
    CheckCircle2,
    AlertTriangle,
    RefreshCw,
    X
} from 'lucide-react'
import { graphqlRequest } from '@/lib/apiClient'
import {
    GET_STORE_WAREHOUSES_QUERY,
    CREATE_WAREHOUSE_MUTATION,
    UPDATE_WAREHOUSE_MUTATION,
    DELETE_WAREHOUSE_MUTATION
} from '@/lib/graphql/inventory'
import { useStore } from '@/components/store/StoreLayout'
import DynamicLoader from '@/components/DynamicLoader'
import { useDialog } from '@/components/DialogProvider'
import toast from 'react-hot-toast'

export default function StoreWarehousesPage() {
    const { storeInfo } = useStore()
    const { user } = useSelector((state) => state.auth)
    const { confirm: confirmDialog } = useDialog()

    const [warehouses, setWarehouses] = useState([])
    const [loading, setLoading] = useState(true)
    const [backendRestricted, setBackendRestricted] = useState(false)
    const [modalOpen, setModalOpen] = useState(false)
    const [editing, setEditing] = useState(null)
    const [saving, setSaving] = useState(false)
    const [form, setForm] = useState({
        name: '',
        code: '',
        street: '',
        city: '',
        state: '',
        postalCode: '',
        isActive: true,
    })

    const storeId = storeInfo?.id || ''

    const fetchWarehouses = async () => {
        if (!storeId) {
            setWarehouses([])
            setLoading(false)
            return
        }
        setLoading(true)
        setBackendRestricted(false)
        try {
            const res = await graphqlRequest(GET_STORE_WAREHOUSES_QUERY, {
                storeId,
            })
            if (Array.isArray(res?.storeWarehouses)) {
                setWarehouses(res.storeWarehouses)
            }
        } catch (err) {
            const msg = (err?.message || '').toLowerCase()
            if (msg.includes('forbidden') || msg.includes('unauthorized') || msg.includes('requires') || msg.includes('role')) {
                setBackendRestricted(true)
            } else {
                toast.error(err.message || 'Failed to load warehouses')
            }
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        fetchWarehouses()
    }, [storeId])

    const openCreate = () => {
        setEditing(null)
        setForm({ name: '', code: '', street: '', city: '', state: '', postalCode: '', isActive: true })
        setModalOpen(true)
    }

    const openEdit = (wh) => {
        setEditing(wh)
        setForm({
            name: wh.name || '',
            code: wh.code || '',
            street: wh.street || '',
            city: wh.city || '',
            state: wh.state || '',
            postalCode: wh.postalCode || '',
            isActive: Boolean(wh.isActive),
        })
        setModalOpen(true)
    }

    const handleSave = async (e) => {
        e.preventDefault()
        if (!storeId) {
            toast.error('Store ID is missing')
            return
        }
        setSaving(true)
        const toastId = toast.loading(editing ? 'Updating warehouse...' : 'Creating warehouse...')
        try {
            if (editing) {
                const res = await graphqlRequest(UPDATE_WAREHOUSE_MUTATION, {
                    input: {
                        id: editing.id,
                        storeId,
                        name: form.name.trim(),
                        code: form.code.trim(),
                        street: form.street.trim(),
                        city: form.city.trim(),
                        state: form.state.trim(),
                        postalCode: form.postalCode.trim(),
                        isActive: form.isActive,
                    },
                })
                if (res?.updateWarehouse) {
                    toast.success('Warehouse updated!', { id: toastId })
                    setModalOpen(false)
                    fetchWarehouses()
                }
            } else {
                const res = await graphqlRequest(CREATE_WAREHOUSE_MUTATION, {
                    input: {
                        storeId,
                        name: form.name.trim(),
                        code: form.code.trim(),
                        street: form.street.trim(),
                        city: form.city.trim(),
                        state: form.state.trim(),
                        postalCode: form.postalCode.trim(),
                        isActive: form.isActive,
                    },
                })
                if (res?.createWarehouse) {
                    toast.success('Warehouse created!', { id: toastId })
                    setModalOpen(false)
                    fetchWarehouses()
                }
            }
        } catch (err) {
            toast.error(err.message || 'Warehouse operation failed', { id: toastId })
        } finally {
            setSaving(false)
        }
    }

    const handleDelete = async (wh) => {
        const ok = await confirmDialog({
            title: 'Delete Warehouse',
            description: `Delete warehouse "${wh.name}" (${wh.code})?`,
            confirmText: 'Delete',
            variant: 'danger',
        })
        if (!ok) return
        try {
            const res = await graphqlRequest(DELETE_WAREHOUSE_MUTATION, {
                id: wh.id,
                storeId: storeId || undefined,
            })
            if (res?.deleteWarehouse?.success === false) {
                throw new Error(res.deleteWarehouse.message || 'Failed to delete warehouse')
            }
            setWarehouses((prev) => prev.filter((w) => w.id !== wh.id))
            toast.success(res?.deleteWarehouse?.message || 'Warehouse deleted')
        } catch (err) {
            toast.error(err.message || 'Failed to delete warehouse')
        }
    }

    return (
        <div className="max-w-6xl space-y-6 pb-12 text-slate-700">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2.5">
                        <Warehouse className="text-emerald-600 size-7" /> Store Warehouses
                    </h1>
                    <p className="text-xs text-slate-500 mt-1">
                        Manage fulfillment hubs and warehouse locations linked to your inventory.
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={fetchWarehouses}
                        className="px-3.5 py-2 text-xs font-semibold text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 flex items-center gap-1.5 cursor-pointer"
                    >
                        <RefreshCw size={13} /> Refresh
                    </button>
                    <button
                        type="button"
                        onClick={openCreate}
                        disabled={backendRestricted}
                        className="px-4 py-2 text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-xl flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                        <Plus size={14} /> Add Warehouse
                    </button>
                </div>
            </div>

            {backendRestricted && (
                <div className="p-5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs space-y-1.5">
                    <p className="font-bold text-sm flex items-center gap-2">
                        <AlertTriangle size={17} className="text-amber-600" /> Backend Role Restriction (`MERCHANT` not permitted on Warehouse API)
                    </p>
                    <p className="leading-relaxed">
                        In <code className="bg-amber-100 px-1.5 py-0.5 rounded font-mono">GoCart-Server/contracts/graphql/inventory/inventory.graphql</code>, all warehouse operations (<code>myWarehouses</code>, <code>createWarehouse</code>, <code>updateWarehouse</code>, <code>deleteWarehouse</code>) are restricted to <code>@auth(requires: [DELIVERY_PARTNER, ADMIN])</code> and keyed by <code>deliveryPartnerId</code>. Once <code>MERCHANT</code> access is enabled in the backend, this page will work automatically.
                    </p>
                </div>
            )}

            {loading ? (
                <DynamicLoader preset="merchant" variant="list" count={3} />
            ) : warehouses.length === 0 ? (
                <div className="bg-white rounded-2xl border border-dashed border-slate-200 p-12 text-center text-slate-400 space-y-2">
                    <Warehouse size={36} className="mx-auto text-slate-300" />
                    <p className="text-sm font-bold text-slate-600">No Warehouses Found</p>
                    <p className="text-xs text-slate-400">Add a fulfillment warehouse to organize stock by location.</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {warehouses.map((wh) => (
                        <div key={wh.id} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 shadow-2xs">
                            <div className="flex items-start justify-between gap-2">
                                <div>
                                    <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                                        {wh.code}
                                    </span>
                                    <h3 className="text-base font-bold text-slate-900 mt-1">{wh.name}</h3>
                                </div>
                                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                    wh.isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'
                                }`}>
                                    {wh.isActive ? 'Active' : 'Inactive'}
                                </span>
                            </div>
                            <p className="text-xs text-slate-500 flex items-start gap-1.5">
                                <MapPin size={13} className="text-emerald-600 shrink-0 mt-0.5" />
                                <span>{wh.street}, {wh.city}, {wh.state} {wh.postalCode}</span>
                            </p>
                            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                                <button
                                    type="button"
                                    onClick={() => openEdit(wh)}
                                    className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                                >
                                    <Edit3 size={12} /> Edit
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleDelete(wh)}
                                    className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                                >
                                    <Trash2 size={12} /> Delete
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {modalOpen && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs"
                    onClick={() => setModalOpen(false)}
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4"
                    >
                        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                            <h3 className="text-base font-bold text-slate-800">
                                {editing ? 'Edit Warehouse' : 'New Warehouse'}
                            </h3>
                            <button type="button" onClick={() => setModalOpen(false)} className="p-1 text-slate-400 hover:text-slate-600">
                                <X size={18} />
                            </button>
                        </div>
                        <form onSubmit={handleSave} className="space-y-3 text-xs">
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block font-semibold text-slate-700 mb-1">Name *</label>
                                    <input
                                        required
                                        value={form.name}
                                        onChange={(e) => setForm({ ...form, name: e.target.value })}
                                        className="w-full px-3 py-2 rounded-xl border border-slate-200 outline-none focus:border-emerald-500"
                                    />
                                </div>
                                <div>
                                    <label className="block font-semibold text-slate-700 mb-1">Code *</label>
                                    <input
                                        required
                                        value={form.code}
                                        onChange={(e) => setForm({ ...form, code: e.target.value })}
                                        placeholder="WH-01"
                                        className="w-full px-3 py-2 rounded-xl border border-slate-200 outline-none focus:border-emerald-500 uppercase"
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="block font-semibold text-slate-700 mb-1">Street *</label>
                                <input
                                    required
                                    value={form.street}
                                    onChange={(e) => setForm({ ...form, street: e.target.value })}
                                    className="w-full px-3 py-2 rounded-xl border border-slate-200 outline-none focus:border-emerald-500"
                                />
                            </div>
                            <div className="grid grid-cols-3 gap-2">
                                <div>
                                    <label className="block font-semibold text-slate-700 mb-1">City *</label>
                                    <input
                                        required
                                        value={form.city}
                                        onChange={(e) => setForm({ ...form, city: e.target.value })}
                                        className="w-full px-3 py-2 rounded-xl border border-slate-200 outline-none focus:border-emerald-500"
                                    />
                                </div>
                                <div>
                                    <label className="block font-semibold text-slate-700 mb-1">State *</label>
                                    <input
                                        required
                                        value={form.state}
                                        onChange={(e) => setForm({ ...form, state: e.target.value })}
                                        className="w-full px-3 py-2 rounded-xl border border-slate-200 outline-none focus:border-emerald-500"
                                    />
                                </div>
                                <div>
                                    <label className="block font-semibold text-slate-700 mb-1">PIN *</label>
                                    <input
                                        required
                                        value={form.postalCode}
                                        onChange={(e) => setForm({ ...form, postalCode: e.target.value })}
                                        className="w-full px-3 py-2 rounded-xl border border-slate-200 outline-none focus:border-emerald-500"
                                    />
                                </div>
                            </div>
                            <label className="flex items-center gap-2 cursor-pointer pt-1">
                                <input
                                    type="checkbox"
                                    checked={form.isActive}
                                    onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                                    className="accent-emerald-600"
                                />
                                <span className="font-semibold text-slate-700">Warehouse is Active</span>
                            </label>
                            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-semibold">
                                    Cancel
                                </button>
                                <button type="submit" disabled={saving} className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold disabled:opacity-50">
                                    {saving ? 'Saving...' : 'Save Warehouse'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    )
}
