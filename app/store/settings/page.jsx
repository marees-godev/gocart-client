'use client'

import React, { useState, useEffect } from 'react'
import Image from 'next/image'
import {
    Store,
    Mail,
    Phone,
    MapPin,
    Building2,
    DollarSign,
    Clock,
    Camera,
    Save,
    AlertCircle,
    ShieldCheck,
    CreditCard,
    ToggleLeft,
    ToggleRight,
    Send,
    CheckCircle2,
    XCircle,
    Globe,
    ExternalLink
} from 'lucide-react'
import { useStore } from '@/components/store/StoreLayout'
import { graphqlRequest } from '@/lib/apiClient'
import { validatePhoneNumber } from '@/lib/phoneValidation'
import PhoneValidationHint from '@/components/PhoneValidationHint'
import {
    UPDATE_STORE_MUTATION,
    PUBLISH_STORE_MUTATION,
    UNPUBLISH_STORE_MUTATION,
    SUBMIT_KYC_MUTATION,
    APPEAL_STORE_MUTATION,
    GET_STORE_APPEALS_QUERY,
    CLOSE_STORE_MUTATION
} from '@/lib/graphql/store'
import {
    GET_MERCHANT_QUERY,
    UPDATE_MERCHANT_MUTATION,
    GET_MERCHANT_APPEALS_QUERY,
    MERCHANT_APPEAL_MUTATION,
    DELETE_MERCHANT_MUTATION
} from '@/lib/graphql/merchant'
import { useDialog } from '@/components/DialogProvider'
import ImageCropModal from '@/components/ImageCropModal'
import { tryPresignedStoreUpload, isPersistentImageUrl } from '@/lib/imageUpload'
import toast from 'react-hot-toast'

