'use client';

import React from 'react';
import {
    UserPlus,
    ArrowRight,
    ArrowLeft,
    Mail,
    Lock,
    Sparkles,
    ShieldCheck,
    RotateCcw,
    User,
} from 'lucide-react';

/**
 * Interactive prompt shown when a user tries to sign in with an email
 * that doesn't have an account yet, inviting them to create one with
 * their current details or go back.
 */
export default function NoAccountPrompt({
    email,
    hasPassword = false,
    roleLabel = 'Customer',
    RoleIcon = User,
    onConfirmSignUp,
    onGoBack,
    onTryDifferentEmail,
    compact = false,
}) {
    return (
        <div className={compact ? 'space-y-4' : 'space-y-6'}>
            {/* Top Back Link */}
            <button
                type="button"
                onClick={onGoBack}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 transition cursor-pointer"
            >
                <ArrowLeft size={14} /> Back to Sign In
            </button>

            {/* Welcoming Header */}
            <div className="text-center space-y-2.5">
                <div className="relative inline-flex items-center justify-center">
                    <div className="absolute inset-0 rounded-2xl bg-emerald-400/25 blur-lg" />
                    <div className="relative w-14 h-14 rounded-2xl bg-gradient-to-br from-emerald-500 to-green-600 text-white flex items-center justify-center shadow-lg shadow-emerald-600/25">
                        <UserPlus size={26} />
                    </div>
                    <span className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-amber-400 text-slate-900 flex items-center justify-center shadow-sm border-2 border-white">
                        <Sparkles size={12} />
                    </span>
                </div>

                <div>
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/80 mb-2">
                        New to GoCart?
                    </span>
                    <h3 className={`${compact ? 'text-lg' : 'text-2xl'} font-bold text-slate-900 tracking-tight`}>
                        No account found for this email
                    </h3>
                    <p className={`${compact ? 'text-xs' : 'text-sm'} text-slate-500 mt-1.5 leading-relaxed max-w-md mx-auto`}>
                        Would you like to create a new{' '}
                        <span className="font-semibold text-slate-800">{roleLabel}</span>{' '}
                        account using the details you just entered?
                    </p>
                </div>
            </div>

            {/* Current Details Preview Card */}
            <div className="rounded-2xl bg-gradient-to-br from-slate-50 via-emerald-50/35 to-slate-50 border border-slate-200/80 p-4 space-y-3 shadow-xs">
                <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        Your Current Details
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-white text-emerald-700 border border-emerald-200 shadow-2xs">
                        <RoleIcon size={11} />
                        {roleLabel}
                    </span>
                </div>

                <div className="space-y-2">
                    <div className="flex items-center gap-2.5 bg-white/90 rounded-xl px-3 py-2 border border-slate-200/70">
                        <Mail size={15} className="text-emerald-600 shrink-0" />
                        <div className="min-w-0 flex-1">
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                                Email Address
                            </p>
                            <p className="text-xs font-semibold text-slate-800 truncate">
                                {email || 'Not provided'}
                            </p>
                        </div>
                    </div>

                    {hasPassword && (
                        <div className="flex items-center justify-between gap-2.5 bg-white/90 rounded-xl px-3 py-2 border border-slate-200/70">
                            <div className="flex items-center gap-2.5 min-w-0">
                                <Lock size={15} className="text-emerald-600 shrink-0" />
                                <div>
                                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                                        Password
                                    </p>
                                    <p className="text-xs font-mono tracking-widest text-slate-700">
                                        ••••••••
                                    </p>
                                </div>
                            </div>
                            <span className="text-[11px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200/60 shrink-0">
                                Ready to use
                            </span>
                        </div>
                    )}
                </div>
            </div>

            {/* Action Buttons */}
            <div className="space-y-2.5">
                <button
                    type="button"
                    onClick={onConfirmSignUp}
                    className="w-full flex items-center justify-center gap-2 py-3 px-5 rounded-xl bg-gradient-to-r from-emerald-600 via-green-600 to-teal-600 hover:from-emerald-700 hover:via-green-700 hover:to-teal-700 text-white font-semibold text-sm shadow-lg shadow-emerald-600/25 active:scale-[0.99] transition-all cursor-pointer"
                >
                    <UserPlus size={16} />
                    <span>Yes, Create Account with These Details</span>
                    <ArrowRight size={16} />
                </button>

                <div className="grid grid-cols-2 gap-2.5">
                    <button
                        type="button"
                        onClick={onGoBack}
                        className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition cursor-pointer"
                    >
                        <ArrowLeft size={14} />
                        <span>Go Back & Edit</span>
                    </button>

                    <button
                        type="button"
                        onClick={onTryDifferentEmail}
                        className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 text-xs font-semibold transition cursor-pointer"
                    >
                        <RotateCcw size={13} />
                        <span>Try Another Email</span>
                    </button>
                </div>
            </div>

            {/* Privacy / Reassurance Footer */}
            <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-400 pt-1">
                <ShieldCheck size={13} className="text-emerald-500 shrink-0" />
                <span>No account created yet — you can review everything before signing up.</span>
            </div>
        </div>
    );
}
