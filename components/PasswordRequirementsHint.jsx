'use client';

import React from 'react';
import { CheckCircle2, Circle } from 'lucide-react';
import { getPasswordRequirements } from '@/lib/authHelpers';

/**
 * Dynamic password format hint & live requirement checklist.
 */
export default function PasswordRequirementsHint({ password = '', compact = false }) {
    const { rules, metCount, totalCount, allMet, missing } = getPasswordRequirements(password);
    const hasValue = String(password || '').length > 0;

    const barColor =
        metCount <= 1
            ? 'bg-rose-500'
            : metCount === 2
            ? 'bg-amber-500'
            : metCount === 3
            ? 'bg-sky-500'
            : 'bg-emerald-500';

    const statusText = !hasValue
        ? 'Format: 6+ chars, uppercase (A-Z), number (0-9) & special character (!@#$)'
        : allMet
        ? 'Strong password — all format requirements met'
        : `Add ${missing.join(', ')}`;

    return (
        <div className={`${compact ? 'mt-1.5 space-y-1.5' : 'mt-2 space-y-2'}`}>
            {/* Dynamic strength bar */}
            <div className="flex items-center gap-1.5">
                {Array.from({ length: totalCount }).map((_, idx) => (
                    <div
                        key={idx}
                        className={`h-1 flex-1 rounded-full transition-all duration-300 ${
                            hasValue && idx < metCount ? barColor : 'bg-slate-200'
                        }`}
                    />
                ))}
            </div>

            {/* Dynamic status message */}
            <p
                className={`text-[11px] leading-snug transition-colors ${
                    !hasValue
                        ? 'text-slate-500'
                        : allMet
                        ? 'text-emerald-600 font-semibold'
                        : 'text-amber-700 font-medium'
                }`}
            >
                {statusText}
            </p>

            {/* Live requirement pills */}
            <div className="flex flex-wrap gap-1.5">
                {rules.map((rule) => (
                    <span
                        key={rule.key}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border transition-all duration-200 ${
                            rule.met
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-slate-50 text-slate-500 border-slate-200/80'
                        }`}
                    >
                        {rule.met ? (
                            <CheckCircle2 size={11} className="text-emerald-600 shrink-0" />
                        ) : (
                            <Circle size={10} className="text-slate-300 shrink-0" />
                        )}
                        <span>{rule.label}</span>
                    </span>
                ))}
            </div>
        </div>
    );
}
