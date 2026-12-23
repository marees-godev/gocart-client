export const CREATE_ORDER_MUTATION = `
  mutation CreateOrder($input: CreateOrderInput!) {
    createOrder(input: $input) {
      id
      userId
      storeId
      status
      orderStatus
      paymentStatus
      orderType
      parentOrderId
      orderNumber
      subtotal
      taxAmount
      platformFee
      shippingFee
      discountAmount
      totalAmount
      shippingAddress
      items {
        id
        productId
        variantId
        productName
        quantity
        unitPrice
        totalPrice
      }
      createdAt
    }
  }
`;

export const CHECKOUT_MUTATION = `
  mutation Checkout($input: CreateOrderInput!) {
    checkout(input: $input) {
      id
      userId
      storeId
      status
      orderStatus
      paymentStatus
      orderType
      parentOrderId
      orderNumber
      subtotal
      taxAmount
      platformFee
      shippingFee
      discountAmount
      totalAmount
      shippingAddress
      items {
        id
        productId
        variantId
        productName
        quantity
        unitPrice
        totalPrice
      }
      createdAt
    }
  }
`;

export const GET_ORDER_QUERY = `
  query GetOrder($id: ID!) {
    order(id: $id) {
      id
      userId
      storeId
      status
      orderStatus
      paymentStatus
      orderType
      parentOrderId
      orderNumber
      subtotal
      taxAmount
      platformFee
      shippingFee
      discountAmount
      totalAmount
      currency
      shippingAddress
      shippingAddressId
      billingAddressId
      items {
        id
        productId
        variantId
        productName
        quantity
        unitPrice
        totalPrice
      }
      canCancel
      merchantCanCancel
      createdAt
      updatedAt
    }
  }
`;

export const GET_ORDER_BY_ID_QUERY = `
  query GetOrderById($id: ID!) {
    getOrder(id: $id) {
      id
      userId
      storeId
      status
      orderStatus
      paymentStatus
      orderType
      parentOrderId
      orderNumber
      subtotal
      taxAmount
      platformFee
      shippingFee
      discountAmount
      totalAmount
      currency
      shippingAddress
      shippingAddressId
      billingAddressId
      items {
        id
        productId
        variantId
        productName
        quantity
        unitPrice
        totalPrice
      }
      createdAt
      updatedAt
    }
  }
`;

export const LIST_MY_ORDERS_QUERY = `
  query ListMyOrders($limit: Int, $offset: Int) {
    listMyOrders(limit: $limit, offset: $offset) {
      orders {
        id
        userId
        storeId
        status
        orderStatus
        paymentStatus
        orderType
        parentOrderId
        orderNumber
        subtotal
        taxAmount
        platformFee
        shippingFee
        discountAmount
        totalAmount
        currency
        shippingAddress
        shippingAddressId
        billingAddressId
        items {
          id
          productId
          variantId
          productName
          quantity
          unitPrice
          totalPrice
        }
        canCancel
        merchantCanCancel
        createdAt
        updatedAt
      }
      total
    }
  }
`;

export const UPDATE_ORDER_STATUS_MUTATION = `
  mutation UpdateOrderStatus($id: ID!, $status: String!) {
    updateOrderStatus(id: $id, status: $status) {
      id
      status
      orderStatus
      paymentStatus
      updatedAt
    }
  }
`;

export const CANCEL_ORDER_MUTATION = `
  mutation CancelOrder($id: ID!, $reason: String) {
    cancelOrder(id: $id, reason: $reason) {
      id
      status
      orderStatus
      updatedAt
    }
  }
`;

export const CONFIRM_ORDER_MUTATION = `
  mutation ConfirmOrder($id: ID!) {
    confirmOrder(id: $id) {
      id
      status
      orderStatus
      paymentStatus
      orderType
      updatedAt
    }
  }
`;

export const GET_STORE_ORDERS_QUERY = `
  query StoreOrders($storeId: ID!, $status: String, $limit: Int, $offset: Int) {
    storeOrders(storeId: $storeId, status: $status, limit: $limit, offset: $offset) {
      orders {
        id
        userId
        storeId
        status
        orderStatus
        paymentStatus
        orderType
        parentOrderId
        orderNumber
        subtotal
        taxAmount
        platformFee
        shippingFee
        discountAmount
        totalAmount
        currency
        shippingAddress
        shippingAddressId
        billingAddressId
        items {
          id
          productId
          variantId
          productName
          quantity
          unitPrice
          totalPrice
        }
        canCancel
        merchantCanCancel
        createdAt
        updatedAt
      }
      total
    }
  }
`;

export const GET_INVOICE_QUERY = `
  query GetInvoice($id: ID!) {
    invoice(id: $id) {
      id
      invoiceNumber
      orderId
      orderNumber
      userId
      storeId
      customerName
      customerEmail
      customerPhone
      billingAddress
      shippingAddress
      sellerName
      sellerEmail
      sellerPhone
      sellerAddress
      sellerGstin
      subtotal
      taxAmount
      discountAmount
      shippingFee
      platformFee
      totalAmount
      currency
      paymentId
      paymentMethod
      paymentStatus
      transactionReference
      paidAt
      status
      isInvoiceGenerated
      pdfUrl
      issuedAt
      items {
        id
        invoiceId
        orderItemId
        productId
        variantId
        sku
        productName
        quantity
        unitPrice
        taxAmount
        discountAmount
        totalPrice
      }
      createdAt
      updatedAt
    }
  }
`;

export const GET_INVOICE_BY_ORDER_QUERY = `
  query GetInvoiceByOrder($orderId: ID!) {
    invoiceByOrder(orderId: $orderId) {
      id
      invoiceNumber
      orderId
      orderNumber
      userId
      storeId
      customerName
      customerEmail
      customerPhone
      billingAddress
      shippingAddress
      sellerName
      sellerEmail
      sellerPhone
      sellerAddress
      sellerGstin
      subtotal
      taxAmount
      discountAmount
      shippingFee
      platformFee
      totalAmount
      currency
      paymentId
      paymentMethod
      paymentStatus
      transactionReference
      paidAt
      status
      isInvoiceGenerated
      pdfUrl
      issuedAt
      items {
        id
        invoiceId
        orderItemId
        productId
        variantId
        sku
        productName
        quantity
        unitPrice
        taxAmount
        discountAmount
        totalPrice
      }
      createdAt
      updatedAt
    }
  }
`;

export const DOWNLOAD_INVOICE_QUERY = `
  query DownloadInvoice($orderId: ID!) {
    downloadInvoice(orderId: $orderId) {
      invoiceId
      invoiceNumber
      orderId
      pdfUrl
    }
  }
`;
