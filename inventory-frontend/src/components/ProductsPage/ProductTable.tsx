
import type { ReactNode } from "react";

import DataTable from "../UI/DataTable/DataTable";
import { productColumns } from "./productColumns";
import ProductPreviewCard from "./ProductPreviewCard";

import { useInventory } from "../../context/InventoryContext";
import type { Product } from "../../types";

type ProductTableProps = {
  products: Product[];
  onEdit: (product: Product) => void;
  onDelete: (product: Product) => void;

  tableHeader?: string;
  tableHeaderIcon?: ReactNode;
  toolbar?: ReactNode;
};

const ProductTable = ({
  products,
  onEdit,
  onDelete,
  tableHeader,
  tableHeaderIcon,
  toolbar,
}: ProductTableProps) => {
  const {
    parts,
    productListings,
    categories,
    conditions,
    brands,
  } = useInventory();

  return (
    <DataTable
      columns={productColumns(onEdit, onDelete)}
      data={products}
      getRowKey={(product) => product.id}
      toolbar={toolbar}
      tableHeader={tableHeader}
      tableHeaderIcon={tableHeaderIcon}
      renderMobileCard={(product) => (
        <ProductPreviewCard
          product={product}
          listings={productListings}
          parts={parts}
          categories={categories}
          conditions={conditions}
          brands={brands}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      )}
    />
  );
};

export default ProductTable;
