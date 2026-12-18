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
            <div className="relative bg-[#1C1B19] dark:bg-[#22211F] text-[#F0EEE9] rounded-3xl border border-[#393630] shadow-xl overflow-hidden">
                {/* Balanced Ambient Glows & Subtle Watermark */}
                <div className="absolute -top-24 -left-24 w-96 h-96 bg-[#B49A70]/15 rounded-full blur-3xl pointer-events-none" />
                <div className="absolute -bottom-24 -right-20 w-96 h-96 bg-[#B49A70]/10 rounded-full blur-3xl pointer-events-none" />
                <div className="hidden lg:block absolute right-10 -bottom-8 text-[180px] font-black leading-none text-[#F0EEE9]/[0.04] tracking-tighter pointer-events-none">
                    10%
                </div>

                <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 items-center gap-8 lg:gap-10 p-6 sm:p-9 lg:p-10">
                    {/* Left: Balanced Editorial Copy & Form */}
                    <div className="lg:col-span-7 min-w-0 space-y-4">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#2C2A26] border border-[#393630] text-[#F0EEE9] text-[11px] font-bold tracking-widest uppercase">
                            <Sparkles size={12} className="text-[#B49A70]" />
                            Member Access
                        </span>

                        <h2 className="text-3xl sm:text-4xl lg:text-[42px] font-black tracking-tight text-[#F0EEE9] leading-[1.08]">
                            10% Off Your Next Order. <br />
                            <span className="text-[#B49A70]">
                                New Arrivals &amp; Restocks, First.
                            </span>
                        </h2>

                        <p className="text-sm sm:text-base text-[#B8B4AB] leading-relaxed max-w-2xl">
                            Private member codes and restock alerts—only when it matters.
                        </p>

                        {subscriptionResult ? (
                            <div className={`inline-flex items-center gap-2.5 px-5 py-3.5 rounded-2xl border font-semibold text-sm ${
                                subscriptionResult.alreadySubscribed
                                    ? 'bg-[#2C2A26] border-[#B49A70]/40 text-[#B49A70]'
                                    : 'bg-[#2C2A26] border-[#B49A70]/40 text-[#F0EEE9]'
                            }`}>
                                <CheckCircle2 size={18} className="shrink-0" />
                                <span>{subscriptionResult.message}</span>
                            </div>
                        ) : (
                            <form
                                onSubmit={handleSubmit}
                                className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 bg-[#FAF8F4] p-1.5 rounded-2xl shadow-lg w-full max-w-2xl"
                            >
                                <div className="relative flex-1 flex items-center">
                                    <Mail size={16} className="ml-3.5 text-[#66625B] shrink-0" />
                                    <input
                                        type="email"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        placeholder="Enter your email"
                                        className="w-full px-3 py-2.5 bg-transparent text-[#1C1B19] placeholder-[#66625B] text-sm font-medium focus:outline-none"
                                        required
                                    />
                                </div>
                                <button
                                    type="submit"
                                    disabled={submitting}
                                    className="px-6 py-3 bg-[#B49A70] hover:bg-[#c4aa80] active:scale-95 transition text-[#171716] font-extrabold text-sm rounded-xl shrink-0 cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60 shadow-sm"
                                >
                                    {submitting ? 'Joining...' : <>Join Free <ArrowRight size={15} /></>}
                                </button>
                            </form>
                        )}

                        <p className="flex items-center gap-2 text-xs text-[#B8B4AB]">
                            <ShieldCheck size={14} className="text-[#B49A70] shrink-0" />
                            Unsubscribe anytime in one click.
                        </p>
                    </div>

                    {/* Right: Glassmorphic Member Perk Cards */}
                    <div className="lg:col-span-5 w-full space-y-2.5">
                        <div className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-[#2C2A26] border border-[#393630]">
                            <div className="w-10 h-10 rounded-xl bg-[#B49A70]/15 border border-[#B49A70]/30 text-[#B49A70] flex items-center justify-center shrink-0">
                                <Gift size={18} />
                            </div>
                            <div>
                                <p className="text-sm font-bold text-[#F0EEE9]">10% Welcome Code</p>
                                <p className="text-xs text-[#B8B4AB]">Sent immediately after sign-up.</p>
                            </div>
                        </div>

                        <div className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-[#2C2A26] border border-[#393630]">
                            <div className="w-10 h-10 rounded-xl bg-[#B49A70]/15 border border-[#B49A70]/30 text-[#B49A70] flex items-center justify-center shrink-0">
                                <Zap size={18} />
                            </div>
                            <div>
                                <p className="text-sm font-bold text-[#F0EEE9]">Early Access</p>
                                <p className="text-xs text-[#B8B4AB]">Limited drops before public release.</p>
                            </div>
                        </div>

                        <div className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-[#2C2A26] border border-[#393630]">
                            <div className="w-10 h-10 rounded-xl bg-[#B49A70]/15 border border-[#B49A70]/30 text-[#B49A70] flex items-center justify-center shrink-0">
                                <Truck size={18} />
                            </div>
                            <div>
                                <p className="text-sm font-bold text-[#F0EEE9]">Restock Alerts</p>
                                <p className="text-xs text-[#B8B4AB]">Know the moment sold-out gear returns.</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}
