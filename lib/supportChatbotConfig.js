/**
 * GoCart Support Chatbot — Static Decision-Tree Configuration
 *
 * This file is intentionally decoupled from the chatbot UI components.
 * Developers can add, edit, or reorder support topics, nested options,
 * answers, and callback triggers here without touching any rendering logic.
 *
 * Node schema:
 * - id: string (unique across the entire tree)
 * - parentId: string | null (null for root-level options, 'root' for root itself is omitted/null)
 * - label: string (display label shown on option buttons & user chat bubbles)
 * - description?: string (optional short subtitle shown on option cards)
 * - icon?: string (optional icon key: 'package' | 'truck' | 'credit-card' | 'rotate-ccw' | 'user' | 'phone-call' | 'sparkles')
 * - message?: string (prompt shown by the bot when this node has child options)
 * - answer?: string (final answer shown by the bot when this node is selected)
 * - options?: SupportNode[] (nested child options)
 * - triggersCallback?: boolean (true when selecting this option opens the callback request form)
 * - actionLink?: { label: string, href: string } (optional storefront shortcut shown with the answer)
 */

export const SUPPORT_CHATBOT_META = {
    brandName: 'GoCart Support',
    statusText: 'Instant Help · 24/7',
    welcomeTitle: 'Hi! Welcome to GoCart Support.',
    welcomeMessage: 'Hi! Welcome to GoCart Support. How can we help you today?',
    callbackNodeId: 'request_callback',
}

export const SUPPORT_CHATBOT_ROOT_ID = 'root'

