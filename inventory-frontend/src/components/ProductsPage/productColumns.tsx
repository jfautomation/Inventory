
import { Link } from "react-router-dom";
import type { Column } from "../UI/DataTable/DataTable.types";
import type { Product } from "../../types";

const createSlug = (
  value: string | number | null | undefined
): string =>
  String(value ?? "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "product";

export const productColumns = (
  onEdit: (product: Product) => void,
  onDelete: (product: Product) => void
): Column<Product>[] => [
  {
    key: "product_listing_title",
    label: "Product Listing",
    render: (product) => (
      <Link
        to={`/product-listings/${product.product_listing_id}/${createSlug(
          product.product_listing_title
        )}`}
        onClick={(e) => e.stopPropagation()}
        title={product.product_listing_title}
        className="
          block
          max-w-[260px]
          truncate
          font-semibold
          text-black
          hover:text-[#3F76ED]
          hover:underline
        "
      >
        {product.product_listing_title || "-"}
      </Link>
    ),
  },

  {
    key: "serial_number",
    label: "Serial Number",
    render: (product) => product.serial_number || "-",
  },

  {
    key: "work_order",
    label: "Work Order",
    render: (product) => product.work_order || "-",
  },

  {
    key: "shelf",
    label: "Shelf",
    render: (product) =>
      product.shelf?.map((term) => term.name).join(", ") || "-",
  },

  {
    key: "inventory_status",
    label: "Inventory Status",
    render: (product) => product.inventory_status,
  },

  {
    key: "test_status",
    label: "Test Status",
    render: (product) =>
      product.test_status ? "Passed" : "Not Tested",
  },

  {
    key: "test_date",
    label: "Test Date",
    render: (product) => product.test_date || "-",
  },

  {
    key: "sold_date",
    label: "Sold Date",
    render: (product) => product.sold_date || "-",
  },

  {
    key: "notes",
    label: "Notes",
    render: (product) => product.notes || "-",
  },

  {
    key: "actions",
    label: "Actions",
    render: (product) => (
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onEdit(product);
          }}
          className="
            rounded-md
            border border-gray-300
            bg-gray-100
            px-3 py-1
            text-sm font-medium
            text-gray-700
            transition
            hover:bg-gray-200
            hover:text-gray-900
          "
        >
          Edit
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onDelete(product);
          }}
          className="
            rounded-md
            border border-gray-300
            bg-gray-100
            px-3 py-1
            text-sm font-medium
            text-gray-700
            transition
            hover:border-red-200
            hover:bg-red-50
            hover:text-red-600
          "
        >
          Delete
        </button>
      </div>
    ),
  },
];