export default function MerchantStoreSettings() {
    const { storeInfo, refetchStore, submittingStatus, submitDraftStore } = useStore()
    const { prompt: promptDialog } = useDialog()
    const [activeTab, setActiveTab] = useState('general') // 'general' | 'payout' | 'policies' | 'merchant'
    const [saving, setSaving] = useState(false)
    const [togglingPublish, setTogglingPublish] = useState(false)
    const [cropLogoFile, setCropLogoFile] = useState(null)
    const [logoFile, setLogoFile] = useState(null)
    const [uploadingLogo, setUploadingLogo] = useState(false)
    const [merchantProfile, setMerchantProfile] = useState(null)
    const [merchantForm, setMerchantForm] = useState({
        businessName: '',
        firstName: '',
        lastName: '',
        businessPhone: '',
        panCardNumber: '',
    })
    const [merchantAppeals, setMerchantAppeals] = useState([])
    const [storeAppeals, setStoreAppeals] = useState([])
    const [savingMerchant, setSavingMerchant] = useState(false)

    useEffect(() => {
        if (!storeInfo?.merchantId) return
        Promise.allSettled([
            graphqlRequest(GET_MERCHANT_QUERY, { id: storeInfo.merchantId }),
            graphqlRequest(GET_MERCHANT_APPEALS_QUERY, { merchantId: storeInfo.merchantId }),
            storeInfo?.id ? graphqlRequest(GET_STORE_APPEALS_QUERY, { storeId: storeInfo.id }) : Promise.resolve(null),
        ]).then(([mRes, maRes, saRes]) => {
            if (mRes.status === 'fulfilled' && mRes.value?.merchant) {
                const m = mRes.value.merchant
                setMerchantProfile(m)
                setMerchantForm({
                    businessName: m.businessName || '',
                    firstName: m.firstName || '',
                    lastName: m.lastName || '',
                    businessPhone: m.businessPhone || '',
                    panCardNumber: m.panCardNumber || '',
                })
            }
            if (maRes.status === 'fulfilled' && Array.isArray(maRes.value?.merchantAppeals)) {
                setMerchantAppeals(maRes.value.merchantAppeals)
            }
            if (saRes.status === 'fulfilled' && Array.isArray(saRes.value?.storeAppeals)) {
                setStoreAppeals(saRes.value.storeAppeals)
            }
        })
    }, [storeInfo?.merchantId, storeInfo?.id])

    // Form state initialized from merchant's actual store
    const [storeData, setStoreData] = useState({
        name: '',
        username: '',
        email: '',
        contact: '',
        description: '',
        address: '',
        city: 'New York',
        state: 'NY',
        zip: '10001',
        country: 'United States',
        taxId: '',
        logo: null,
        banner: null,
        isVacationMode: false,
        vacationMessage: "We're currently taking a short break. Orders will resume shortly!",
        currency: 'USD ($)',
        payoutMethod: 'bank_transfer',
        accountHolderName: '',
        bankName: '',
        accountNumber: '',
        routingNumber: ''
    })

    // Sync form state when storeInfo is loaded/refetched
    useEffect(() => {
        if (storeInfo) {
            setStoreData(prev => ({
                ...prev,
                name: storeInfo.name || '',
                username: storeInfo.slug || '',
                email: storeInfo.businessEmail || '',
                contact: storeInfo.businessPhone || '',
                description: storeInfo.description || '',
                address: storeInfo.address || '',
                logo: storeInfo.logoUrl || null,
                isVacationMode: Boolean(storeInfo.isVacationMode),
                taxId: storeInfo.gstin || prev.taxId,
                accountHolderName: prev.accountHolderName || storeInfo.name || '',
            }))
        }
    }, [storeInfo])

    const handleChange = (e) => {
        const { name, value, type, checked } = e.target
        setStoreData((prev) => ({
            ...prev,
            [name]: type === 'checkbox' ? checked : value
        }))
    }

    const handleTogglePublish = async () => {
        if (!storeInfo?.id) return
        setTogglingPublish(true)
        try {
            if (storeInfo.isPublished) {
                await graphqlRequest(UNPUBLISH_STORE_MUTATION, { id: storeInfo.id })
                toast.success("Storefront unpublished from public directory")
            } else {
                await graphqlRequest(PUBLISH_STORE_MUTATION, { id: storeInfo.id })
                toast.success("Storefront published live to shoppers!")
            }
            if (refetchStore) await refetchStore()
        } catch (err) {
            console.error("Error toggling store publish state:", err)
            toast.error(err.message || "Failed to update publish state")
        } finally {
            setTogglingPublish(false)
        }
    }

    const handleSubmit = async (e) => {
        e.preventDefault()
        if (!storeInfo?.id) {
            toast.error("No store record found to update")
            return
        }

        const phoneCheck = validatePhoneNumber(storeData.contact, { required: true, label: 'Business phone number' })
        if (!phoneCheck.valid) {
            toast.error(phoneCheck.error)
            return
        }

        setSaving(true)
        try {
            const cleanSlug = (storeData.username || storeData.name)
                .toLowerCase()
                .trim()
                .replace(/[^a-z0-9]/g, '-')
                .replace(/-+/g, '-')

            const input = {
                id: storeInfo.id,
                name: storeData.name.trim(),
                slug: cleanSlug,
                description: storeData.description.trim(),
                businessEmail: storeData.email.trim(),
                businessPhone: storeData.contact.trim(),
                address: storeData.address.trim(),
                isVacationMode: Boolean(storeData.isVacationMode),
            }

            if (logoFile) {
                const publicUrl = await tryPresignedStoreUpload(logoFile, 'logo')
                if (publicUrl) {
                    input.logoUrl = publicUrl
                } else {
                    input.logo = logoFile
                }
            } else if (isPersistentImageUrl(storeData.logo)) {
                input.logoUrl = storeData.logo.trim()
            }

            const res = await graphqlRequest(UPDATE_STORE_MUTATION, { input })
            if (res?.updateStore?.logoUrl) {
                setStoreData(prev => ({ ...prev, logo: res.updateStore.logoUrl }))
                setLogoFile(null)
            }

            toast.success("Store settings updated successfully!")
            if (refetchStore) await refetchStore()
        } catch (err) {
            console.error("Failed to update store settings:", err)
            toast.error(err.message || "Failed to save settings")
        } finally {
            setSaving(false)
        }
    }

    const approvalStatus = storeInfo?.approvalStatus || 'DRAFT'
    const isDraft = approvalStatus === 'DRAFT' || approvalStatus === 'draft'
    const isApproved = approvalStatus === 'APPROVED' || approvalStatus === 'approved'
    const isPending = approvalStatus === 'PENDING' || approvalStatus === 'pending'
    const isRejected = approvalStatus === 'REJECTED' || approvalStatus === 'rejected'

    return (
        <div className="w-full text-slate-600 mb-28 space-y-6">
            {/* Page Header */}
            <div>
                <h1 className="text-2xl text-slate-500">
                    Store <span className="text-slate-800 font-medium">Settings</span>
                </h1>
                <p className="text-sm text-slate-400 mt-1">
                    Manage your merchant profile, branding, lifecycle status, and store operations.
                </p>
            </div>

            {/* Store Status & Lifecycle Control Card */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                    <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Store Approval Status</p>
                        <div className="flex items-center gap-2 mt-1">
                            <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
                                isApproved
                                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                    : isDraft
                                    ? 'bg-amber-100 text-amber-800 border border-amber-300'
                                    : isRejected
                                    ? 'bg-rose-100 text-rose-800 border border-rose-300'
                                    : 'bg-blue-100 text-blue-800 border border-blue-300'
                            }`}>
                                {isApproved ? '● Active & Approved' : `Status: ${approvalStatus}`}
                            </span>

                            {storeInfo?.slug && isApproved && (
                                <a
                                    href={`/shop/${storeInfo.slug}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1 text-xs font-semibold text-green-600 hover:underline"
                                >
                                    /shop/{storeInfo.slug} <ExternalLink size={12} />
                                </a>
                            )}
                        </div>
                    </div>

                    {/* Action button based on status */}
                    <div className="flex items-center gap-3">
                        {isDraft && (
                            <button
                                type="button"
                                onClick={() => submitDraftStore(storeInfo?.id)}
                                disabled={submittingStatus}
                                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-green-600 hover:bg-green-700 text-white font-semibold text-xs shadow-md transition active:scale-95 disabled:opacity-50"
                            >
                                <Send size={14} />
                                {submittingStatus ? "Submitting..." : "Submit Store for Admin Review"}
                            </button>
                        )}

                        {isRejected && (
                            <button
                                type="button"
                                onClick={() => submitDraftStore(storeInfo?.id)}
                                disabled={submittingStatus}
                                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs shadow-md transition active:scale-95 disabled:opacity-50"
                            >
                                <Send size={14} />
                                {submittingStatus ? "Submitting..." : "Re-submit Application"}
                            </button>
                        )}

                        {isApproved && (
                            <button
                                type="button"
                                onClick={handleTogglePublish}
                                disabled={togglingPublish}
                                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold border transition ${
                                    storeInfo?.isPublished
                                        ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                                        : 'bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200'
                                }`}
                            >
                                <Globe size={14} />
                                {togglingPublish
                                    ? "Updating..."
                                    : storeInfo?.isPublished
                                    ? "Storefront Live (Click to Unpublish)"
                                    : "Storefront Hidden (Click to Publish)"}
                            </button>
                        )}
                    </div>
                </div>

                {isDraft && (
                    <div className="text-xs text-amber-800 bg-amber-50 p-3.5 rounded-xl border border-amber-200 flex items-start gap-2.5">
                        <AlertCircle size={16} className="text-amber-600 shrink-0 mt-0.5" />
                        <p>
                            <strong>Action Required:</strong> Your store application is currently in <strong>Draft</strong> status. GoCart administrators cannot view or approve draft applications. Submit your application so our team can approve your store and activate public sales.
                        </p>
                    </div>
                )}

                {isPending && (
                    <div className="text-xs text-blue-800 bg-blue-50 p-3.5 rounded-xl border border-blue-200 flex items-start gap-2.5">
                        <Clock size={16} className="text-blue-600 shrink-0 mt-0.5" />
                        <p>
                            <strong>Application in Review:</strong> Your store has been submitted to administrators. You can configure your catalog items while waiting for administrator approval.
                        </p>
                    </div>
                )}

                {isRejected && (
                    <div className="text-xs text-rose-800 bg-rose-50 p-3.5 rounded-xl border border-rose-200 flex items-start gap-2.5">
                        <XCircle size={16} className="text-rose-600 shrink-0 mt-0.5" />
                        <p>
                            <strong>Application Rejected:</strong> {storeInfo?.rejectionReason || "Please review your store information and re-submit your application."}
                        </p>
                    </div>
                )}
            </div>

            {/* Navigation Tabs */}
            <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
                <button
                    type="button"
                    onClick={() => setActiveTab('general')}
                    className={`px-4 py-2 text-sm font-medium rounded-lg transition-all ${
                        activeTab === 'general'
                            ? 'bg-slate-900 text-white shadow-sm'
                            : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
                    }`}
                >
                    Store Profile & Branding
                </button>
                <button
                    type="button"
                    onClick={() => setActiveTab('payout')}
                    className={`px-4 py-2 text-sm font-medium rounded-lg transition-all ${
                        activeTab === 'payout'
                            ? 'bg-slate-900 text-white shadow-sm'
                            : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
                    }`}
                >
                    Payout & Banking
                </button>
                <button
                    type="button"
                    onClick={() => setActiveTab('policies')}
                    className={`px-4 py-2 text-sm font-medium rounded-lg transition-all ${
                        activeTab === 'policies'
                            ? 'bg-slate-900 text-white shadow-sm'
                            : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
                    }`}
                >
                    Store Operations & Vacation
                </button>
                <button
                    type="button"
                    onClick={() => setActiveTab('merchant')}
                    className={`px-4 py-2 text-sm font-medium rounded-lg transition-all ${
                        activeTab === 'merchant'
                            ? 'bg-slate-900 text-white shadow-sm'
                            : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
                    }`}
                >
                    Merchant Account & Appeals
                </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-8">

                
                {/* TAB 1: GENERAL STORE PROFILE */}
                {activeTab === 'general' && (
                    <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-6 shadow-sm">
                        <div className="border-b border-slate-100 pb-4">
                            <h3 className="text-lg font-semibold text-slate-800">Store Branding</h3>
                            <p className="text-xs text-slate-400">Upload your storefront logo and brand imagery.</p>
                        </div>

                        {/* Store Logo & Branding Upload */}
                        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6">
                            <div className="relative group">
                                <div className="w-24 h-24 rounded-2xl bg-slate-100 border-2 border-dashed border-slate-300 flex items-center justify-center overflow-hidden">
                                    {storeData.logo ? (
                                        <Image
                                            src={storeData.logo}
                                            alt="Store Logo"
                                            width={96}
                                            height={96}
                                            className="w-full h-full object-cover"
                                        />
                                    ) : (
                                        <Store size={32} className="text-slate-400" />
                                    )}
                                </div>
                                <label className="absolute -bottom-2 -right-2 p-2 bg-slate-900 text-white rounded-full shadow-md cursor-pointer hover:bg-slate-800 transition">
                                    <Camera size={14} />
                                    <input
                                        type="file"
                                        accept="image/*"
                                        className="hidden"
                                        onChange={(e) => {
                                            if (e.target.files?.[0]) {
                                                setCropLogoFile(e.target.files[0])
                                                e.target.value = ''
                                            }
                                        }}
                                    />
                                </label>
                            </div>
                            <div className="space-y-1">
                                <h4 className="text-sm font-semibold text-slate-800">Storefront Logo</h4>
                                <p className="text-xs text-slate-400">
                                    Recommended format: PNG, JPG, or SVG. Min size: 400x400px.
                                </p>
                            </div>
                        </div>

                        {/* Form Inputs Grid */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-4">
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                    Store Name
                                </label>
                                <input
                                    type="text"
                                    name="name"
                                    value={storeData.name}
                                    onChange={handleChange}
                                    required
                                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:border-slate-800 focus:ring-1 focus:ring-slate-800 outline-none text-slate-800 text-sm"
                                    placeholder="e.g. Happy Shop"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                    Store Username (URL Slug)
                                </label>
                                <div className="relative flex items-center">
                                    <span className="absolute left-3.5 text-xs text-slate-400 select-none">gocart.com/shop/</span>
                                    <input
                                        type="text"
                                        name="username"
                                        value={storeData.username}
                                        onChange={handleChange}
                                        required
                                        className="w-full pl-32 pr-4 py-2.5 rounded-xl border border-slate-300 focus:border-slate-800 focus:ring-1 focus:ring-slate-800 outline-none text-slate-800 text-sm"
                                        placeholder="happyshop"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                    Business Email
                                </label>
                                <div className="relative">
                                    <input
                                        type="email"
                                        name="email"
                                        value={storeData.email}
                                        onChange={handleChange}
                                        required
                                        className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 focus:border-slate-800 focus:ring-1 focus:ring-slate-800 outline-none text-slate-800 text-sm"
                                    />
                                    <Mail size={16} className="absolute left-3.5 top-3 text-slate-400" />
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                    Business Phone Number
                                </label>
                                <div className="relative">
                                    <input
                                        type="tel"
                                        name="contact"
                                        value={storeData.contact}
                                        onChange={handleChange}
                                        required
                                        className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 focus:border-slate-800 focus:ring-1 focus:ring-slate-800 outline-none text-slate-800 text-sm"
                                    />
                                    <Phone size={16} className="absolute left-3.5 top-3 text-slate-400" />
                                </div>
                                <PhoneValidationHint value={storeData.contact} required label="Business phone number" />
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                Store Description / Bio
                            </label>
                            <textarea
                                rows={4}
                                name="description"
                                value={storeData.description}
                                onChange={handleChange}
                                placeholder="Describe what makes your store unique..."
                                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:border-slate-800 focus:ring-1 focus:ring-slate-800 outline-none text-slate-800 text-sm resize-none"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                Physical Business Address
                            </label>
                            <div className="relative">
                                <input
                                    type="text"
                                    name="address"
                                    value={storeData.address}
                                    onChange={handleChange}
                                    placeholder="Street, Building, Suite #"
                                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 focus:border-slate-800 focus:ring-1 focus:ring-slate-800 outline-none text-slate-800 text-sm"
                                />
                                <MapPin size={16} className="absolute left-3.5 top-3 text-slate-400" />
                            </div>
                        </div>
                    </div>
                )}

                {/* TAB 2: PAYOUT & BANKING */}
                {activeTab === 'payout' && (
                    <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-6 shadow-sm">
                        <div className="border-b border-slate-100 pb-4">
                            <h3 className="text-lg font-semibold text-slate-800">Payout & Financial Settings</h3>
                            <p className="text-xs text-slate-400">
                                Configure where your earnings and order disbursements are deposited.
                            </p>
                        </div>

                        <div className="rounded-xl bg-green-50 border border-green-200 p-4 flex items-start gap-3">
                            <ShieldCheck size={20} className="text-green-600 shrink-0 mt-0.5" />
                            <div className="text-xs text-green-800">
                                <span className="font-semibold">Automated Bi-Weekly Payouts Enabled:</span> Earnings from fulfilled orders are automatically transferred to your designated bank account every other Monday.
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                    Account Holder Full Name
                                </label>
                                <input
                                    type="text"
                                    name="accountHolderName"
                                    value={storeData.accountHolderName}
                                    onChange={handleChange}
                                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:border-slate-800 focus:ring-1 focus:ring-slate-800 outline-none text-slate-800 text-sm"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                    Bank Name
                                </label>
                                <input
                                    type="text"
                                    name="bankName"
                                    value={storeData.bankName}
                                    onChange={handleChange}
                                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:border-slate-800 focus:ring-1 focus:ring-slate-800 outline-none text-slate-800 text-sm"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                    Account Number / IBAN
                                </label>
                                <input
                                    type="text"
                                    name="accountNumber"
                                    value={storeData.accountNumber}
                                    onChange={handleChange}
                                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:border-slate-800 focus:ring-1 focus:ring-slate-800 outline-none text-slate-800 text-sm"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                    Routing Number / SWIFT
                                </label>
                                <input
                                    type="text"
                                    name="routingNumber"
                                    value={storeData.routingNumber}
                                    onChange={handleChange}
                                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:border-slate-800 focus:ring-1 focus:ring-slate-800 outline-none text-slate-800 text-sm"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                    Tax ID / GSTIN / EIN
                                </label>
                                <input
                                    type="text"
                                    name="taxId"
                                    value={storeData.taxId}
                                    onChange={handleChange}
                                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:border-slate-800 focus:ring-1 focus:ring-slate-800 outline-none text-slate-800 text-sm"
                                />
                            </div>
                        </div>

                        <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                            <div className="text-xs text-slate-500">
                                KYC Status: <strong className="text-slate-800">{storeInfo?.kycStatus || 'NOT_SUBMITTED'}</strong>
                            </div>
                            <button
                                type="button"
                                onClick={async () => {
                                    if (!storeInfo?.id) return
                                    const toastId = toast.loading('Submitting KYC details...')
                                    try {
                                        await graphqlRequest(SUBMIT_KYC_MUTATION, {
                                            input: {
                                                storeId: storeInfo.id,
                                                bankName: storeData.bankName || 'Default Bank',
                                                accountNumber: storeData.accountNumber || '0000000000',
                                                accountHolderName: storeData.accountHolderName || storeData.name,
                                                ifscCode: storeData.routingNumber || undefined,
                                                gstin: storeData.taxId || '22AAAAA0000A1Z5',
                                            },
                                        })
                                        toast.success('KYC submitted for verification!', { id: toastId })
                                        if (refetchStore) await refetchStore()
                                    } catch (err) {
                                        toast.error(err.message || 'KYC submission failed', { id: toastId })
                                    }
                                }}
                                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl transition cursor-pointer"
                            >
                                Submit KYC Verification
                            </button>
                        </div>
                    </div>
                )}

                {/* TAB 3: STORE OPERATIONS & VACATION */}
                {activeTab === 'policies' && (
                    <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-6 shadow-sm">
                        <div className="border-b border-slate-100 pb-4">
                            <h3 className="text-lg font-semibold text-slate-800">Store Operations & Availability</h3>
                            <p className="text-xs text-slate-400">
                                Temporarily pause orders or configure your store availability.
                            </p>
                        </div>

                        {/* Vacation Mode Toggle */}
                        <div className="p-5 rounded-2xl border border-slate-200 bg-slate-50/60 flex items-start justify-between gap-4">
                            <div className="space-y-1">
                                <h4 className="text-sm font-semibold text-slate-800 flex items-center gap-2">
                                    <Clock size={16} className="text-slate-500" /> Vacation / Maintenance Mode
                                </h4>
                                <p className="text-xs text-slate-500 max-w-xl">
                                    When enabled, your products will remain visible to customers, but checkout will be paused with a friendly notification message.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setStoreData((prev) => ({ ...prev, isVacationMode: !prev.isVacationMode }))}
                                className={`w-12 h-6 flex items-center rounded-full p-1 cursor-pointer transition-colors ${
                                    storeData.isVacationMode ? 'bg-amber-500' : 'bg-slate-300'
                                }`}
                            >
                                <div
                                    className={`bg-white w-4 h-4 rounded-full shadow transform transition-transform ${
                                        storeData.isVacationMode ? 'translate-x-6' : 'translate-x-0'
                                    }`}
                                />
                            </button>
                        </div>

                        {storeData.isVacationMode && (
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                    Vacation Banner Message
                                </label>
                                <textarea
                                    rows={3}
                                    name="vacationMessage"
                                    value={storeData.vacationMessage}
                                    onChange={handleChange}
                                    className="w-full px-4 py-2.5 rounded-xl border border-amber-300 focus:border-amber-500 focus:ring-1 focus:ring-amber-500 outline-none text-slate-800 text-sm bg-amber-50/20 resize-none"
                                />
                            </div>
                        )}

                        <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                            {(storeInfo?.approvalStatus === 'REJECTED' || storeInfo?.approvalStatus === 'SUSPENDED') && (
                                <button
                                    type="button"
                                    onClick={async () => {
                                        const reason = await promptDialog({
                                            title: 'Appeal Store Decision',
                                            description: 'Explain the updates or corrections you have made for admin review.',
                                            label: 'Appeal justification',
                                            placeholder: 'Describe why your store should be reconsidered...',
                                            multiline: true,
                                            confirmText: 'Submit Appeal',
                                            variant: 'warning',
                                        })
                                        if (!reason || !storeInfo?.id) return
                                        const toastId = toast.loading('Submitting store appeal...')
                                        try {
                                            await graphqlRequest(APPEAL_STORE_MUTATION, { id: storeInfo.id, reason })
                                            toast.success('Store appeal submitted!', { id: toastId })
                                        } catch (err) {
                                            toast.error(err.message || 'Appeal failed', { id: toastId })
                                        }
                                    }}
                                    className="px-4 py-2 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-xl text-xs font-bold cursor-pointer"
                                >
                                    Appeal Store Decision
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={async () => {
                                    const reason = await promptDialog({
                                        title: 'Close Store',
                                        description: 'Closing your store will take your storefront offline. Please provide a reason.',
                                        label: 'Reason for closing store',
                                        placeholder: 'Enter reason for closing this store...',
                                        multiline: true,
                                        confirmText: 'Close Store',
                                        variant: 'danger',
                                    })
                                    if (!reason || !storeInfo?.id) return
                                    const toastId = toast.loading('Closing store...')
                                    try {
                                        await graphqlRequest(CLOSE_STORE_MUTATION, { id: storeInfo.id, reason })
                                        toast.success('Store closed', { id: toastId })
                                        if (refetchStore) await refetchStore()
                                    } catch (err) {
                                        toast.error(err.message || 'Failed to close store', { id: toastId })
                                    }
                                }}
                                className="px-4 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-bold cursor-pointer ml-auto"
                            >
                                Close Store Permanently
                            </button>
                        </div>
                    </div>
                )}

                {/* TAB 4: MERCHANT ACCOUNT & APPEALS */}
                {activeTab === 'merchant' && (
                    <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-6 shadow-sm">
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                            <div>
                                <h3 className="text-lg font-semibold text-slate-800">Merchant Profile & Compliance</h3>
                                <p className="text-xs text-slate-400">
                                    Manage your merchant legal entity, PAN card, and account/store appeals.
                                </p>
                            </div>
                            {merchantProfile?.status && (
                                <span className="px-3 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-800">
                                    Status: {merchantProfile.status}
                                </span>
                            )}
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                            <div>
                                <label className="block font-semibold text-slate-700 mb-1">Legal Business Name</label>
                                <input
                                    type="text"
                                    value={merchantForm.businessName}
                                    onChange={(e) => setMerchantForm({ ...merchantForm, businessName: e.target.value })}
                                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 outline-none focus:border-slate-800"
                                />
                            </div>
                            <div>
                                <label className="block font-semibold text-slate-700 mb-1">PAN Card Number</label>
                                <input
                                    type="text"
                                    value={merchantForm.panCardNumber}
                                    onChange={(e) => setMerchantForm({ ...merchantForm, panCardNumber: e.target.value })}
                                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 outline-none focus:border-slate-800 uppercase font-mono"
                                />
                            </div>
                            <div>
                                <label className="block font-semibold text-slate-700 mb-1">First Name</label>
                                <input
                                    type="text"
                                    value={merchantForm.firstName}
                                    onChange={(e) => setMerchantForm({ ...merchantForm, firstName: e.target.value })}
                                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 outline-none focus:border-slate-800"
                                />
                            </div>
                            <div>
                                <label className="block font-semibold text-slate-700 mb-1">Last Name</label>
                                <input
                                    type="text"
                                    value={merchantForm.lastName}
                                    onChange={(e) => setMerchantForm({ ...merchantForm, lastName: e.target.value })}
                                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 outline-none focus:border-slate-800"
                                />
                            </div>
                            <div>
                                <label className="block font-semibold text-slate-700 mb-1">Business Phone</label>
                                <input
                                    type="tel"
                                    value={merchantForm.businessPhone}
                                    onChange={(e) => setMerchantForm({ ...merchantForm, businessPhone: e.target.value })}
                                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 outline-none focus:border-slate-800"
                                />
                                <PhoneValidationHint value={merchantForm.businessPhone} required={false} label="Business phone" />
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    disabled={savingMerchant || !storeInfo?.merchantId}
                                    onClick={async () => {
                                        const merchantPhoneCheck = validatePhoneNumber(merchantForm.businessPhone, { required: false, label: 'Business phone' })
                                        if (!merchantPhoneCheck.valid) {
                                            toast.error(merchantPhoneCheck.error)
                                            return
                                        }
                                        setSavingMerchant(true)
                                        try {
                                            const res = await graphqlRequest(UPDATE_MERCHANT_MUTATION, {
                                                id: storeInfo.merchantId,
                                                input: merchantForm,
                                            })
                                            if (res?.updateMerchant) {
                                                setMerchantProfile(res.updateMerchant)
                                                toast.success('Merchant profile updated!')
                                            }
                                        } catch (err) {
                                            toast.error(err.message || 'Failed to update merchant profile')
                                        } finally {
                                            setSavingMerchant(false)
                                        }
                                    }}
                                    className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50"
                                >
                                    {savingMerchant ? 'Saving...' : 'Update Merchant Profile'}
                                </button>
                                {(merchantProfile?.status === 'REJECTED' || merchantProfile?.status === 'SUSPENDED') && (
                                    <button
                                        type="button"
                                        onClick={async () => {
                                            const reason = await promptDialog({
                                                title: 'Appeal Merchant Status',
                                                description: 'Explain why your merchant account should be reinstated.',
                                                label: 'Appeal Reason',
                                                confirmText: 'Submit Appeal',
                                                variant: 'warning',
                                            })
                                            if (!reason) return
                                            try {
                                                const res = await graphqlRequest(MERCHANT_APPEAL_MUTATION, {
                                                    merchantId: storeInfo.merchantId,
                                                    reason,
                                                })
                                                if (res?.merchantAppeal) {
                                                    setMerchantAppeals((prev) => [res.merchantAppeal, ...prev])
                                                    toast.success('Merchant appeal submitted!')
                                                }
                                            } catch (err) {
                                                toast.error(err.message || 'Appeal failed')
                                            }
                                        }}
                                        className="px-4 py-2 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-xl text-xs font-bold cursor-pointer"
                                    >
                                        Appeal Merchant Decision
                                    </button>
                                )}
                            </div>

                            <button
                                type="button"
                                onClick={async () => {
                                    const reason = await promptDialog({
                                        title: 'Delete Merchant Account',
                                        description: 'Type DELETE to confirm deleting your merchant account.',
                                        label: 'Confirmation',
                                        confirmText: 'Delete Account',
                                        variant: 'danger',
                                    })
                                    if (reason !== 'DELETE' || !storeInfo?.merchantId) return
                                    try {
                                        const res = await graphqlRequest(DELETE_MERCHANT_MUTATION, { id: storeInfo.merchantId })
                                        if (res?.deleteMerchant === false) {
                                            throw new Error('Failed to delete merchant account')
                                        }
                                        toast.success('Merchant account deleted')
                                    } catch (err) {
                                        toast.error(err.message || 'Failed to delete merchant account')
                                    }
                                }}
                                className="px-4 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-bold cursor-pointer"
                            >
                                Delete Merchant Account
                            </button>
                        </div>

                        {(storeAppeals.length > 0 || merchantAppeals.length > 0) && (
                            <div className="pt-4 border-t border-slate-100 space-y-2 text-xs">
                                <h4 className="font-bold text-slate-800">Appeals History</h4>
                                {[...storeAppeals, ...merchantAppeals].map((ap) => (
                                    <div key={ap.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
                                        <div>
                                            <p className="font-semibold text-slate-800">{ap.reason}</p>
                                            {ap.adminComment && <p className="text-slate-500 mt-0.5">Admin: {ap.adminComment}</p>}
                                        </div>
                                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 text-slate-800">
                                            {ap.status}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {/* Save Button */}
                <div className="flex items-center justify-end gap-4">
                    <button
                        type="submit"
                        disabled={saving}
                        className="flex items-center gap-2 px-8 py-3 bg-slate-900 hover:bg-slate-800 text-white font-medium text-sm rounded-xl shadow-md active:scale-95 transition-all disabled:opacity-50"
                    >
                        <Save size={16} /> {saving ? "Saving Settings..." : "Save Settings"}
                    </button>
                </div>
            </form>

            {cropLogoFile && (
                <ImageCropModal
                    file={cropLogoFile}
                    title="Crop Storefront Logo"
                    shape="rect"
                    aspect={1}
                    outputWidth={500}
                    onCancel={() => setCropLogoFile(null)}
                    onCrop={async (croppedFile, previewUrl) => {
                        setCropLogoFile(null)
                        setLogoFile(croppedFile)
                        setStoreData(prev => ({ ...prev, logo: previewUrl }))
                        setUploadingLogo(true)
                        try {
                            const publicUrl = await tryPresignedStoreUpload(croppedFile, 'logo')
                            if (publicUrl) {
                                setStoreData(prev => ({ ...prev, logo: publicUrl }))
                                setLogoFile(null)
                            }
                        } catch (err) {
                            toast.error(err.message || 'Invalid logo file')
                        } finally {
                            setUploadingLogo(false)
                        }
                    }}
                />
            )}
        </div>
    )
}
