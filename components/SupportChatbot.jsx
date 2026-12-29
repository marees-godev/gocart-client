'use client'

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react'
import Link from 'next/link'
import { useSelector } from 'react-redux'
import {
    MessageCircle,
    X,
    ArrowLeft,
    RotateCcw,
    ChevronRight,
    Package,
    Truck,
    CreditCard,
    User,
    PhoneCall,
    Sparkles,
    Headphones,
    CheckCircle2,
    ExternalLink,
    Clock,
    Send,
    ThumbsUp,
    Home,
} from 'lucide-react'
import {
    SUPPORT_CHATBOT_META,
    SUPPORT_CHATBOT_ROOT_ID,
    SUPPORT_FLOW_TREE,
    getSupportNodeById,
    getParentSupportNode,
    getSupportBreadcrumbPath,
    findMatchingSupportNodes,
} from '@/lib/supportChatbotConfig'

const ICON_MAP = {
    package: Package,
    truck: Truck,
    'credit-card': CreditCard,
    'rotate-ccw': RotateCcw,
    user: User,
    'phone-call': PhoneCall,
    sparkles: Sparkles,
}

const CALLBACK_WINDOWS = [
    { id: 'now', label: 'Right now' },
    { id: '15m', label: 'In 15–30m' },
    { id: 'today', label: 'Later today' },
]

