// GraphQL queries and mutations for Products matching GoCart Backend schema

export const PRODUCTS_QUERY = `
  query Products {
    products {
      products {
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
          createdAt
          updatedAt
          deletedAt
        }
      }
      total
    }
  }
`;

export const GET_PRODUCTS_QUERY = `
  query GetProducts($filter: ProductFilterInput) {
    products(filter: $filter) {
      products {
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
          createdAt
          updatedAt
          deletedAt
        }
      }
      total
      facets {
        categories {
          categoryId
          count
        }
        brands {
          brand
          count
        }
        ratings {
          minRating
          label
          count
        }
        discounts {
          minDiscount
          label
          count
        }
        availability {
          inStock
          outOfStock
          lowStock
        }
        exchangeEligibleCount
        priceRange {
          minPrice
          maxPrice
        }
        attributes {
          key
          values {
            value
            count
          }
        }
      }
    }
  }
`;

export const GET_PRODUCT_QUERY = `
  query GetProduct($id: ID!) {
    product(id: $id) {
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
        createdAt
        updatedAt
        deletedAt
      }
    }
  }
`;

export const CREATE_PRODUCT_MUTATION = `
  mutation CreateProduct($input: CreateProductInput!) {
    createProduct(input: $input) {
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
        createdAt
        updatedAt
        deletedAt
      }
    }
  }
`;

export const UPDATE_PRODUCT_MUTATION = `
  mutation UpdateProduct($id: ID!, $input: UpdateProductInput!) {
    updateProduct(id: $id, input: $input) {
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
        createdAt
        updatedAt
        deletedAt
      }
    }
  }
`;

export const DELETE_PRODUCT_MUTATION = `
  mutation DeleteProduct($id: ID!) {
    deleteProduct(id: $id) {
      success
      message
    }
  }
`;

export const GET_CATEGORIES_QUERY = `
  query GetCategories($limit: Int, $offset: Int, $parentCategoryId: String, $rootOnly: Boolean) {
    categories(limit: $limit, offset: $offset, parentCategoryId: $parentCategoryId, rootOnly: $rootOnly) {
      categories {
        id
        name
        description
        icon
        isActive
        parentCategoryId
      }
      total
    }
  }
`;

export const SEARCH_PRODUCTS_QUERY = `
  query SearchProducts($query: String!, $filter: ProductFilterInput) {
    searchProducts(query: $query, filter: $filter) {
      products {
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
      }
      total
      facets {
        categories {
          categoryId
          count
        }
        brands {
          brand
          count
        }
        ratings {
          minRating
          label
          count
        }
        discounts {
          minDiscount
          label
          count
        }
        availability {
          inStock
          outOfStock
          lowStock
        }
        exchangeEligibleCount
        priceRange {
          minPrice
          maxPrice
        }
        attributes {
          key
          values {
            value
            count
          }
        }
      }
    }
  }
`;

export const GET_CHILD_CATEGORIES_QUERY = `
  query GetChildCategories($parentCategoryId: String!, $limit: Int, $offset: Int) {
    childCategories(parentCategoryId: $parentCategoryId, limit: $limit, offset: $offset) {
      categories {
        id
        name
        description
        icon
        isActive
        parentCategoryId
      }
      total
    }
  }
`;

export const VALIDATE_CATEGORY_FOR_ASSIGNMENT_QUERY = `
  query ValidateCategoryForAssignment($categoryId: ID!) {
    validateCategoryForAssignment(categoryId: $categoryId) {
      isValid
      message
      category {
        id
        name
        icon
        parentCategoryId
        isActive
      }
    }
  }
`;

export const PRODUCT_REPORTS_QUERY = `
  query ProductReports($productId: ID, $limit: Int, $offset: Int, $status: ProductReportStatus) {
    productReports(productId: $productId, limit: $limit, offset: $offset, status: $status) {
      reports {
        id
        productId
        reporterId
        reason
        description
        status
        createdAt
        updatedAt
      }
      total
    }
  }
`;

export const REPORT_PRODUCT_MUTATION = `
  mutation ReportProduct($input: ReportProductInput!) {
    reportProduct(input: $input) {
      success
      message
      report {
        id
        status
      }
    }
  }
`;

export const DELETE_PRODUCT_VARIANT_MUTATION = `
  mutation DeleteProductVariant($productId: ID!, $id: ID!) {
    deleteProductVariant(productId: $productId, id: $id) {
      success
      message
    }
  }
`;

export const MY_RECENT_SEARCHES_QUERY = `
  query MyRecentSearches($sessionId: String, $limit: Int) {
    myRecentSearches(sessionId: $sessionId, limit: $limit) {
      id
      searchQuery
      searchedAt
    }
  }
`;

export const RECORD_RECENT_SEARCH_MUTATION = `
  mutation RecordRecentSearch($searchQuery: String!, $sessionId: String) {
    recordRecentSearch(searchQuery: $searchQuery, sessionId: $sessionId) {
      id
      searchQuery
      searchedAt
    }
  }
`;

export const DELETE_RECENT_SEARCH_MUTATION = `
  mutation DeleteRecentSearch($id: ID!, $sessionId: String) {
    deleteRecentSearch(id: $id, sessionId: $sessionId)
  }
`;

export const CLEAR_MY_RECENT_SEARCHES_MUTATION = `
  mutation ClearMyRecentSearches($sessionId: String) {
    clearMyRecentSearches(sessionId: $sessionId)
  }
`;
