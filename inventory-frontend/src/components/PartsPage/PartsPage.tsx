
import { useState } from "react";

import { useModal } from "../../context/ModalContext";
import { useInventory } from "../../context/InventoryContext";
import { PartService } from "../../services/partService";

import PageContainer from "../UI/PageContainer";
import PageHeader from "../UI/PageHeader";
import Button from "../UI/Button/Button";
import DataTable from "../UI/DataTable/DataTable";

import InventoryFilters from "../ProductsPage/Inventory/InventoryFilters";
import { partColumns } from "./partColumns";
import PartPreviewCard from "./PartPreviewCard";

import { exportMasterWorkbook } from "../../services/masterWorkbookService";

import type { Part } from "../../types";
import { filterParts } from "./filterParts";

import { Plus, Download, Package } from "lucide-react";

const PartsPage = () => {
  const { openPart, openEditPart } = useModal();

  const {
    parts,
    brands,
    categories,
    fetchParts,
    series,
    productListings,
    products,
  } = useInventory();

  const [isImportExportOpen, setIsImportExportOpen] = useState(false);

  // Filter state
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [brand, setBrand] = useState("");

  const handleClearFilters = () => {
    setSearch("");
    setCategory("");
    setBrand("");
  };

  // Export complete Master Workbook
  const handleExportMasterWorkbook = async () => {
    try {
      await exportMasterWorkbook(parts, productListings, products);
      setIsImportExportOpen(false);
    } catch (error) {
      console.error("Master workbook export failed:", error);
      alert("Unable to export the master workbook.");
    }
  };

  // Delete part
  const handleDeletePart = async (part: Part) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${part.name}"?\n\n` +
      `The following records will be affected:\n\n` +
      `• The Part will be deleted.\n` +
      `• All associated Product Listings will be deleted.\n` +
      `• Associated Active Serialized Products will be deleted.\n` +
      `• Sold Serialized Products will be preserved, including their historical Listing and sales information.\n\n` +
      `This action cannot be undone.`
    );

    if (!confirmed) return;

    try {
      await PartService.delete(part.id);
      await fetchParts();
    } catch (err: any) {
      console.error("Delete Part failed:", err);

      const message =
        err?.response?.data?.message ||
        err?.message ||
        "Failed to delete Part.";

      alert(message);
    }
  };

  // Filter parts for display only
  const filteredParts = filterParts(
    parts,
    brands,
    categories,
    series,
    {
      search,
      category,
      brand,
    }
  );

  return (
    <PageContainer>
      <PageHeader
        title="Parts"
        actions={
          <>
            <Button
              icon={<Plus size={18} />}
              label="Add Part"
              onClick={openPart}
            >
              Add Part
            </Button>

            <div style={{ position: "relative" }}>
              <Button
                icon={<Download size={18} />}
                label="Import / Export"
                variant="grey"
                onClick={() =>
                  setIsImportExportOpen((previous) => !previous)
                }
              >
                Import / Export
              </Button>

              {isImportExportOpen && (
                <div
                  style={{
                    position: "absolute",
                    top: "calc(100% + 8px)",
                    right: 0,
                    minWidth: "220px",
                    padding: "8px",
                    background: "#fff",
                    border: "1px solid #e5e7eb",
                    borderRadius: "8px",
                    boxShadow: "0 4px 12px rgba(0,0,0,0.12)",
                    zIndex: 100,
                  }}
                >
                  <button
                    type="button"
                    onClick={handleExportMasterWorkbook}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "10px",
                      width: "100%",
                      padding: "10px",
                      border: "none",
                      borderRadius: "6px",
                      background: "transparent",
                      cursor: "pointer",
                      textAlign: "left",
                      fontSize: "14px",
                    }}
                  >
                    <Download size={16} />
                    Export Master Workbook
                  </button>

                  <div
                    style={{
                      padding: "10px",
                      color: "#9ca3af",
                      fontSize: "13px",
                      borderTop: "1px solid #e5e7eb",
                    }}
                  >
                    Import Master Workbook
                    <div style={{ fontSize: "11px", marginTop: "3px" }}>
                      Coming next
                    </div>
                  </div>
                </div>
              )}
            </div>
          </>
        }
      />

      <DataTable
        columns={partColumns(
          brands,
          categories,
          openEditPart,
          handleDeletePart
        )}
        data={filteredParts}
        getRowKey={(part) => part.id}
        tableHeader="Parts Inventory"
        tableHeaderIcon={<Package size={20} />}
        toolbar={
          <InventoryFilters
            entityName="Parts"
            searchValue={search}
            onSearchChange={setSearch}
            categoryValue={category}
            onCategoryChange={setCategory}
            brandValue={brand}
            onBrandChange={setBrand}
            onClearFilters={handleClearFilters}
          />
        }
        renderMobileCard={(part) => (
          <PartPreviewCard
            part={part}
            brands={brands}
            categories={categories}
            onEdit={openEditPart}
            onDelete={handleDeletePart}
          />
        )}
      />
    </PageContainer>
  );
};

export default PartsPage;
