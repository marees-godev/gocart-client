import test from 'node:test'
import assert from 'node:assert/strict'

import {
    PRODUCTS_QUERY,
    GET_PRODUCTS_QUERY,
    GET_PRODUCT_QUERY,
    CREATE_PRODUCT_MUTATION,
    UPDATE_PRODUCT_MUTATION,
    SEARCH_PRODUCTS_QUERY,
    GET_CATEGORIES_QUERY,
    GET_CHILD_CATEGORIES_QUERY,
    VALIDATE_CATEGORY_FOR_ASSIGNMENT_QUERY,
} from '../lib/graphql/product.js'
import {
    GET_RECOMMENDED_FOR_YOU_QUERY,
    GET_SIMILAR_PRODUCTS_QUERY,
    GET_FREQUENTLY_BOUGHT_TOGETHER_QUERY,
} from '../lib/graphql/personalization.js'
import {
    GET_DELIVERY_BY_ORDER_QUERY,
    GET_DELIVERY_QUERY,
    GET_DELIVERY_BY_TRACKING_QUERY,
    GET_DELIVERY_TRACKING_HISTORY_QUERY,
    UPDATE_DELIVERY_STATUS_MUTATION,
} from '../lib/graphql/delivery.js'
import {
    GET_INVOICE_QUERY,
    GET_INVOICE_BY_ORDER_QUERY,
    DOWNLOAD_INVOICE_QUERY,
} from '../lib/graphql/order.js'
import {
    buildDeliveryTrackingWsUrl,
    normalizeTrackingEvent,
} from '../lib/deliveryTrackingWs.js'
import { NUMERIC_LIMITS, validateNumericRange } from '../lib/numericLimits.js'

test('Product GraphQL queries & mutations include weightUnit, availableQuantity, lowStockThreshold', () => {
    for (const q of [
        PRODUCTS_QUERY,
        GET_PRODUCTS_QUERY,
        GET_PRODUCT_QUERY,
        CREATE_PRODUCT_MUTATION,
        UPDATE_PRODUCT_MUTATION,
        SEARCH_PRODUCTS_QUERY,
    ]) {
        assert.match(q, /\bweightUnit\b/)
        assert.match(q, /\bavailableQuantity\b/)
        assert.match(q, /\blowStockThreshold\b/)
    }
})

test('Category GraphQL queries select icon', () => {
    for (const q of [
        GET_CATEGORIES_QUERY,
        GET_CHILD_CATEGORIES_QUERY,
        VALIDATE_CATEGORY_FOR_ASSIGNMENT_QUERY,
    ]) {
        assert.match(q, /\bicon\b/)
    }
})

test('Personalization recommendation queries match backend contract', () => {
    assert.match(GET_RECOMMENDED_FOR_YOU_QUERY, /recommendedForYou\(sessionId:\s*\$sessionId,\s*limit:\s*\$limit\)/)
    assert.match(GET_SIMILAR_PRODUCTS_QUERY, /similarProducts\(productId:\s*\$productId,\s*limit:\s*\$limit\)/)
    assert.match(GET_FREQUENTLY_BOUGHT_TOGETHER_QUERY, /frequentlyBoughtTogether\(productId:\s*\$productId,\s*limit:\s*\$limit\)/)
})

test('Delivery GraphQL queries & mutations include trackingUpdates, estimated delivery fields, and history', () => {
    for (const q of [
        GET_DELIVERY_BY_ORDER_QUERY,
        GET_DELIVERY_QUERY,
        GET_DELIVERY_BY_TRACKING_QUERY,
        UPDATE_DELIVERY_STATUS_MUTATION,
    ]) {
        assert.match(q, /\bisEstimatedDeliveryGuaranteed\b/)
        assert.match(q, /\bestimatedDeliveryNote\b/)
        assert.match(q, /\btrackingUpdates\b/)
    }
    assert.match(GET_DELIVERY_TRACKING_HISTORY_QUERY, /deliveryTrackingHistory\(/)
    assert.match(UPDATE_DELIVERY_STATUS_MUTATION, /\$notes:\s*String/)
    assert.match(UPDATE_DELIVERY_STATUS_MUTATION, /\$estimatedDeliveryAt:\s*String/)
})

test('Invoice GraphQL queries match backend schema', () => {
    assert.match(GET_INVOICE_QUERY, /invoice\(id:\s*\$id\)/)
    assert.match(GET_INVOICE_BY_ORDER_QUERY, /invoiceByOrder\(orderId:\s*\$orderId\)/)
    assert.match(DOWNLOAD_INVOICE_QUERY, /downloadInvoice\(orderId:\s*\$orderId\)/)
    assert.match(DOWNLOAD_INVOICE_QUERY, /\bpdfUrl\b/)
})

test('buildDeliveryTrackingWsUrl constructs expected gateway paths and token param', () => {
    assert.equal(
        buildDeliveryTrackingWsUrl('ws://localhost:8081/', { orderId: 'ord-1', token: 'jwt123' }),
        'ws://localhost:8081/ws/orders/ord-1/tracking?token=jwt123'
    )
    assert.equal(
        buildDeliveryTrackingWsUrl('ws://localhost:8081', { trackingNumber: 'TRK 99', token: 'jwt123' }),
        'ws://localhost:8081/ws/deliveries/TRK%2099/tracking?token=jwt123'
    )
    assert.equal(
        buildDeliveryTrackingWsUrl('ws://localhost:8081', { deliveryId: 'del-5', token: 'jwt123' }),
        'ws://localhost:8081/ws/deliveries/tracking?delivery_id=del-5&token=jwt123'
    )
})

test('normalizeTrackingEvent parses snake_case WS payload and error frames', () => {
    const evt = normalizeTrackingEvent({
        event_type: 'delivery.status_updated',
        delivery_id: 'd1',
        order_id: 'o1',
        status: 'IN_TRANSIT',
        estimated_delivery: '2026-12-25T10:00:00Z',
        tracking_updates: [
            { id: 'u1', status: 'PICKED_UP', location: 'Hub A', notes: 'Scanned', created_at: '2026-12-22T09:00:00Z' },
        ],
    })
    assert.equal(evt.eventType, 'delivery.status_updated')
    assert.equal(evt.status, 'IN_TRANSIT')
    assert.equal(evt.trackingUpdates.length, 1)
    assert.equal(evt.trackingUpdates[0].location, 'Hub A')

    const errEvt = normalizeTrackingEvent({
        event_type: 'delivery.error',
        code: 'FORBIDDEN',
        error: 'insufficient permissions to mutate delivery status',
    })
    assert.equal(errEvt.code, 'FORBIDDEN')
    assert.match(errEvt.error, /insufficient permissions/)
})

test('Weight validation supports both KG and GRAM ranges', () => {
    assert.equal(validateNumericRange('0.5', { min: NUMERIC_LIMITS.WEIGHT_KG_MIN, max: NUMERIC_LIMITS.WEIGHT_KG_MAX }).valid, true)
    assert.equal(validateNumericRange('500', { min: NUMERIC_LIMITS.WEIGHT_GRAMS_MIN, max: NUMERIC_LIMITS.WEIGHT_GRAMS_MAX }).valid, true)
    assert.equal(validateNumericRange('-1', { min: NUMERIC_LIMITS.WEIGHT_KG_MIN, max: NUMERIC_LIMITS.WEIGHT_KG_MAX }).valid, false)
})
