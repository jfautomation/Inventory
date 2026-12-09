
import type { Product, Part, ProductListing } from "../../types";

type ProductFilterValues = {
  search: string;
  category: string;
  brand: string;
};

export const filterProducts = (
  products: Product[],
  listings: ProductListing[],
  parts: Part[],
  filters: ProductFilterValues
): Product[] => {
  const searchTerm = filters.search.trim().toLowerCase();

  return products.filter((product) => {
    const listing = listings.find(
      (item) => item.id === product.product_listing_id
    );

    const part = parts.find(
      (item) => item.id === listing?.part_id
    );

    const partName = part?.name?.toLowerCase() || "";
    const partNumber = part?.part_number?.toLowerCase() || "";
    const productTitle =
      product.title?.toLowerCase() ||
      product.product_listing_title?.toLowerCase() ||
      "";

    const serialNumber = product.serial_number?.toLowerCase() || "";
    const workOrder = product.work_order?.toLowerCase() || "";

    const matchesSearch =
      !searchTerm ||
      partName.includes(searchTerm) ||
      partNumber.includes(searchTerm) ||
      productTitle.includes(searchTerm) ||
      serialNumber.includes(searchTerm) ||
      workOrder.includes(searchTerm);

    const matchesBrand =
      !filters.brand ||
      Number(part?.brand_id) === Number(filters.brand);

    const matchesCategory =
      !filters.category ||
      Number(part?.category_id) === Number(filters.category);

    return matchesSearch && matchesBrand && matchesCategory;
  });
};
