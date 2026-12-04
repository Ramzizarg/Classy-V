import { Suspense } from "react";
import { HomeLookbook } from "@/components/HomeLookbook";
import { ShopToolbar } from "@/components/ShopToolbar";
import { effectivePrice, filterProducts } from "@/lib/products";
import { compareSizeLabels } from "@/lib/productSizesDisplay";
import { getCatalog } from "@/lib/storefrontCatalog";
import type { Product } from "@/lib/types";

/** Cache the home catalog briefly — still fresh, much better TTFB than force-dynamic. */
export const revalidate = 60;

type Params = {
  size?: string;
  max?: string;
};
type SearchParams = Promise<Params>;

function catalogSizes(products: Product[]): string[] {
  const labels = new Set<string>();
  for (const product of products) {
    for (const entry of product.sizes) if (entry.stock > 0) labels.add(entry.size.toUpperCase());
  }
  labels.delete("ONE SIZE");
  return [...labels].sort(compareSizeLabels);
}

function priceBounds(products: Product[]): { min: number; max: number } {
  if (products.length === 0) return { min: 0, max: 0 };
  let min = Infinity;
  let max = -Infinity;
  for (const product of products) {
    const price = effectivePrice(product);
    if (price < min) min = price;
    if (price > max) max = price;
  }
  return { min: Math.floor(min), max: Math.ceil(max) };
}

export default async function HomePage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const catalog = await getCatalog();
  const scope = filterProducts({ sort: "newest", source: catalog });
  const bounds = priceBounds(scope);
  const maxPrice = params.max ? Number(params.max) : null;
  const products = filterProducts({
    sort: "newest",
    size: params.size ?? null,
    maxPrice: Number.isFinite(maxPrice) ? maxPrice : null,
    source: catalog,
  });

  return (
    <HomeLookbook
      products={products}
      toolbar={
        <Suspense key="home-shop-toolbar" fallback={null}>
          <ShopToolbar sizes={catalogSizes(scope)} priceMin={bounds.min} priceMax={bounds.max} />
        </Suspense>
      }
    />
  );
}
