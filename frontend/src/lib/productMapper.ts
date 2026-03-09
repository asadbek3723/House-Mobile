import { Product } from "@/types/product";
import { SupabaseProductWithRelations, SupabaseProductMedia } from "@/types/api";
import { getImageUrl } from "@/services/api/searchService";

/**
 * Map Supabase product with relations to Product type
 * Shared utility to reduce code duplication
 */
export function mapSupabaseProductToProduct(p: SupabaseProductWithRelations): Product {
  const productMedia = Array.isArray(p.product_media) ? p.product_media : (p.product_media ? [p.product_media] : []);

  return {
    id: p.id,
    title: p.title,
    description: p.description,
    price: p.price,
    priceMin:  (p as any).price_min  ?? undefined,
    priceMax:  (p as any).price_max  ?? undefined,
    currency: p.currency,
    category: p.category,
    brand:    (p as any).brand    ?? undefined,
    model:    (p as any).model    ?? undefined,
    inStock: p.in_stock,
    stockCount: p.stock_count ?? null,
    condition: p.condition ?? undefined,
    rating: p.rating ?? undefined,
    reviewCount: p.review_count ?? undefined,
    sellerId: p.seller_id,
    views: p.views ?? 0,
    createdAt: p.created_at,
    location:          (p as any).location           ?? undefined,
    warranty:          (p as any).warranty           ?? undefined,
    deliveryAvailable: (p as any).delivery_available ?? undefined,
    deliveryPrice:     (p as any).delivery_price     ?? undefined,
    specs:             (p as any).specs              ?? undefined,
    tags:              (p as any).tags               ?? undefined,
    author: p.profiles ? {
      id: p.profiles.id,
      fullName: p.profiles.full_name ?? undefined,
      username: p.profiles.username ?? undefined,
      avatarUrl: p.profiles.avatar_url ?? undefined,
      role: p.profiles.role as any,
    } : undefined,
    images: productMedia.filter((m: SupabaseProductMedia) => m.type === 'image').map((m: SupabaseProductMedia) => getImageUrl(m.url) || ""),
    videoUrl: getImageUrl(productMedia.find((m: SupabaseProductMedia) => m.type === 'video')?.url ?? null),
  };
}

/**
 * Map array of Supabase products to Product array
 */
export function mapSupabaseProductsToProducts(products: SupabaseProductWithRelations[] | null | undefined): Product[] {
  if (!products || !Array.isArray(products)) {
    return [];
  }
  return products.map(mapSupabaseProductToProduct);
}