export const SUPPORT_FLOW_TREE = {
    id: SUPPORT_CHATBOT_ROOT_ID,
    parentId: null,
    label: 'Home',
    message: SUPPORT_CHATBOT_META.welcomeMessage,
    options: [
        {
            id: 'order_status',
            parentId: SUPPORT_CHATBOT_ROOT_ID,
            label: 'Order Status',
            description: 'Track your order and check its current status.',
            icon: 'package',
            keywords: ['order', 'status', 'track', 'tracking', 'where is my order', 'cancel', 'processing', 'missing item'],
            message: 'What would you like to know about your order?',
            options: [
                {
                    id: 'track_order',
                    parentId: 'order_status',
                    label: 'Track My Order',
                    description: 'Live shipment & courier milestones',
                    answer:
                        'You can view real-time tracking updates, courier details, and estimated delivery windows directly from Your Orders page. Once shipped, tracking updates automatically as your parcel moves through each hub.',
                    actionLink: {
                        label: 'Open Your Orders',
                        href: '/orders',
                    },
                },
                {
                    id: 'order_processing_delay',
                    parentId: 'order_status',
                    label: 'Order Stuck in Processing',
                    description: 'Placed an order but not shipped yet',
                    answer:
                        'Most GoCart orders are packed and dispatched within 24 hours (excluding Sundays and public holidays). If your order has been in "Processing" for over 48 hours, our merchant operations team can expedite it for you.',
                    options: [
                        {
                            id: 'order_processing_callback',
                            parentId: 'order_processing_delay',
                            label: 'Request Priority Check (Callback)',
                            description: 'Have our AI voice assistant log an expedite request',
                            triggersCallback: true,
                            answer:
                                'Let’s connect you with GoCart’s AI voice support assistant to prioritize your order check.',
                        },
                    ],
                },
                {
                    id: 'modify_or_cancel_order',
                    parentId: 'order_status',
                    label: 'Modify or Cancel Order',
                    description: 'Change address, items, or cancel',
                    answer:
                        'Orders can be cancelled before they are handed over to the delivery partner from Your Orders page. Delivery addresses and item quantities cannot be edited after checkout—simply cancel and place a fresh order if it hasn’t shipped yet.',
                    actionLink: {
                        label: 'Manage Orders',
                        href: '/orders',
                    },
                },
                {
                    id: 'missing_item_in_order',
                    parentId: 'order_status',
                    label: 'Missing Item in Package',
                    description: 'Received partial order or wrong item',
                    answer:
                        'Multi-item orders from different merchants may arrive in separate packages. Please check Your Orders to see if the remaining items have a separate tracking ID. If everything shows delivered and an item is missing, request a callback within 48 hours of delivery.',
                    options: [
                        {
                            id: 'missing_item_callback',
                            parentId: 'missing_item_in_order',
                            label: 'Report Missing Item via Callback',
                            description: 'Speak with GoCart’s AI voice support assistant',
                            triggersCallback: true,
                            answer:
                                'We can log a missing-item verification right away via a quick callback.',
                        },
                    ],
                },
            ],
        },
        {
            id: 'delivery_issues',
            parentId: SUPPORT_CHATBOT_ROOT_ID,
            label: 'Delivery Issues',
            description: 'Get help with delayed, missing or unsuccessful deliveries.',
            icon: 'truck',
            keywords: ['delivery', 'shipping', 'late', 'delayed', 'not received', 'courier', 'damaged', 'parcel', 'package'],
            message: 'Sorry to hear you’re having trouble with delivery. Which issue matches your situation?',
            options: [
                {
                    id: 'delayed_delivery',
                    parentId: 'delivery_issues',
                    label: 'Delayed Delivery',
                    description: 'Past the estimated delivery date',
                    answer:
                        'Weather, high regional volume, or hub transit delays can occasionally push delivery by 24–48 hours. Check Your Orders for the latest carrier scan—if there’s no movement for 72 hours, request a callback so we can escalate with the courier.',
                    actionLink: {
                        label: 'Check Delivery Status',
                        href: '/orders',
                    },
                },
                {
                    id: 'delivered_not_received',
                    parentId: 'delivery_issues',
                    label: 'Marked Delivered, Not Received',
                    description: 'Status says delivered but parcel is missing',
                    answer:
                        'Please check with household members, building security, or neighbours first, as couriers sometimes leave parcels at reception. If you still cannot locate it within 12 hours, request an immediate callback so we can file a Proof-of-Delivery trace.',
                    options: [
                        {
                            id: 'pod_trace_callback',
                            parentId: 'delivered_not_received',
                            label: 'Start Missing Parcel Trace (Callback)',
                            description: 'Escalate immediately with AI voice support',
                            triggersCallback: true,
                            answer:
                                'Let’s initiate a Proof-of-Delivery trace with our AI voice support assistant.',
                        },
                    ],
                },
                {
                    id: 'unsuccessful_delivery',
                    parentId: 'delivery_issues',
                    label: 'Unsuccessful Delivery Attempt',
                    description: 'Missed delivery or address issue',
                    answer:
                        'Couriers automatically make up to 3 delivery attempts on consecutive business days. Ensure your phone is reachable and your saved address includes landmarks or gate codes.',
                    actionLink: {
                        label: 'Review Saved Addresses',
                        href: '/profile',
                    },
                },
                {
                    id: 'damaged_package',
                    parentId: 'delivery_issues',
                    label: 'Damaged Package',
                    description: 'Outer box or item arrived damaged',
                    answer:
                        'If your package arrived visibly tampered with or damaged, please take clear photos of the shipping label and product. You can initiate an instant replacement or return from Your Orders within 7 days of delivery.',
                    actionLink: {
                        label: 'Go to Your Orders',
                        href: '/orders',
                    },
                },
            ],
        },
        {
            id: 'payment_issues',
            parentId: SUPPORT_CHATBOT_ROOT_ID,
            label: 'Payment Issues',
            description: 'Get help with payment failures, duplicate charges and refunds.',
            icon: 'credit-card',
            keywords: ['payment', 'pay', 'failed', 'deducted', 'upi', 'card', 'razorpay', 'duplicate', 'charged twice', 'coupon', 'promo'],
            message: 'What payment issue are you experiencing?',
            options: [
                {
                    id: 'payment_failed',
                    parentId: 'payment_issues',
                    label: 'Payment Failed',
                    description: 'Amount deducted but order not confirmed',
                    answer:
                        'If your payment failed but money was deducted, the amount is generally reversed according to your payment provider’s processing timeline (typically 3–5 business days for UPI/cards and up to 7 days for net banking).',
                },
                {
                    id: 'duplicate_charge',
                    parentId: 'payment_issues',
                    label: 'Duplicate Charge',
                    description: 'Charged more than once for one order',
                    answer:
                        'Duplicate authorizations usually happen when a payment gateway times out and retries. Only one settled charge is captured; any extra pending hold is automatically released by your bank within 3–5 business days.',
                    options: [
                        {
                            id: 'duplicate_charge_callback',
                            parentId: 'duplicate_charge',
                            label: 'Verify Duplicate Charge (Callback)',
                            description: 'Speak with AI voice support with your order ID',
                            triggersCallback: true,
                            answer:
                                'Our AI voice support assistant can verify your transaction reference and help escalate if needed.',
                        },
                    ],
                },
                {
                    id: 'refund_status',
                    parentId: 'payment_issues',
                    label: 'Refund Status',
                    description: 'Check where your refund is',
                    answer:
                        'You can check your refund progress from your order details. Once approved, refunds are issued to your original payment method within 3–7 business days depending on your bank.',
                    actionLink: {
                        label: 'View Order Details',
                        href: '/orders',
                    },
                },
                {
                    id: 'coupon_not_applied',
                    parentId: 'payment_issues',
                    label: 'Promo or Coupon Issue',
                    description: 'Discount code didn’t apply at checkout',
                    answer:
                        'Coupons may have minimum cart value requirements, category restrictions, or single-use limits. Make sure the code is applied in the Cart summary before proceeding to Razorpay checkout.',
                    actionLink: {
                        label: 'Go to Cart',
                        href: '/cart',
                    },
                },
            ],
        },
        {
            id: 'returns_refunds',
            parentId: SUPPORT_CHATBOT_ROOT_ID,
            label: 'Returns & Refunds',
            description: 'Understand return eligibility and refund status.',
            icon: 'rotate-ccw',
            keywords: ['return', 'refund', 'exchange', 'replace', 'pickup', 'money back', 'policy'],
            message: 'How can we help with returns or exchanges?',
            options: [
                {
                    id: 'return_eligibility',
                    parentId: 'returns_refunds',
                    label: 'Return Eligibility',
                    description: '7-day easy return policy details',
                    answer:
                        'GoCart offers a 7-day easy return window from the date of delivery for most items, provided the product is unused, in its original packaging, and includes all tags, manuals, and accessories.',
                },
                {
                    id: 'start_return_exchange',
                    parentId: 'returns_refunds',
                    label: 'Start a Return or Exchange',
                    description: 'Step-by-step return instructions',
                    answer:
                        'Open Your Orders, select the delivered order, and choose Return or Exchange next to the eligible item. You can pick a convenient pickup slot and choose either an exchange or original-method refund.',
                    actionLink: {
                        label: 'Start Return in Orders',
                        href: '/orders',
                    },
                },
                {
                    id: 'refund_timeline',
                    parentId: 'returns_refunds',
                    label: 'Refund Timeline & Method',
                    description: 'When and where you’ll receive funds',
                    answer:
                        'After our courier picks up the returned item and completes quality verification, your refund is initiated within 24 hours. UPI and wallet refunds reflect in 1–3 days; cards and net banking take 3–7 business days.',
                },
                {
                    id: 'pickup_missed',
                    parentId: 'returns_refunds',
                    label: 'Return Pickup Missed',
                    description: 'Courier didn’t arrive for pickup',
                    answer:
                        'If a scheduled return pickup was missed, a fresh pickup attempt is automatically queued for the next business day. Need to reschedule urgently? Request a quick callback.',
                    options: [
                        {
                            id: 'pickup_reschedule_callback',
                            parentId: 'pickup_missed',
                            label: 'Reschedule Pickup (Callback)',
                            description: 'Get help from our AI voice assistant',
                            triggersCallback: true,
                            answer:
                                'Let’s schedule a callback so our AI voice assistant can update your pickup window.',
                        },
                    ],
                },
            ],
        },
        {
            id: 'account_issues',
            parentId: SUPPORT_CHATBOT_ROOT_ID,
            label: 'Account Issues',
            description: 'Get help with login, registration and account details.',
            icon: 'user',
            keywords: ['account', 'login', 'sign in', 'register', 'password', 'email', 'phone', 'address', 'profile', 'security', 'notification'],
            message: 'What account topic do you need help with?',
            options: [
                {
                    id: 'login_registration',
                    parentId: 'account_issues',
                    label: 'Login & Registration',
                    description: 'Sign-in errors, Google/Facebook OAuth, or password',
                    answer:
                        'You can sign in using your email/password or one-tap Google/Facebook login. If you signed up with Google, continue using the "Continue with Google" button or reset your password from the login modal.',
                },
                {
                    id: 'update_profile_address',
                    parentId: 'account_issues',
                    label: 'Update Profile or Address',
                    description: 'Edit name, phone, or saved delivery addresses',
                    answer:
                        'Visit your Profile page to update your personal details, notification preferences, and saved delivery addresses anytime.',
                    actionLink: {
                        label: 'Open Profile',
                        href: '/profile',
                    },
                },
                {
                    id: 'notification_settings',
                    parentId: 'account_issues',
                    label: 'Notification Preferences',
                    description: 'Manage email & push order alerts',
                    answer:
                        'You can customize push notifications, order alerts, and promotional updates directly inside your Profile notification preferences card.',
                    actionLink: {
                        label: 'Manage Preferences',
                        href: '/profile',
                    },
                },
                {
                    id: 'account_security',
                    parentId: 'account_issues',
                    label: 'Account Security Concern',
                    description: 'Suspicious activity or locked account',
                    answer:
                        'If you notice unrecognized orders or login activity, immediately change your password and contact our support team via callback for an account security review.',
                    options: [
                        {
                            id: 'security_callback',
                            parentId: 'account_security',
                            label: 'Report Security Issue (Callback)',
                            description: 'Speak with GoCart’s AI voice support assistant',
                            triggersCallback: true,
                            answer:
                                'Let’s connect you with our AI voice support assistant for an immediate security check.',
                        },
                    ],
                },
            ],
        },
        {
            id: 'request_callback',
            parentId: SUPPORT_CHATBOT_ROOT_ID,
            label: 'Request a Callback',
            description: "Speak with GoCart's AI voice support assistant.",
            icon: 'phone-call',
            keywords: ['callback', 'call', 'phone', 'voice', 'speak', 'agent', 'human', 'talk', 'assistant'],
            triggersCallback: true,
            answer:
                "Need to talk it through? Share your phone number below and GoCart's AI voice support assistant will call you right back.",
        },
    ],
}

