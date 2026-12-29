import test from 'node:test'
import assert from 'node:assert/strict'

import {
    SUPPORT_CHATBOT_META,
    SUPPORT_CHATBOT_ROOT_ID,
    SUPPORT_FLOW_TREE,
    SUPPORT_NODE_INDEX,
    getSupportNodeById,
    getParentSupportNode,
    getSupportBreadcrumbPath,
    findMatchingSupportNodes,
} from '../lib/supportChatbotConfig.js'

test('Support flow config has all 6 required top-level options and unique node IDs', () => {
    const topIds = SUPPORT_FLOW_TREE.options.map((o) => o.id)
    assert.deepEqual(topIds, [
        'order_status',
        'delivery_issues',
        'payment_issues',
        'returns_refunds',
        'account_issues',
        'request_callback',
    ])

    const seen = new Set()
    function walk(node, expectedParentId) {
        assert.ok(node.id, 'Every node must have a non-empty id')
        assert.ok(node.label, `Node ${node.id} must have a label`)
        assert.equal(seen.has(node.id), false, `Duplicate node id found: ${node.id}`)
        seen.add(node.id)
        assert.equal(node.parentId, expectedParentId, `Node ${node.id} has incorrect parentId`)

        if (Array.isArray(node.options) && node.options.length > 0) {
            for (const child of node.options) {
                walk(child, node.id)
            }
        } else {
            assert.ok(
                typeof node.answer === 'string' && node.answer.length > 0,
                `Leaf node ${node.id} must define an answer`
            )
        }
    }

    walk(SUPPORT_FLOW_TREE, null)
    assert.equal(SUPPORT_NODE_INDEX.size, seen.size)
})

test('Parent navigation, nested options, and breadcrumbs work accurately', () => {
    const nested = getSupportNodeById('order_processing_callback')
    assert.equal(nested.id, 'order_processing_callback')
    assert.equal(nested.triggersCallback, true)

    const parent = getParentSupportNode('order_processing_callback')
    assert.equal(parent?.id, 'order_processing_delay')

    const grandParent = getParentSupportNode('order_processing_delay')
    assert.equal(grandParent?.id, 'order_status')

    const root = getParentSupportNode('order_status')
    assert.equal(root?.id, SUPPORT_CHATBOT_ROOT_ID)
    assert.equal(getParentSupportNode(SUPPORT_CHATBOT_ROOT_ID), null)

    const crumbs = getSupportBreadcrumbPath('order_processing_callback').map((n) => n.id)
    assert.deepEqual(crumbs, [
        'root',
        'order_status',
        'order_processing_delay',
        'order_processing_callback',
    ])
})

test('Callback option is configured at root and welcome metadata is present', () => {
    const cb = getSupportNodeById(SUPPORT_CHATBOT_META.callbackNodeId)
    assert.equal(cb.triggersCallback, true)
    assert.match(SUPPORT_CHATBOT_META.welcomeMessage, /GoCart Support/i)
})

test('findMatchingSupportNodes routes free-text queries using static config', () => {
    const refundMatches = findMatchingSupportNodes('refund')
    assert.ok(refundMatches.length > 0)
    assert.ok(refundMatches.some((n) => n.id.includes('refund')))

    const callbackMatches = findMatchingSupportNodes('speak with voice assistant')
    assert.ok(callbackMatches.some((n) => n.triggersCallback === true))

    assert.deepEqual(findMatchingSupportNodes(''), [])
})
