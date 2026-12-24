'use client'

import React, { useState } from 'react'
import { Mail, CheckCircle2, ArrowRight, ShieldCheck } from 'lucide-react'
import toast from 'react-hot-toast'
import { graphqlRequest } from '@/lib/apiClient'
import { SUBSCRIBE_NEWSLETTER_MUTATION } from '@/lib/graphql/notification'

export default function Newsletter() {
    const [email, setEmail] = useState('')
    const [subscriptionResult, setSubscriptionResult] = useState(null)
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
        <section className='gc-container select-none'>
            <div className="rounded-3xl bg-[#1E2939] text-white border border-slate-700/60 shadow-[var(--gc-shadow-md)] p-6 sm:p-10 lg:p-12">
                <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-8">
                    <div className="lg:col-span-7 space-y-3">
                        <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#22C55E]">
                            <span className="size-2 rounded-full bg-[#00A63E]" aria-hidden="true" />
                            Restock &amp; Drop Notes
                        </div>
                        <h2 className="font-heading text-2xl sm:text-4xl font-bold tracking-tight text-white leading-tight">
                            Hear when good gear lands back in stock.
                        </h2>
                        <p className="text-sm text-slate-300 max-w-xl leading-relaxed">
                            Occasional notes on new arrivals, restocks, and a 10% welcome code for your first newsletter sign-up.
                        </p>
                    </div>

                    <div className="lg:col-span-5 space-y-3">
                        {subscriptionResult ? (
                            <div className="inline-flex items-center gap-2.5 px-5 py-3.5 rounded-2xl bg-[#00A63E]/15 border border-[#00A63E]/40 text-white font-medium text-sm">
                                <CheckCircle2 size={18} className="text-[#22C55E] shrink-0" />
                                <span>{subscriptionResult.message}</span>
                            </div>
                        ) : (
                            <form
                                onSubmit={handleSubmit}
                                className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 bg-white p-1.5 rounded-2xl shadow-md"
                            >
                                <div className="relative flex-1 flex items-center">
                                    <Mail size={16} className="ml-3.5 text-slate-400 shrink-0" />
                                    <input
                                        type="email"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        placeholder="you@example.com"
                                        aria-label="Email address"
                                        className="w-full px-3 py-2.5 bg-transparent text-[#1E2939] placeholder-slate-400 text-sm font-medium focus:outline-none"
                                        required
                                    />
                                </div>
                                <button
                                    type="submit"
                                    disabled={submitting}
                                    className="px-5 py-2.5 bg-[#008236] hover:bg-[#00A63E] active:scale-[0.98] transition text-white font-semibold text-sm rounded-xl shrink-0 cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60"
                                >
                                    {submitting ? 'Joining...' : <>Subscribe <ArrowRight size={15} /></>}
                                </button>
                            </form>
                        )}
                        <p className="flex items-center gap-2 text-xs text-slate-400">
                            <ShieldCheck size={14} className="text-[#22C55E] shrink-0" />
                            No spam. Unsubscribe anytime in one click.
                        </p>
                    </div>
                </div>
            </div>
        </section>
    )
}
