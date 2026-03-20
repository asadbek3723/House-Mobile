import { useState, useEffect } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft, Heart, ShoppingBag, Play,
  ChevronLeft, ChevronRight, Check, Loader2,
  ChevronDown
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useFavoritesStore } from "@/store/favoritesStore";
import { useCartStore } from "@/store/cartStore";
import { BottomNav } from "@/components/layout/BottomNav";
import { useQuery } from "@tanstack/react-query";
import { productService } from "@/services/api/products";
import { useAuthStore } from "@/store/authStore";
import { historyService } from "@/services/api/history";
import { handleError } from "@/lib/errorHandler";
import { ERROR_MESSAGES as ERROR_MSGS } from "@/lib/errorMessages";
import { useCurrency } from "@/hooks/useCurrency";
import { Helmet } from "react-helmet-async";
import { OneClickCheckout } from "@/components/checkout/OneClickCheckout";
import { useProfileGuard } from "@/hooks/useProfileGuard";
import { useTranslation } from "react-i18next";

export default function ProductDetail() {
  const { t } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuthStore();
  const { checkAndRedirect } = useProfileGuard();

  const { data: product, isLoading } = useQuery({
    queryKey: ["product", id],
    queryFn: () => productService.getProductById(id || ""),
    enabled: !!id,
  });

  useEffect(() => {
    if (product?.id) {
      productService.incrementViews(product.id).catch((error) => {
        console.warn("Failed to increment views:", error);
      });
      if (isAuthenticated) {
        const timer = setTimeout(() => {
          historyService.addToHistory("product", product.id);
        }, 3000);
        return () => clearTimeout(timer);
      }
    }
  }, [product?.id, isAuthenticated]);

  const { isFavorite, toggleFavorite } = useFavoritesStore();
  const { addToCart, isInCart } = useCartStore();
  const [currentImage, setCurrentImage] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"info" | "reviews">("info");
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    description: true,
    delivery: false,
    warranty: false,
  });
  const { formatPrice } = useCurrency();

  const toggleSection = (key: string) => {
    setExpandedSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center gap-4">
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
        <p className="text-muted-foreground">{t("loading")}</p>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <p className="text-muted-foreground mb-4">{t("no_items")}</p>
          <Button variant="outline" onClick={() => navigate("/products")}>
            {t("back_to_products")}
          </Button>
        </div>
      </div>
    );
  }

  const isProductFavorite = isFavorite(product.id);
  const isProductInCart = isInCart(product.id);

  const handleAddToCart = async () => {
    if (!isAuthenticated) {
      toast.error(ERROR_MSGS.AUTH_REQUIRED, {
        action: { label: t("login"), onClick: () => navigate("/auth") },
      });
      return;
    }
    try {
      // Profil to'liqligini tekshirish
      const isProfileComplete = await checkAndRedirect("savatga qo'shish");
      if (!isProfileComplete) return;

      addToCart(product, quantity);
      toast.success(t("added_x_items_to_cart", { count: quantity }));
    } catch (error: unknown) {
      const appError = handleError(error, "AddToCart");
      toast.error(appError.message);
    }
  };

  const handleBuyNow = async () => {
    if (!isAuthenticated) {
      toast.error(ERROR_MSGS.AUTH_REQUIRED, {
        action: { label: t("login"), onClick: () => navigate("/auth") },
      });
      return;
    }
    if (!product.inStock) {
      toast.error(t("out_of_stock"));
      return;
    }

    // Profil to'liqligini tekshirish
    const isProfileComplete = await checkAndRedirect("sotib olish");
    if (!isProfileComplete) return;

    setIsCheckoutOpen(true);
  };
  void handleBuyNow;

  const handleFavorite = () => {
    toggleFavorite(product);
    toast.success(
      isProductFavorite ? t("removed_from_favorites") : t("added_to_favorites")
    );
  };

  const nextImage = () =>
    setCurrentImage((prev) => (prev + 1) % product.images.length);
  const prevImage = () =>
    setCurrentImage(
      (prev) => (prev - 1 + product.images.length) % product.images.length
    );

  return (
    <div className="min-h-screen bg-background pb-20 pt-14 md:pt-16">
      <Helmet>
        <title>{`${product.title} — narxi ${formatPrice(product.price, product.currency || "UZS")} | House Mobile`}</title>
        <meta name="description" content={`${product.title}. Narxi: ${formatPrice(product.price, product.currency || "UZS")}. ${product.description?.substring(0, 120) || ""}. House Mobile — O'zbekistondagi yetakchi tech marketplace.`} />
        <link rel="canonical" href={`${window.location.origin}/product/${product.id}`} />

        <meta property="og:type" content="product" />
        <meta property="og:site_name" content="House Mobile" />
        <meta property="og:url" content={`${window.location.origin}/product/${product.id}`} />
        <meta property="og:title" content={`${product.title} — ${formatPrice(product.price, product.currency || "UZS")}`} />
        <meta property="og:description" content={`${product.description?.substring(0, 150) || product.title}. House Mobile'da sotib oling!`} />
        {product.images?.[0] && <meta property="og:image" content={product.images[0]} />}
        {product.images?.[0] && <meta property="og:image:secure_url" content={product.images[0]} />}
        <meta property="og:image:type" content="image/jpeg" />
        <meta property="product:price:amount" content={product.price.toString()} />
        <meta property="product:price:currency" content={product.currency || "UZS"} />
        <meta property="product:availability" content={product.inStock ? "in stock" : "out of stock"} />

        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:site" content="@housemobileuz" />
        <meta name="twitter:title" content={`${product.title} — ${formatPrice(product.price, product.currency || "UZS")}`} />
        <meta name="twitter:description" content={product.description?.substring(0, 150) || product.title} />
        {product.images?.[0] && <meta name="twitter:image" content={product.images[0]} />}

        <script type="application/ld+json">{JSON.stringify({
          "@context": "https://schema.org",
          "@type": "Product",
          "name": product.title,
          "description": product.description || product.title,
          "image": product.images || [],
          "sku": product.id,
          "brand": {
            "@type": "Brand",
            "name": product.author?.fullName || "House Mobile"
          },
          "offers": {
            "@type": "Offer",
            "url": `${window.location.origin}/product/${product.id}`,
            "priceCurrency": product.currency || "UZS",
            "price": product.price,
            "availability": product.inStock
              ? "https://schema.org/InStock"
              : "https://schema.org/OutOfStock",
            "seller": {
              "@type": "Organization",
              "name": "House Mobile",
              "url": "https://house-mobile.uz"
            }
          }
        })}</script>
      </Helmet>
      <BottomNav />

      <header className="fixed top-0 left-0 right-0 z-50 flex items-center justify-between px-4 py-3 bg-background/80 backdrop-blur-xl md:hidden">
        <button onClick={() => navigate(-1)} className="text-foreground">
          <ArrowLeft className="h-5 w-5" />
        </button>
        <button
          onClick={handleFavorite}
          className="rounded-full p-2 active:scale-95"
        >
          <Heart
            className={cn(
              "h-5 w-5",
              isProductFavorite ? "fill-like text-like" : "text-foreground"
            )}
          />
        </button>
      </header>

      <div className="max-w-6xl mx-auto px-4">
        <nav className="hidden md:flex items-center gap-1.5 text-xs text-muted-foreground mb-4 flex-wrap">
          <button
            onClick={() => navigate(-1)}
            className="flex items-center gap-1 hover:text-foreground transition-colors"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            {t("back")}
          </button>
          <span>&gt;</span>
          <Link
            to="/products"
            className="hover:text-foreground transition-colors"
          >
            {t("nav_products")}
          </Link>
          <span>&gt;</span>
          <span>{product.category}</span>
          <span>&gt;</span>
          <span className="text-foreground font-medium truncate max-w-[180px]">
            {product.title}
          </span>
        </nav>

        <div className="flex flex-col lg:flex-row lg:gap-6">
          <div className="flex-1 min-w-0">
            <div className="hidden md:flex gap-3">
              {product.images.length > 1 && (
                <div className="flex flex-col gap-2 w-[70px] flex-shrink-0">
                  {product.images.map((image, index) => (
                    <button
                      key={index}
                      onClick={() => setCurrentImage(index)}
                      className={cn(
                        "w-[70px] h-[70px] rounded-lg overflow-hidden border-2 transition-all",
                        currentImage === index
                          ? "border-primary ring-1 ring-primary/30"
                          : "border-border/50 opacity-60 hover:opacity-100"
                      )}
                    >
                      <img
                        src={image}
                        alt=""
                        className="h-full w-full object-cover"
                        loading="lazy"
                      />
                    </button>
                  ))}
                </div>
              )}

              <div className="relative flex-1 aspect-[4/3] rounded-xl overflow-hidden bg-zinc-900 group">
                <img
                  src={product.images[currentImage]}
                  alt={product.title}
                  className="h-full w-full object-contain"
                />
                {product.videoUrl && (
                  <Link
                    to={`/reels?productId=${product.id}`}
                    className="absolute bottom-3 left-3 flex items-center gap-1.5 rounded-full bg-black/70 text-white px-3 py-1.5 text-xs font-medium backdrop-blur-sm hover:bg-black/90 transition-colors"
                  >
                    <Play className="h-3.5 w-3.5 fill-white" />
                    {t("video")}
                  </Link>
                )}
                {product.images.length > 1 && (
                  <>
                    <button
                      onClick={prevImage}
                      className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-black/40 text-white p-1.5 opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                      onClick={nextImage}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-black/40 text-white p-1.5 opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </>
                )}
              </div>
            </div>

            <div className="md:hidden relative aspect-square bg-zinc-900 -mx-4">
              <img
                src={product.images[currentImage]}
                alt={product.title}
                className="h-full w-full object-contain"
              />
              {product.videoUrl && (
                <Link
                  to={`/reels?productId=${product.id}`}
                  className="absolute bottom-3 left-3 flex items-center gap-1.5 rounded-full bg-black/70 text-white px-3 py-1.5 text-xs font-medium"
                >
                  <Play className="h-3.5 w-3.5 fill-white" />
                  {t("video")}
                </Link>
              )}
              {product.images.length > 1 && (
                <>
                  <button onClick={prevImage} className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-black/40 text-white p-1.5">
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button onClick={nextImage} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-black/40 text-white p-1.5">
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </>
              )}
            </div>

            <div className="hidden lg:block mt-4">
              <div className="flex border-b border-border">
                <button
                  onClick={() => setActiveTab("info")}
                  className={cn(
                    "px-5 py-2.5 text-sm font-medium transition-colors border-b-2 -mb-px",
                    activeTab === "info" ? "border-primary text-foreground" : "border-transparent text-muted-foreground"
                  )}
                >
                  {t("about_product")}
                </button>
                <button
                  onClick={() => setActiveTab("reviews")}
                  className={cn(
                    "px-5 py-2.5 text-sm font-medium transition-colors border-b-2 -mb-px",
                    activeTab === "reviews" ? "border-primary text-foreground" : "border-transparent text-muted-foreground"
                  )}
                >
                  {t("reviews")} ({product.reviewCount || 0})
                </button>
              </div>
              <div className="py-4">
                {activeTab === "info" ? (
                  <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-line">{product.description}</p>
                ) : (
                  <p className="text-sm text-muted-foreground">{t("no_reviews_yet")}</p>
                )}
              </div>
            </div>
          </div>

          <div className="lg:w-[320px] xl:w-[350px] flex-shrink-0 mt-4 lg:mt-0 space-y-3">
            <div
              className="flex items-center gap-3 p-3 rounded-xl bg-card border border-border cursor-pointer hover:bg-accent/50 transition-colors"
              onClick={() => navigate(`/profile/${product.author?.id || product.sellerId}`)}
            >
              <div className="h-10 w-10 rounded-full bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center text-sm font-bold text-white overflow-hidden flex-shrink-0">
                {product.author?.avatarUrl ? <img src={product.author.avatarUrl} className="h-full w-full object-cover" /> : product.author?.fullName?.charAt(0) || "H"}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-bold text-sm truncate">{product.author?.fullName || "House Mobile"}</p>
                <p className="text-[10px] text-muted-foreground uppercase tracking-widest">{t("official_store")}</p>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </div>

            <div className="rounded-xl bg-card border border-border overflow-hidden">
              <div className="px-4 py-2.5 border-b border-border">
                <span className="font-bold text-sm">{t("best_offer")}</span>
              </div>
              <div className="p-4 space-y-4">
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-black">{formatPrice(product.price, product.currency || "UZS")}</span>
                </div>
                {product.originalPrice && (
                  <p className="text-xs text-muted-foreground -mt-2 line-through">{formatPrice(product.originalPrice, product.currency || "UZS")}</p>
                )}

                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">{t("quantity")}</span>
                  <div className="flex items-center">
                    <button onClick={() => setQuantity(Math.max(1, quantity - 1))} className="h-8 w-8 rounded-l-lg border border-border bg-muted flex items-center justify-center text-sm font-bold">−</button>
                    <div className="h-8 w-10 border-y border-border flex items-center justify-center text-sm font-bold bg-background">{quantity}</div>
                    <button onClick={() => setQuantity(quantity + 1)} className="h-8 w-8 rounded-r-lg border border-border bg-muted flex items-center justify-center text-sm font-bold">+</button>
                  </div>
                </div>

                <Button
                  onClick={handleAddToCart}
                  disabled={!product.inStock}
                  className="w-full h-11 rounded-xl font-bold text-sm gap-2 bg-emerald-600 hover:bg-emerald-700 text-white"
                >
                  <ShoppingBag className="h-4 w-4" />
                  {isProductInCart ? t("add_more") : product.inStock ? t("add_to_cart") : t("out_of_stock")}
                </Button>

                <div className="space-y-1.5 text-xs text-muted-foreground">
                  <div className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                    <span>{product.inStock ? t("can_buy_x_items", { count: quantity }) : t("out_of_stock")}</span>
                  </div>
                </div>
              </div>

              <div className="border-t border-border">
                <button onClick={() => toggleSection("description")} className="flex items-center justify-between w-full px-4 py-3 hover:bg-accent/50">
                  <span className="font-bold text-sm">{t("about_product")}</span>
                  <ChevronDown className={cn("h-4 w-4 transition-transform", expandedSections.description && "rotate-180")} />
                </button>
                {expandedSections.description && <div className="px-4 pb-3 text-xs text-muted-foreground whitespace-pre-line">{product.description}</div>}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="fixed bottom-0 left-0 right-0 bg-background/90 backdrop-blur-xl border-t border-border px-4 py-2.5 z-40 md:hidden">
        <div className="flex items-center gap-3">
          <div className="flex-1 min-w-0">
            <p className="text-[10px] text-muted-foreground">{t("total")}</p>
            <p className="text-base font-bold truncate">{formatPrice(product.price * quantity, product.currency || "UZS")}</p>
          </div>
          <Button onClick={handleAddToCart} disabled={!product.inStock} className="h-10 px-5 rounded-xl font-semibold text-sm bg-emerald-600 text-white">
            {isProductInCart ? t("added") : t("to_cart")}
          </Button>
        </div>
      </div>

      {product && (
        <OneClickCheckout
          open={isCheckoutOpen}
          onOpenChange={setIsCheckoutOpen}
          product={{ id: product.id, title: product.title, price: product.price, currency: product.currency || "UZS" }}
          quantity={quantity}
        />
      )}
    </div>
  );
}
