-- ================================================================
-- 010: STOCK COUNT — Seller mahsulot soni boshqaruvi
-- ================================================================

-- 1. stock_count ustunini qo'shish
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS stock_count integer DEFAULT NULL;

-- 2. Hozirgi in_stock = true mahsulotlarga boshlang'ich qiymat (NULL = cheksiz)
-- Sellerlar upload qilganda aniq raqam kiritadi

-- 3. Buyurtma qo'shilganda stock_count ni kamaytiruvchi funksiya
CREATE OR REPLACE FUNCTION public.decrement_product_stock()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  -- Faqat stock_count bor mahsulotlarda ishlaydi
  UPDATE public.products
  SET
    stock_count = GREATEST(0, stock_count - NEW.quantity),
    in_stock = CASE
      WHEN (stock_count - NEW.quantity) <= 0 THEN false
      ELSE true
    END
  WHERE id = NEW.product_id
    AND stock_count IS NOT NULL;

  RETURN NEW;
END;
$$;

-- 4. Trigger: order_items ga yangi yozuv qo'shilganda
DROP TRIGGER IF EXISTS trg_decrement_stock ON public.order_items;
CREATE TRIGGER trg_decrement_stock
  AFTER INSERT ON public.order_items
  FOR EACH ROW
  EXECUTE FUNCTION public.decrement_product_stock();

-- 5. Index (inventory query uchun)
CREATE INDEX IF NOT EXISTS idx_products_stock
  ON public.products(stock_count)
  WHERE stock_count IS NOT NULL;

-- 6. Low stock view (3 dan kam qolganlar)
CREATE OR REPLACE VIEW public.low_stock_products AS
SELECT
  p.id,
  p.title,
  p.stock_count,
  p.seller_id,
  p.category,
  p.price,
  p.currency
FROM public.products p
WHERE p.stock_count IS NOT NULL
  AND p.stock_count < 3
  AND p.in_stock = true;

GRANT SELECT ON public.low_stock_products TO authenticated;
