export const GET_PRODUCT_RATINGS_QUERY = `
  query GetProductRatings($productId: ID!, $limit: Int, $offset: Int) {
    productRatings(productId: $productId, limit: $limit, offset: $offset) {
      total
      averageRating
      stars {
        fiveStar
        fourStar
        threeStar
        twoStar
        oneStar
      }
      ratings {
        id
        userId
        orderId
        orderItemId
        rating
        review
        isFlagged
        isHidden
        images {
          id
          url
          createdAt
        }
        createdAt
        updatedAt
      }
    }
  }
`;

export const CREATE_RATING_MUTATION = `
  mutation CreateRating($input: CreateRatingInput!) {
    createRating(input: $input) {
      id
      rating
      review
      images {
        id
        url
        createdAt
      }
      createdAt
    }
  }
`;

export const UPDATE_RATING_MUTATION = `
  mutation UpdateRating($input: UpdateRatingInput!) {
    updateRating(input: $input) {
      id
      rating
      review
      updatedAt
    }
  }
`;

export const DELETE_RATING_MUTATION = `
  mutation DeleteRating($id: ID!) {
    deleteRating(id: $id) {
      success
      message
    }
  }
`;

export const FLAG_RATING_MUTATION = `
  mutation FlagRating($input: FlagRatingInput!) {
    flagRating(input: $input) {
      success
      message
    }
  }
`;

export const GET_RATING_QUERY = `
  query GetRating($id: ID!) {
    getRating(id: $id) {
      id
      productId
      userId
      orderId
      orderItemId
      rating
      review
      isFlagged
      isHidden
      images {
        id
        url
        createdAt
      }
      createdAt
      updatedAt
    }
  }
`;

export const UPLOAD_RATING_IMAGES_MUTATION = `
  mutation UploadRatingImages($input: UploadRatingImagesInput!) {
    uploadRatingImages(input: $input) {
      images {
        id
        url
        createdAt
      }
    }
  }
`;

export const DELETE_RATING_IMAGE_MUTATION = `
  mutation DeleteRatingImage($imageId: ID!) {
    deleteRatingImage(imageId: $imageId) {
      success
      message
    }
  }
`;