/**
 * Build a flat lookup map of all nodes by ID for O(1) navigation,
 * parent traversal, and configuration validation.
 */
function buildNodeIndex(root) {
    const index = new Map()

    function traverse(node, expectedParentId) {
        if (!node || !node.id) return
        const normalizedNode = {
            ...node,
            parentId: node.parentId !== undefined ? node.parentId : expectedParentId,
        }
        index.set(normalizedNode.id, normalizedNode)
        if (Array.isArray(normalizedNode.options)) {
            for (const child of normalizedNode.options) {
                traverse(child, normalizedNode.id)
            }
        }
    }

    traverse(root, null)
    return index
}

export const SUPPORT_NODE_INDEX = buildNodeIndex(SUPPORT_FLOW_TREE)

export function getSupportNodeById(nodeId) {
    if (!nodeId) return SUPPORT_FLOW_TREE
    return SUPPORT_NODE_INDEX.get(nodeId) || SUPPORT_FLOW_TREE
}

export function getParentSupportNode(nodeId) {
    const current = getSupportNodeById(nodeId)
    if (!current || !current.parentId) return null
    return getSupportNodeById(current.parentId)
}

export function getSupportBreadcrumbPath(nodeId) {
    const path = []
    let cursor = getSupportNodeById(nodeId)
    const visited = new Set()

    while (cursor && !visited.has(cursor.id)) {
        visited.add(cursor.id)
        path.unshift(cursor)
        if (!cursor.parentId) break
        cursor = SUPPORT_NODE_INDEX.get(cursor.parentId) || null
    }

    return path
}

