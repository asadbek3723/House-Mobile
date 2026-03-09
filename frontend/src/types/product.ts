export interface Profile {
  id: string;
  fullName?: string;
  avatarUrl?: string;
  bio?: string;
  address?: string;
  telegram?: string;
  instagram?: string;
  facebook?: string;
  youtube?: string;
  role?: 'user' | 'blogger' | 'super_admin' | 'seller' | 'supervisor';
  username?: string;
  sellerRating?: number;
}

export type ProductCondition = 'new' | 'used_excellent' | 'used_good' | 'used_fair';

export interface Product {
  id: string;
  title: string;
  description: string;
  price: number;
  priceMin?: number;
  priceMax?: number;
  originalPrice?: number;
  currency: string;
  images: string[];
  videoUrl?: string;
  category: string;
  brand?: string;
  model?: string;
  inStock: boolean;
  stockCount?: number | null;
  rating?: number;
  reviewCount?: number;
  sellerId: string;
  views?: number;
  author?: Profile;
  createdAt?: string;
  condition?: ProductCondition;
  tags?: string[];
  location?: string;
  warranty?: string;
  deliveryAvailable?: boolean;
  deliveryPrice?: number;
  specs?: Record<string, string>;
}

export interface ReelItem {
  id: string;
  videoUrl: string;
  thumbnailUrl: string;
  product: Product;
  likes: number;
  commentCount: number;
  author?: Profile;
  isLiked: boolean;
  isFavorite: boolean;
  isViewed?: boolean;
}

/**
 * Product Review interface for user reviews on products
 */
export interface ProductReview {
  id: string;
  productId: string;
  userId: string;
  rating: number;
  comment: string;
  createdAt: string;
  updatedAt?: string;
  user?: {
    id: string;
    fullName: string;
    avatarUrl?: string;
  };
}