function formatTime(date = new Date()) {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

function getWelcomeText(firstName) {
    if (firstName) {
        return `Hey ${firstName}! 👋 Welcome to GoCart Support. How can I help you today?`
    }
    return SUPPORT_CHATBOT_META.welcomeMessage
}

function createInitialMessages(firstName = '', timestamp = '') {
    return [
        {
            id: 'msg-welcome',
            sender: 'bot',
            text: getWelcomeText(firstName),
            timestamp,
        },
    ]
}

export function openSupportChatbot() {
    if (typeof window === 'undefined') return
    window.dispatchEvent(new CustomEvent('gocart:open-support-chat'))
}

export default function SupportChatbot() {
    const authUser = useSelector((state) => state.auth?.user)
    const firstName = useMemo(() => {
        const raw = authUser?.name?.trim()
        return raw ? raw.split(/\s+/)[0] : ''
    }, [authUser?.name])

    const [isOpen, setIsOpen] = useState(false)
    const [hasOpenedOnce, setHasOpenedOnce] = useState(false)
    const [currentNodeId, setCurrentNodeId] = useState(SUPPORT_CHATBOT_ROOT_ID)
    const [suggestedOptions, setSuggestedOptions] = useState(null)
    const [messages, setMessages] = useState(() => createInitialMessages())
    const [isTyping, setIsTyping] = useState(false)
    const [chatInput, setChatInput] = useState('')
    const [resolvedChat, setResolvedChat] = useState(false)

    const [showCallbackForm, setShowCallbackForm] = useState(false)
    const [callbackSubmitted, setCallbackSubmitted] = useState(false)
    const [callbackContextLabel, setCallbackContextLabel] = useState('')
    const [callbackForm, setCallbackForm] = useState({
        name: '',
        phone: '',
        preferredWindow: 'now',
        note: '',
    })
    const [callbackError, setCallbackError] = useState('')

    const chatDialogRef = useRef(null)
    const messagesEndRef = useRef(null)
    const inputRef = useRef(null)
    const typingTimerRef = useRef(null)

    // Populate welcome timestamp on client mount only to avoid SSR hydration mismatch
    useEffect(() => {
        const now = formatTime()
        setMessages((prev) =>
            prev.map((m) => (m.id === 'msg-welcome' && !m.timestamp ? { ...m, timestamp: now } : m))
        )
    }, [])

    useEffect(() => {
        if (!authUser) return
        setCallbackForm((prev) => ({
            ...prev,
            name: prev.name || authUser.name || '',
            phone: prev.phone || authUser.phone || '',
        }))
    }, [authUser])

    useEffect(() => {
        const handleOpen = () => {
            setIsOpen(true)
            setHasOpenedOnce(true)
        }
        window.addEventListener('gocart:open-support-chat', handleOpen)
        return () => window.removeEventListener('gocart:open-support-chat', handleOpen)
    }, [])

    useEffect(() => {
        if (!isOpen) return
        const onKeyDown = (e) => {
            if (e.key === 'Escape') setIsOpen(false)
        }
        const onPointerDownOutside = (e) => {
            if (chatDialogRef.current && !chatDialogRef.current.contains(e.target)) {
                setIsOpen(false)
            }
        }
        window.addEventListener('keydown', onKeyDown)
        document.addEventListener('pointerdown', onPointerDownOutside)
        return () => {
            window.removeEventListener('keydown', onKeyDown)
            document.removeEventListener('pointerdown', onPointerDownOutside)
        }
    }, [isOpen])

    useEffect(() => {
        return () => {
            if (typingTimerRef.current) clearTimeout(typingTimerRef.current)
        }
    }, [])

    useEffect(() => {
        if (!isOpen) return
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }, [messages, isTyping, showCallbackForm, currentNodeId, suggestedOptions, resolvedChat, isOpen])

    const currentNode = useMemo(() => getSupportNodeById(currentNodeId), [currentNodeId])
    const parentNode = useMemo(() => getParentSupportNode(currentNodeId), [currentNodeId])
    const breadcrumbs = useMemo(() => getSupportBreadcrumbPath(currentNodeId), [currentNodeId])
    const isAtRoot = currentNodeId === SUPPORT_CHATBOT_ROOT_ID && !suggestedOptions

    const activeOptions = useMemo(() => {
        if (suggestedOptions) return suggestedOptions
        return Array.isArray(currentNode?.options) ? currentNode.options : []
    }, [suggestedOptions, currentNode])

    const isLeafNode = activeOptions.length === 0

    const appendUserBubble = useCallback((text) => {
        setMessages((prev) => [
            ...prev,
            {
                id: `msg-user-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                sender: 'user',
                text,
                timestamp: formatTime(),
            },
        ])
    }, [])

    const appendBotReply = useCallback((botText, extra = {}, onDone) => {
        if (typingTimerRef.current) clearTimeout(typingTimerRef.current)
        setIsTyping(true)
        typingTimerRef.current = setTimeout(() => {
            setIsTyping(false)
            setMessages((prev) => [
                ...prev,
                {
                    id: `msg-bot-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                    sender: 'bot',
                    text: botText,
                    timestamp: formatTime(),
                    ...extra,
                },
            ])
            if (onDone) onDone()
        }, 320)
    }, [])

    const handleSelectOption = (option) => {
        if (!option || isTyping) return

        setResolvedChat(false)
        setSuggestedOptions(null)
        appendUserBubble(option.label)
        setCurrentNodeId(option.id)

        if (option.triggersCallback) {
            const parent = getParentSupportNode(option.id)
            setCallbackContextLabel(
                parent && parent.id !== SUPPORT_CHATBOT_ROOT_ID ? parent.label : 'General Support'
            )
            setCallbackSubmitted(false)
            setCallbackError('')
        } else {
            setShowCallbackForm(false)
        }

        const replyText =
            option.answer && option.message
                ? `${option.answer}\n\n${option.message}`
                : option.answer || option.message || 'Here are the options for that:'

        appendBotReply(
            replyText,
            { actionLink: option.actionLink || null },
            () => {
                if (option.triggersCallback) setShowCallbackForm(true)
            }
        )
    }

    const handleGoBack = () => {
        if (isTyping) return
        setResolvedChat(false)
        setShowCallbackForm(false)
        setCallbackSubmitted(false)
        setCallbackError('')

        if (suggestedOptions) {
            setSuggestedOptions(null)
            setCurrentNodeId(SUPPORT_CHATBOT_ROOT_ID)
            appendBotReply('No problem — here are all the main support topics:')
            return
        }

        if (currentNodeId === SUPPORT_CHATBOT_ROOT_ID) return
        const targetParent = parentNode || SUPPORT_FLOW_TREE
        setCurrentNodeId(targetParent.id)

        appendBotReply(
            targetParent.id === SUPPORT_CHATBOT_ROOT_ID
                ? 'Sure, back to the main menu. What would you like to check?'
                : targetParent.message || `Back to ${targetParent.label}:`
        )
    }

    const handleStartOver = () => {
        if (typingTimerRef.current) clearTimeout(typingTimerRef.current)
        setIsTyping(false)
        setResolvedChat(false)
        setSuggestedOptions(null)
        setShowCallbackForm(false)
        setCallbackSubmitted(false)
        setCallbackError('')
        setCurrentNodeId(SUPPORT_CHATBOT_ROOT_ID)
        setMessages(createInitialMessages(firstName, formatTime()))
    }

    const handleMarkResolved = () => {
        if (isTyping) return
        appendUserBubble('👍 Got it, thanks!')
        setResolvedChat(true)
        appendBotReply(
            `Glad I could help${firstName ? `, ${firstName}` : ''}! If anything else pops up while shopping, I'm right here.`
        )
    }

    const handleTriggerCallbackFromLeaf = () => {
        const callbackNode = getSupportNodeById(SUPPORT_CHATBOT_META.callbackNodeId)
        if (callbackNode) handleSelectOption(callbackNode)
    }

    const handleSendTextMessage = (e) => {
        e.preventDefault()
        const query = chatInput.trim()
        if (!query || isTyping) return

        setChatInput('')
        setResolvedChat(false)
        setShowCallbackForm(false)
        appendUserBubble(query)

        const matches = findMatchingSupportNodes(query, 4)
        if (matches.length === 1) {
            const match = matches[0]
            setSuggestedOptions(null)
            setCurrentNodeId(match.id)
            if (match.triggersCallback) {
                setCallbackContextLabel('Support Inquiry')
                setCallbackSubmitted(false)
                setCallbackError('')
            }
            const replyText =
                match.answer && match.message
                    ? `${match.answer}\n\n${match.message}`
                    : match.answer || match.message || `Here's what I have on ${match.label}:`
            appendBotReply(
                replyText,
                { actionLink: match.actionLink || null },
                () => {
                    if (match.triggersCallback) setShowCallbackForm(true)
                }
            )
            return
        }

        if (matches.length > 1) {
            setSuggestedOptions(matches)
            appendBotReply('I found a few topics that match what you typed — tap one to continue:')
            return
        }

        setSuggestedOptions(SUPPORT_FLOW_TREE.options)
        appendBotReply(
            "I'm a guided support assistant, so I work best with topics! Pick one of these options or request a callback:"
        )
    }

    const handleSubmitCallback = (e) => {
        e.preventDefault()
        const cleanName = callbackForm.name.trim()
        const cleanPhone = callbackForm.phone.trim()
        const digitsOnly = cleanPhone.replace(/\D/g, '')

        if (!cleanName) {
            setCallbackError('Please enter your name so our assistant knows who to ask for.')
            return
        }
        if (digitsOnly.length < 7) {
            setCallbackError('Please enter a valid phone number (at least 7 digits).')
            return
        }

        setCallbackError('')
        const selectedWindowLabel =
            CALLBACK_WINDOWS.find((w) => w.id === callbackForm.preferredWindow)?.label || 'Right now'
        const ticketId = `GC-CB-${Math.floor(1000 + Math.random() * 9000)}`

        setShowCallbackForm(false)
        setCallbackSubmitted(true)

        appendUserBubble(
            `Call ${cleanName} at ${cleanPhone} (${selectedWindowLabel})${
                callbackForm.note.trim() ? ` — "${callbackForm.note.trim()}"` : ''
            }`
        )

        appendBotReply(
            `All set, ${cleanName}! Your callback reference is ${ticketId}. GoCart's AI voice support assistant will reach out to ${cleanPhone} (${selectedWindowLabel.toLowerCase()}) about ${
                callbackContextLabel || 'your request'
            }.`,
            { isCallbackConfirmation: true, ticketId }
        )

        setCallbackForm((prev) => ({ ...prev, note: '' }))
    }

    return (
        <>
            {/* Subtle Mobile Backdrop */}
            <div
                aria-hidden="true"
                onClick={() => setIsOpen(false)}
                className={`sm:hidden fixed inset-0 z-[9984] bg-slate-950/35 backdrop-blur-[2px] transition-opacity duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                    isOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
                }`}
            />

            {/* Lamp Ripple Burst on Open */}
            {hasOpenedOnce && isOpen && (
                <span
                    aria-hidden="true"
                    className="fixed bottom-5 right-5 z-[9979] size-12 rounded-full bg-[#00A63E]/40 pointer-events-none gc-lamp-ripple"
                />
            )}

            {/* Floating Launcher Button (The Lamp — magnetic shimmer + cross-morph) */}
            <button
                type="button"
                onClick={() => {
                    setIsOpen(true)
                    setHasOpenedOnce(true)
                }}
                aria-label="Open GoCart Support Chatbot"
                aria-expanded={isOpen}
                tabIndex={isOpen ? -1 : 0}
                className={`fixed bottom-5 right-5 z-[9980] group overflow-hidden flex items-center gap-2.5 rounded-full bg-gradient-to-r from-[#008236] via-[#00993D] to-[#00A63E] text-white pl-3.5 pr-4 sm:pr-5 py-3 shadow-[0_14px_34px_-6px_rgba(0,166,62,0.65),0_0_0_1px_rgba(255,255,255,0.18)] origin-center transition-all duration-350 ease-[cubic-bezier(0.22,1.18,0.36,1)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00A63E] ${
                    isOpen
                        ? 'opacity-0 scale-50 rotate-12 translate-y-2 pointer-events-none'
                        : 'opacity-100 scale-100 rotate-0 translate-y-0 hover:-translate-y-1 hover:scale-[1.05] hover:shadow-[0_18px_40px_-6px_rgba(0,166,62,0.8)] active:scale-95 cursor-pointer pointer-events-auto'
                }`}
            >
                {/* Diagonal Light Shimmer */}
                <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 w-10 bg-gradient-to-r from-transparent via-white/30 to-transparent gc-shimmer-sweep"
                />

                <span className="relative flex items-center justify-center">
                    <MessageCircle size={20} className="shrink-0 transition-transform duration-300 group-hover:rotate-[-12deg] group-hover:scale-110" />
                    {!hasOpenedOnce ? (
                        <span
                            className="absolute -top-2 -right-2 size-4 rounded-full bg-amber-400 text-slate-950 text-[10px] font-extrabold flex items-center justify-center ring-2 ring-[#008236] animate-bounce"
                            aria-hidden="true"
                        >
                            1
                        </span>
                    ) : (
                        <span
                            className="absolute -top-0.5 -right-0.5 size-2.5 rounded-full bg-[#4ADE80] ring-2 ring-[#008236] animate-pulse"
                            aria-hidden="true"
                        />
                    )}
                </span>
                <span className="relative font-heading font-semibold text-sm tracking-tight hidden sm:inline">
                    Chat with Us
                </span>
                <span className="relative font-heading font-semibold text-xs tracking-tight sm:hidden">
                    Chat
                </span>
            </button>

            {/* Dynamic Conversational Chatbot Window (Genie out of lamp) */}
            <div
                ref={chatDialogRef}
                role="dialog"
                aria-modal="false"
                aria-hidden={!isOpen}
                aria-label="GoCart Support Chatbot"
                className={`fixed inset-x-2 bottom-2 top-14 sm:inset-auto sm:bottom-5 sm:right-5 z-[9985] sm:w-[400px] sm:h-[min(640px,calc(100vh-3rem))] flex flex-col rounded-2xl bg-[var(--gc-white)] text-[var(--gc-ink)] border border-[var(--gc-border)] shadow-[var(--gc-shadow-lg)] overflow-hidden origin-bottom-right will-change-transform ${
                    isOpen
                        ? 'gc-genie-open pointer-events-auto'
                        : hasOpenedOnce
                            ? 'gc-genie-close pointer-events-none'
                            : 'opacity-0 scale-0 pointer-events-none'
                }`}
            >
                    {/* Sleek Bot Header */}
                    <header className="shrink-0 bg-gradient-to-r from-[#1E2939] via-[#1B2A38] to-[#005B25] text-white px-4 py-3 border-b border-white/10">
                        <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                                <div className="relative size-9 rounded-full bg-[#00A63E]/25 border border-[#4ADE80]/40 flex items-center justify-center text-[#4ADE80] shrink-0">
                                    <Headphones size={17} />
                                    <span
                                        className="absolute bottom-0 right-0 size-2.5 rounded-full bg-[#4ADE80] ring-2 ring-[#1E2939]"
                                        aria-hidden="true"
                                    />
                                </div>
                                <div className="min-w-0">
                                    <h2 className="font-heading font-bold text-sm tracking-tight truncate">
                                        {SUPPORT_CHATBOT_META.brandName}
                                    </h2>
                                    <p className="text-[11px] text-emerald-200/90 truncate flex items-center gap-1">
                                        <span>{isTyping ? 'Typing a reply…' : SUPPORT_CHATBOT_META.statusText}</span>
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                                {!isAtRoot && (
                                    <button
                                        type="button"
                                        onClick={handleGoBack}
                                        title="Back"
                                        aria-label="Back to previous options"
                                        className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition cursor-pointer"
                                    >
                                        <ArrowLeft size={16} />
                                    </button>
                                )}
                                <button
                                    type="button"
                                    onClick={handleStartOver}
                                    title="Restart conversation"
                                    aria-label="Restart conversation"
                                    className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition cursor-pointer"
                                >
                                    <RotateCcw size={15} />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setIsOpen(false)}
                                    title="Close chat"
                                    aria-label="Close support chat"
                                    className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition cursor-pointer"
                                >
                                    <X size={17} />
                                </button>
                            </div>
                        </div>

                        {/* Compact Breadcrumb Pill Strip */}
                        {breadcrumbs.length > 1 && !suggestedOptions && (
                            <nav
                                aria-label="Conversation topic"
                                className="mt-2 pt-2 border-t border-white/10 flex items-center gap-1 text-[11px] text-slate-300 overflow-x-auto no-scrollbar"
                            >
                                {breadcrumbs.map((crumb, idx) => (
                                    <React.Fragment key={crumb.id}>
                                        {idx > 0 && <ChevronRight size={11} className="shrink-0 text-slate-400" />}
                                        <span
                                            className={`whitespace-nowrap ${
                                                idx === breadcrumbs.length - 1
                                                    ? 'font-semibold text-[#86EFAC]'
                                                    : 'text-slate-300'
                                            }`}
                                        >
                                            {crumb.label}
                                        </span>
                                    </React.Fragment>
                                ))}
                            </nav>
                        )}
                    </header>

                    {/* Full-Canvas Conversational Stream */}
                    <div
                        className={`flex-1 overflow-y-auto px-3.5 py-4 space-y-3 bg-[var(--gc-paper)] transition-all ${
                            isOpen
                                ? 'opacity-100 translate-y-0 duration-300 delay-150 ease-out'
                                : 'opacity-0 translate-y-2 duration-100 delay-0 ease-in'
                        }`}
                        aria-live="polite"
                    >
                        {messages.map((msg) => {
                            const isUser = msg.sender === 'user'
                            return (
                                <div
                                    key={msg.id}
                                    className={`flex items-start gap-2 animate-in fade-in slide-in-from-bottom-2 duration-200 ${
                                        isUser ? 'justify-end' : 'justify-start'
                                    }`}
                                >
                                    {!isUser && (
                                        <div className="size-7 rounded-full bg-[var(--gc-green-wash)] border border-[#00A63E]/30 text-[var(--gc-green-deep)] flex items-center justify-center shrink-0 mt-0.5">
                                            <Headphones size={13} />
                                        </div>
                                    )}

                                    <div className={`flex flex-col max-w-[82%] ${isUser ? 'items-end' : 'items-start'}`}>
                                        <div
                                            className={`rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed shadow-2xs ${
                                                isUser
                                                    ? 'bg-[#008236] text-white rounded-br-xs'
                                                    : 'bg-[var(--gc-white)] text-[var(--gc-ink)] border border-[var(--gc-border)] rounded-bl-xs'
                                            }`}
                                        >
                                            {msg.isCallbackConfirmation && (
                                                <div className="flex items-center gap-1.5 text-xs font-bold text-[#00A63E] mb-1">
                                                    <CheckCircle2 size={14} />
                                                    <span>Callback Scheduled</span>
                                                </div>
                                            )}
                                            <p className="whitespace-pre-line">{msg.text}</p>

                                            {msg.actionLink && (
                                                <Link
                                                    href={msg.actionLink.href}
                                                    onClick={() => {
                                                        if (window.innerWidth < 640) setIsOpen(false)
                                                    }}
                                                    className="mt-2.5 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--gc-green-wash)] text-[var(--gc-green-deep)] border border-[#00A63E]/25 text-xs font-semibold hover:bg-[#00A63E]/15 transition"
                                                >
                                                    <span>{msg.actionLink.label}</span>
                                                    <ExternalLink size={12} />
                                                </Link>
                                            )}
                                        </div>
                                        <span className="mt-1 px-1 text-[10px] text-[var(--gc-muted)] tabular-nums">
                                            {msg.timestamp}
                                        </span>
                                    </div>
                                </div>
                            )
                        })}

                        {/* Animated Bot Typing Bubble */}
                        {isTyping && (
                            <div className="flex items-end gap-2 animate-in fade-in duration-150">
                                <div className="size-7 rounded-full bg-[var(--gc-green-wash)] border border-[#00A63E]/30 text-[var(--gc-green-deep)] flex items-center justify-center shrink-0">
                                    <Headphones size={13} />
                                </div>
                                <div className="bg-[var(--gc-white)] border border-[var(--gc-border)] rounded-2xl rounded-bl-xs px-4 py-3 flex items-center gap-1.5">
                                    <span className="size-1.5 rounded-full bg-[var(--gc-green)] animate-bounce [animation-delay:-0.24s]" />
                                    <span className="size-1.5 rounded-full bg-[var(--gc-green)] animate-bounce [animation-delay:-0.12s]" />
                                    <span className="size-1.5 rounded-full bg-[var(--gc-green)] animate-bounce" />
                                </div>
                            </div>
                        )}

                        {/* Interactive In-Chat Callback Request Card */}
                        {showCallbackForm && !isTyping && (
                            <form
                                onSubmit={handleSubmitCallback}
                                className="ml-9 rounded-2xl bg-[var(--gc-white)] border border-[#00A63E]/35 shadow-[var(--gc-shadow-sm)] p-3.5 space-y-2.5 animate-in fade-in slide-in-from-bottom-2 duration-200"
                            >
                                <div className="flex items-center gap-2">
                                    <div className="size-7 rounded-full bg-[#00A63E] text-white flex items-center justify-center shrink-0">
                                        <PhoneCall size={13} />
                                    </div>
                                    <div>
                                        <h3 className="font-heading font-bold text-xs text-[var(--gc-ink)]">
                                            AI Voice Callback
                                        </h3>
                                        <p className="text-[11px] text-[var(--gc-muted)]">
                                            {callbackContextLabel || 'General Support'}
                                        </p>
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <input
                                        type="text"
                                        placeholder="Your name"
                                        value={callbackForm.name}
                                        onChange={(e) =>
                                            setCallbackForm((prev) => ({ ...prev, name: e.target.value }))
                                        }
                                        className="gc-input px-3 py-1.5 text-xs"
                                    />
                                    <input
                                        type="tel"
                                        placeholder="Phone number (e.g. +91 98765 43210)"
                                        value={callbackForm.phone}
                                        onChange={(e) =>
                                            setCallbackForm((prev) => ({ ...prev, phone: e.target.value }))
                                        }
                                        className="gc-input px-3 py-1.5 text-xs"
                                    />

                                    <div className="grid grid-cols-3 gap-1.5">
                                        {CALLBACK_WINDOWS.map((win) => {
                                            const active = callbackForm.preferredWindow === win.id
                                            return (
                                                <button
                                                    key={win.id}
                                                    type="button"
                                                    onClick={() =>
                                                        setCallbackForm((prev) => ({
                                                            ...prev,
                                                            preferredWindow: win.id,
                                                        }))
                                                    }
                                                    className={`px-2 py-1.5 rounded-lg text-[10px] font-semibold border transition cursor-pointer flex items-center justify-center gap-1 ${
                                                        active
                                                            ? 'bg-[var(--gc-green-wash)] text-[var(--gc-green-deep)] border-[#00A63E]'
                                                            : 'bg-[var(--gc-surface)] text-[var(--gc-muted)] border-[var(--gc-border)] hover:text-[var(--gc-ink)]'
                                                    }`}
                                                >
                                                    <Clock size={10} />
                                                    <span>{win.label}</span>
                                                </button>
                                            )
                                        })}
                                    </div>

                                    <input
                                        type="text"
                                        placeholder="Optional note or Order ID"
                                        value={callbackForm.note}
                                        onChange={(e) =>
                                            setCallbackForm((prev) => ({ ...prev, note: e.target.value }))
                                        }
                                        className="gc-input px-3 py-1.5 text-xs"
                                    />
                                </div>

                                {callbackError && (
                                    <p className="text-[11px] font-medium text-[var(--gc-danger)]">
                                        {callbackError}
                                    </p>
                                )}

                                <button
                                    type="submit"
                                    className="gc-btn-primary w-full py-2 px-3 text-xs cursor-pointer"
                                >
                                    <PhoneCall size={13} />
                                    <span>Call Me Back</span>
                                </button>
                            </form>
                        )}

                        {/* Inline Quick-Reply Grid Inside the Chat Stream */}
                        {!isTyping && !resolvedChat && activeOptions.length > 0 && (
                            <div
                                className={`pl-9 pr-1 pt-1 grid gap-2 animate-in fade-in slide-in-from-bottom-2 duration-200 ${
                                    activeOptions.length === 1 ? 'grid-cols-1' : 'grid-cols-2'
                                }`}
                            >
                                {activeOptions.map((option) => {
                                    const IconComp = option.icon ? ICON_MAP[option.icon] : null
                                    const isCallback = Boolean(option.triggersCallback)
                                    return (
                                        <button
                                            key={option.id}
                                            type="button"
                                            title={option.description || option.label}
                                            onClick={() => handleSelectOption(option)}
                                            className={`w-full inline-flex items-center justify-start gap-2 px-3 py-2.5 rounded-xl text-left text-xs font-semibold border transition-all duration-150 cursor-pointer hover:-translate-y-0.5 active:scale-[0.98] shadow-2xs ${
                                                isCallback
                                                    ? 'bg-[#008236] hover:bg-[#00A63E] text-white border-[#008236]'
                                                    : 'bg-[var(--gc-white)] hover:bg-[var(--gc-green-wash)] text-[var(--gc-ink)] hover:text-[var(--gc-green-deep)] border-[var(--gc-border)] hover:border-[#00A63E]'
                                            }`}
                                        >
                                            {IconComp && (
                                                <IconComp
                                                    size={14}
                                                    className={`shrink-0 ${
                                                        isCallback ? 'text-white' : 'text-[var(--gc-green-deep)]'
                                                    }`}
                                                />
                                            )}
                                            <span className="truncate">{option.label}</span>
                                        </button>
                                    )
                                })}
                            </div>
                        )}

                        {/* Conversational Post-Answer Quick Actions */}
                        {!isTyping && (isLeafNode || resolvedChat || showCallbackForm) && (
                            <div className="pl-9 pt-1 flex flex-wrap gap-2 animate-in fade-in slide-in-from-bottom-2 duration-200">
                                {!showCallbackForm && !resolvedChat && !currentNode?.triggersCallback && (
                                    <button
                                        type="button"
                                        onClick={handleMarkResolved}
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-[var(--gc-white)] hover:bg-[var(--gc-green-wash)] text-[var(--gc-ink)] hover:text-[var(--gc-green-deep)] border border-[var(--gc-border)] hover:border-[#00A63E] transition cursor-pointer"
                                    >
                                        <ThumbsUp size={12} className="text-[var(--gc-green-deep)]" />
                                        <span>Got it, thanks!</span>
                                    </button>
                                )}

                                {!showCallbackForm && !resolvedChat && !currentNode?.triggersCallback && !callbackSubmitted && (
                                    <button
                                        type="button"
                                        onClick={handleTriggerCallbackFromLeaf}
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-[var(--gc-green-wash)] text-[var(--gc-green-deep)] border border-[#00A63E]/30 hover:bg-[#00A63E]/15 transition cursor-pointer"
                                    >
                                        <PhoneCall size={12} />
                                        <span>Request Callback</span>
                                    </button>
                                )}

                                {!isAtRoot && (
                                    <button
                                        type="button"
                                        onClick={handleGoBack}
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-[var(--gc-white)] hover:bg-[var(--gc-surface)] text-[var(--gc-slate)] border border-[var(--gc-border)] transition cursor-pointer"
                                    >
                                        <ArrowLeft size={12} />
                                        <span>Back</span>
                                    </button>
                                )}

                                <button
                                    type="button"
                                    onClick={handleStartOver}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-[var(--gc-white)] hover:bg-[var(--gc-surface)] text-[var(--gc-slate)] border border-[var(--gc-border)] transition cursor-pointer"
                                >
                                    <Home size={12} />
                                    <span>Main Menu</span>
                                </button>
                            </div>
                        )}

                        <div ref={messagesEndRef} />
                    </div>

                    {/* Live Chat Composer Bar */}
                    <form
                        onSubmit={handleSendTextMessage}
                        className="shrink-0 border-t border-[var(--gc-border)] bg-[var(--gc-white)] px-3 py-2.5 flex items-center gap-2"
                    >
                        <input
                            ref={inputRef}
                            type="text"
                            value={chatInput}
                            onChange={(e) => setChatInput(e.target.value)}
                            placeholder="Type a message (e.g. refund, track order)…"
                            aria-label="Type a support message"
                            className="flex-1 bg-[var(--gc-surface)] text-[var(--gc-ink)] placeholder:text-[var(--gc-muted)] border border-[var(--gc-border)] focus:border-[#00A63E] focus:outline-none rounded-full px-3.5 py-2 text-xs transition"
                        />
                        <button
                            type="submit"
                            disabled={!chatInput.trim() || isTyping}
                            aria-label="Send message"
                            className="size-8 rounded-full bg-[#008236] hover:bg-[#00A63E] disabled:opacity-40 disabled:cursor-not-allowed text-white flex items-center justify-center shrink-0 transition cursor-pointer active:scale-95"
                        >
                            <Send size={14} />
                        </button>
                    </form>
                </div>
        </>
    )
}
