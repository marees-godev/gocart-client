'use client'

import React, { useState } from 'react'
import { Mail, CheckCircle2, ArrowRight, ShieldCheck, Sparkles, Gift, Zap, Truck } from 'lucide-react'
import toast from 'react-hot-toast'
import { graphqlRequest } from '@/lib/apiClient'
import { SUBSCRIBE_NEWSLETTER_MUTATION } from '@/lib/graphql/notification'

export default function Newsletter() {
    const [email, setEmail] = useState('')
    const [subscriptionResult, setSubscriptionResult] = useState(null) // { message, alreadySubscribed }
    const [submitting, setSubmitting] = useState(false)

    const handleSubmit = async (e) => {
        e.preventDefault()
        if (!email || !email.includes('@')) {
            toast.error('Please enter a valid email address')
            return
        }
        setSubmitting(true)
        try {
            const res = await graphqlRequest(SUBSCRIBE_NEWSLETTER_MUTATION, { email: email.trim() })
            const payload = res?.subscribeNewsletter
            if (payload?.success) {
                const msg =
                    payload.message ||
                    (payload.alreadySubscribed
                        ? 'You are already subscribed to GoCart updates!'
                        : "You're on the list! Check your inbox for your 10% coupon.")

                setSubscriptionResult({
                    message: msg,
                    alreadySubscribed: Boolean(payload.alreadySubscribed),
                })

                if (payload.alreadySubscribed) {
                    toast(msg, { icon: 'ℹ️' })
                } else {
                    toast.success(msg)
                }
                setEmail('')
            } else {
                toast.error(payload?.message || 'Subscription failed')
            }
        } catch (err) {
            toast.error(err.message || 'Could not subscribe right now')
        } finally {
            setSubmitting(false)
        }
    }

    return (
        <div className='max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8 select-none'>
            <div className="relative bg-gradient-to-tr from-black via-emerald-950 to-green-800 text-white rounded-3xl border border-green-700/40 shadow-lg overflow-hidden">
                <div
                    className="absolute inset-0 opacity-30 pointer-events-none"
                    style={{
                        backgroundImage: 'radial-gradient(circle at 1px 1px, rgba(34,197,94,0.22) 1px, transparent 0)',
                        backgroundSize: '24px 24px',
                    }}
                />
                <div className="absolute -top-24 -right-24 w-80 h-80 bg-green-600/15 rounded-full blur-3xl pointer-events-none" />
                <div className="absolute -bottom-24 -left-24 w-72 h-72 bg-green-500/15 rounded-full blur-3xl pointer-events-none" />

                <div className="relative z-10 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-6 p-5 sm:p-7">
                    {/* Left: Spacious Editorial Copy & Integrated Form */}
                    <div className="flex-1 min-w-0 space-y-4">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-green-600 text-white text-xs font-semibold tracking-wide shadow-2xs">
                            <Sparkles size={13} className="text-white" />
                            GoCart Insider
                        </span>

                        <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-white leading-snug">
                            Take 10% off your next order &amp; <span className="text-green-400">get first dibs on new drops.</span>
                        </h2>

                        <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-3xl">
                            Weekly curated picks, private member codes, and instant restock alerts — straight to your inbox.
                        </p>

                        {subscriptionResult ? (
                            <div className={`inline-flex items-center gap-2.5 px-5 py-3.5 rounded-2xl border font-semibold text-sm ${
                                subscriptionResult.alreadySubscribed
                                    ? 'bg-amber-500/15 border-amber-400/30 text-amber-300'
                                    : 'bg-green-500/15 border-green-400/30 text-green-300'
                            }`}>
                                <CheckCircle2 size={18} className="shrink-0" />
                                <span>{subscriptionResult.message}</span>
                            </div>
                        ) : (
                            <form
                                onSubmit={handleSubmit}
                                className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 bg-white p-2 rounded-2xl border border-green-500/30 shadow-md w-full max-w-2xl"
                            >
                                <div className="relative flex-1 flex items-center">
                                    <Mail size={16} className="ml-3.5 text-slate-400 shrink-0" />
                                    <input
                                        type="email"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        placeholder="you@example.com"
                                        className="w-full px-3 py-2.5 bg-transparent text-slate-900 placeholder-slate-400 text-sm focus:outline-none"
                                        required
                                    />
                                </div>
                                <button
                                    type="submit"
                                    disabled={submitting}
                                    className="px-6 py-3 bg-green-600 hover:bg-green-500 active:scale-95 transition text-white font-semibold text-sm rounded-xl shrink-0 cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60 shadow-sm"
                                >
                                    {submitting ? 'Subscribing...' : <>Subscribe <ArrowRight size={15} /></>}
                                </button>
                            </form>
                        )}

                        <p className="flex items-center gap-2 text-xs text-slate-400">
                            <ShieldCheck size={14} className="text-green-400 shrink-0" />
                            No spam, ever. Unsubscribe anytime with a single click.
                        </p>
                    </div>

                    {/* Right: Clean Member Perks Card */}
                    <div className="w-full lg:w-[380px] shrink-0 bg-white/10 backdrop-blur-md rounded-2xl border border-white/15 p-6 shadow-sm space-y-4">
                        <div className="flex items-center justify-between border-b border-white/10 pb-3">
                            <div>
                                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Member Benefits</p>
                                <p className="text-base font-bold text-white mt-0.5">What&apos;s inside every week</p>
                            </div>
                            <span className="px-2.5 py-1 rounded-lg bg-green-500/20 text-green-300 border border-green-500/30 text-xs font-bold">
                                Free
                            </span>
                        </div>

                        <div className="space-y-3.5">
                            <div className="flex items-start gap-3">
                                <div className="w-9 h-9 rounded-xl bg-green-500/20 text-green-400 flex items-center justify-center shrink-0">
                                    <Gift size={17} />
                                </div>
                                <div>
                                    <p className="text-sm font-semibold text-white">10% Welcome Voucher</p>
                                    <p className="text-xs text-slate-300">Delivered to your inbox right after sign-up.</p>
                                </div>
                            </div>

                            <div className="flex items-start gap-3">
                                <div className="w-9 h-9 rounded-xl bg-green-500/20 text-green-400 flex items-center justify-center shrink-0">
                                    <Zap size={17} />
                                </div>
                                <div>
                                    <p className="text-sm font-semibold text-white">Early Flash-Sale Access</p>
                                    <p className="text-xs text-slate-300">Shop limited-stock drops before public launch.</p>
                                </div>
                            </div>

                            <div className="flex items-start gap-3">
                                <div className="w-9 h-9 rounded-xl bg-green-500/20 text-green-400 flex items-center justify-center shrink-0">
                                    <Truck size={17} />
                                </div>
                                <div>
                                    <p className="text-sm font-semibold text-white">Restock & Price-Drop Alerts</p>
                                    <p className="text-xs text-slate-300">Instant notifications on top-rated catalog items.</p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}
