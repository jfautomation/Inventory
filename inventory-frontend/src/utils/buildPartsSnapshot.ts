
import type { Product, ProductListing, Part } from "../types";

export type PartSnapshot = {
  id: number;
  name: string;
  count: number;
};

export function buildPartsSnapshot(
  products: Product[],
  productListings: ProductListing[],
  parts: Part[]
): PartSnapshot[] {
  const map = new Map<number, PartSnapshot>();

  products.forEach((product) => {
    // Find the listing associated with this serialized product
    const listing = productListings.find(
      (item) => item.id === product.product_listing_id
    );

    if (!listing) return;

    // Find the master Part associated with the listing
    const part = parts.find(
      (item) => item.id === listing.part_id
    );

    if (!part) return;

    if (!map.has(part.id)) {
      map.set(part.id, {
        id: part.id,
        name: part.name,
        count: 1,
      });
    } else {
      map.get(part.id)!.count += 1;
    }
  });

  return Array.from(map.values()).sort(
    (a, b) => b.count - a.count
  );
}