/**
 * Local static-config matcher for free-text queries typed into the chat input.
 * Scores all non-root nodes using label, keywords, description, and answer text.
 * Requires zero external APIs.
 */
export function findMatchingSupportNodes(query, limit = 4) {
    const clean = String(query || '').trim().toLowerCase()
    if (!clean) return []

    const tokens = clean.split(/\s+/).filter((t) => t.length >= 2)
    const scored = []

    for (const node of SUPPORT_NODE_INDEX.values()) {
        if (node.id === SUPPORT_CHATBOT_ROOT_ID) continue

        const label = (node.label || '').toLowerCase()
        const desc = (node.description || '').toLowerCase()
        const answer = (node.answer || '').toLowerCase()
        const keywords = Array.isArray(node.keywords)
            ? node.keywords.map((k) => k.toLowerCase())
            : []

        let score = 0
        if (label === clean) score += 100
        else if (label.includes(clean)) score += 60

        for (const kw of keywords) {
            if (clean.includes(kw) || kw.includes(clean)) score += 45
        }

        for (const token of tokens) {
            if (label.includes(token)) score += 20
            if (keywords.some((kw) => kw.includes(token))) score += 18
            if (desc.includes(token)) score += 10
            if (answer.includes(token)) score += 5
        }

        if (score > 0) {
            scored.push({ node, score })
        }
    }

    scored.sort((a, b) => b.score - a.score)
    return scored.slice(0, limit).map((item) => item.node)
}
