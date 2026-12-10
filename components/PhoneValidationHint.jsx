'use client';

import React from 'react';
import { AlertCircle } from 'lucide-react';
import { validatePhoneNumber } from '@/lib/phoneValidation';

/**
 * Concise inline error hint shown only when a non-empty phone input is invalid.
 */
export default function PhoneValidationHint({ value = '', required = true, label = 'Phone number' }) {
    if (!String(value || '').trim()) return null;

    const { valid, error } = validatePhoneNumber(value, { required, label });
    if (valid || !error) return null;

    return (
        <p className="mt-1.5 flex items-center gap-1.5 text-[11px] font-medium text-rose-600 leading-snug">
            <AlertCircle size={12} className="shrink-0" />
            <span>{error}</span>
        </p>
    );
}
