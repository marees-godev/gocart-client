// GraphQL queries for Personalization matching GoCart Backend schema

export const GET_CUSTOMER_ACTIVITIES_QUERY = `
  query CustomerActivities($sessionId: String, $limit: Int, $offset: Int) {
    customerActivities(sessionId: $sessionId, limit: $limit, offset: $offset) {
      id
      userId
      sessionId
      eventType
      productId
      categoryId
      createdAt
    }
  }
`;

export const GET_RECENTLY_VIEWED_PRODUCTS_QUERY = `
  query RecentlyViewedProducts($sessionId: String, $limit: Int, $offset: Int) {
    recentlyViewedProducts(sessionId: $sessionId, limit: $limit, offset: $offset) {
      products {
        productId
        lastViewedAt
      }
      total
    }
  }
`;

export const GET_CATEGORY_PREFERENCES_QUERY = `
  query CategoryPreferences($sessionId: String, $limit: Int, $offset: Int) {
    categoryPreferences(sessionId: $sessionId, limit: $limit, offset: $offset) {
      categoryId
      score
    }
  }
`;

export const GET_PURCHASED_PRODUCTS_QUERY = `
  query PurchasedProducts($sessionId: String, $limit: Int, $offset: Int) {
    purchasedProducts(sessionId: $sessionId, limit: $limit, offset: $offset) {
      products {
        productId
        lastPurchasedAt
        purchaseCount
      }
      total
    }
  }
`;

export const GET_POPULAR_PRODUCTS_QUERY = `
  query PopularProducts($limit: Int, $offset: Int) {
    popularProducts(limit: $limit, offset: $offset) {
      products {
        productId
        popularityScore
      }
      total
    }
  }
`;

const RECOMMENDATION_PRODUCT_FIELDS = `
  id
  storeId
  categoryId
  sku
  name
  description
  price
  mrp
  tax
  weight
  weightUnit
  status
  imageUrl
  isExchangeEligible
  maxExchangeDiscount
  images
  avgRating
  brand
  availableQuantity
  createdAt
  updatedAt
  deletedAt
  variants {
    id
    productId
    sku
    name
    price
    mrp
    stock
    availableQuantity
    lowStockThreshold
    attributesJson
    status
  }
`;

export const GET_RECOMMENDED_FOR_YOU_QUERY = `
  query RecommendedForYou($sessionId: String, $limit: Int) {
    recommendedForYou(sessionId: $sessionId, limit: $limit) {
      ${RECOMMENDATION_PRODUCT_FIELDS}
    }
  }
`;

export const GET_SIMILAR_PRODUCTS_QUERY = `
  query SimilarProducts($productId: ID!, $limit: Int) {
    similarProducts(productId: $productId, limit: $limit) {
      ${RECOMMENDATION_PRODUCT_FIELDS}
    }
  }
`;

export const GET_FREQUENTLY_BOUGHT_TOGETHER_QUERY = `
  query FrequentlyBoughtTogether($productId: ID!, $limit: Int) {
    frequentlyBoughtTogether(productId: $productId, limit: $limit) {
      ${RECOMMENDATION_PRODUCT_FIELDS}
    }
  }
`;
