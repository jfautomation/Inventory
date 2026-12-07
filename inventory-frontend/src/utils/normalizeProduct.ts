
import type { Product, Term } from "../types";

export const normalizeProduct = (p: any): Product => {
  return {
    id: Number(p.id) || 0,

    // PRODUCT LISTING RELATIONSHIP
    product_listing_id:
      Number(p.product_listing_id) || 0,

    product_listing_title:
      p.product_listing_title ?? "",

    // HISTORICAL LISTING SNAPSHOT
    historical_listing_details:
      p.historical_listing_details ?? null,

    // SERIALIZED PRODUCT DETAILS
    serial_number: p.serial_number ?? "",
    work_order: p.work_order ?? "",
    shelf: (p.shelf ?? []) as Term[],
    notes: p.notes ?? "",

    // INVENTORY STATUS
    inventory_status:
      p.inventory_status ?? "active",

    // TESTING
    test_status:
      p.test_status === true ||
      p.test_status === 1 ||
      p.test_status === "1" ||
      p.test_status === "true",

    test_date: p.test_date ?? "",

    // SALES
    sold_date: p.sold_date ?? null,

    // WORDPRESS TITLE
    title:
      typeof p.title === "string"
        ? p.title
        : p.title?.rendered ?? "",
  };
};
