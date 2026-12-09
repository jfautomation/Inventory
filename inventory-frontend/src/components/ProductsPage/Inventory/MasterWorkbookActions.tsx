
import { useRef, useState } from "react";
import { Download, Upload, ImagePlus, X } from "lucide-react";

import Button from "../../UI/Button/Button";
import BulkImageManager from "./BulkImageManager";

import { exportMasterWorkbook } from "../../../services/masterWorkbookService";
import {
  previewPartsWorkbook,
  importPartsWorkbook,
} from "../../../services/partsImportService";

import { useInventory } from "../../../context/InventoryContext";

import type {
  Part,
  Product,
  ProductListing,
} from "../../../types";

import type { PartsImportPreview } from "../../../services/partsImportService";

interface MasterWorkbookActionsProps {
  parts: Part[];
  listings: ProductListing[];
  products: Product[];
}

const MasterWorkbookActions = ({
  parts,
  listings,
  products,
}: MasterWorkbookActionsProps) => {
  const {
    brands,
    categories,
    series,
    fetchParts,
  } = useInventory();

  const [isOpen, setIsOpen] = useState(false);
  const [isBulkImageManagerOpen, setIsBulkImageManagerOpen] =
    useState(false);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<PartsImportPreview | null>(null);

  const [isReading, setIsReading] = useState(false);
  const [isImporting, setIsImporting] = useState(false);

  const [importResults, setImportResults] = useState<{
    created: number;
    updated: number;
    failed: {
      rowNumber: number;
      partNumber: string;
      error: string;
    }[];
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const resetImport = () => {
    setSelectedFile(null);
    setPreview(null);
    setImportResults(null);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleExport = async () => {
    try {
      await exportMasterWorkbook(parts, listings, products);
      setIsOpen(false);
    } catch (error) {
      console.error("Master workbook export failed:", error);
      alert("Unable to export the master workbook.");
    }
  };

  const handleFileSelected = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];

    if (!file) return;

    if (!file.name.toLowerCase().endsWith(".xlsx")) {
      alert("Please select an Excel .xlsx workbook.");
      event.target.value = "";
      return;
    }

    setSelectedFile(file);
    setPreview(null);
    setImportResults(null);
    setIsReading(true);
    setIsOpen(false);

    try {
      const result = await previewPartsWorkbook(file, {
        parts,
        brands,
        categories,
        series,
      });

      setPreview(result);
    } catch (error: any) {
      console.error("Parts workbook preview failed:", error);

      alert(
        error?.message ??
        "Unable to read the Parts worksheet."
      );

      resetImport();
    } finally {
      setIsReading(false);
    }
  };

  const handleImport = async () => {
    if (!preview || !selectedFile) return;

    if (preview.invalidCount > 0) {
      alert("Please correct all invalid rows before importing.");
      return;
    }

    const confirmed = window.confirm(
      `Import ${preview.newCount} new Parts and update ${preview.updateCount} existing Parts?`
    );

    if (!confirmed) return;

    setIsImporting(true);
    setImportResults(null);

    try {
      const results = await importPartsWorkbook(preview);

      setImportResults(results);

      await fetchParts();
    } catch (error: any) {
      console.error("Parts import failed:", error);

      alert(
        error?.message ??
        "Unable to import Parts."
      );
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div className="relative">

      {/* IMPORT / EXPORT BUTTON */}

      <Button
        icon={<Download size={18} />}
        label="Import / Export"
        variant="grey"
        onClick={() => setIsOpen((previous) => !previous)}
      >
        Import / Export
      </Button>

      {/* DROPDOWN */}

      {isOpen && (
        <div className="absolute right-0 top-[calc(100%+8px)] z-50 min-w-[250px] rounded-lg border border-gray-200 bg-white p-2 shadow-lg">

          <button
            type="button"
            onClick={handleExport}
            className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left text-sm hover:bg-gray-100"
          >
            <Download size={16} />
            Export Master Workbook
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left text-sm hover:bg-gray-100"
          >
            <Upload size={16} />
            Import Parts from Workbook
          </button>

          <div className="my-2 border-t border-gray-200" />

          <button
            type="button"
            onClick={() => {
              setIsOpen(false);
              setIsBulkImageManagerOpen(true);
            }}
            className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left text-sm hover:bg-gray-100"
          >
            <ImagePlus size={16} />
            Bulk Image Manager
          </button>

        </div>
      )}

      {/* HIDDEN FILE INPUT */}

      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx"
        className="hidden"
        onChange={handleFileSelected}
      />

      {/* BULK IMAGE MANAGER */}

      {isBulkImageManagerOpen && (
        <BulkImageManager
          onClose={() => setIsBulkImageManagerOpen(false)}
        />
      )}

      {/* READING INDICATOR */}

      {isReading && (
        <div className="mt-4 rounded-lg border border-gray-200 bg-white p-4">
          Reading workbook and validating Parts...
        </div>
      )}

      {/* IMPORT PREVIEW */}

      {preview && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50 p-4">

          <div className="flex max-h-[90vh] w-full max-w-6xl flex-col overflow-hidden rounded-xl bg-white shadow-xl">

            {/* HEADER */}

            <div className="flex items-center justify-between border-b border-gray-200 p-5">

              <div>
                <h2 className="text-lg font-semibold">
                  Parts Import Preview
                </h2>

                <p className="mt-1 text-sm text-gray-500">
                  {selectedFile?.name}
                </p>
              </div>

              <button
                type="button"
                onClick={resetImport}
                disabled={isImporting}
                className="rounded-md p-2 hover:bg-gray-100"
              >
                <X size={20} />
              </button>

            </div>

            {/* SUMMARY */}

            <div className="grid grid-cols-3 gap-3 border-b border-gray-200 p-5">

              <div className="rounded-lg bg-green-50 p-3">
                <div className="text-2xl font-semibold text-green-700">
                  {preview.newCount}
                </div>
                <div className="text-sm text-green-700">
                  New Parts
                </div>
              </div>

              <div className="rounded-lg bg-blue-50 p-3">
                <div className="text-2xl font-semibold text-blue-700">
                  {preview.updateCount}
                </div>
                <div className="text-sm text-blue-700">
                  Existing Parts
                </div>
              </div>

              <div className="rounded-lg bg-red-50 p-3">
                <div className="text-2xl font-semibold text-red-700">
                  {preview.invalidCount}
                </div>
                <div className="text-sm text-red-700">
                  Invalid Rows
                </div>
              </div>

            </div>

            {/* RESULTS */}

            {importResults && (
              <div className="border-b border-gray-200 bg-gray-50 p-4">

                <h3 className="font-semibold">
                  Import Results
                </h3>

                <p className="mt-2 text-sm text-green-700">
                  Created: {importResults.created}
                </p>

                <p className="text-sm text-blue-700">
                  Updated: {importResults.updated}
                </p>

                <p className="text-sm text-red-700">
                  Failed: {importResults.failed.length}
                </p>

                {importResults.failed.length > 0 && (
                  <div className="mt-3 max-h-32 overflow-y-auto text-sm">
                    {importResults.failed.map((failure) => (
                      <div key={failure.rowNumber}>
                        Row {failure.rowNumber} — {failure.partNumber}: {failure.error}
                      </div>
                    ))}
                  </div>
                )}

              </div>
            )}

            {/* TABLE */}

            <div className="min-h-0 flex-1 overflow-auto">

              <table className="w-full border-collapse text-left text-sm">

                <thead className="sticky top-0 bg-gray-100">
                  <tr>
                    <th className="border-b px-4 py-3">Excel Row</th>
                    <th className="border-b px-4 py-3">Part Number</th>
                    <th className="border-b px-4 py-3">Part Name</th>
                    <th className="border-b px-4 py-3">Action</th>
                    <th className="border-b px-4 py-3">Validation</th>
                  </tr>
                </thead>

                <tbody>
                  {preview.rows.map((row) => (
                    <tr
                      key={row.rowNumber}
                      className="border-b border-gray-100 hover:bg-gray-50"
                    >

                      <td className="px-4 py-3">
                        {row.rowNumber}
                      </td>

                      <td className="px-4 py-3 font-medium">
                        {row.partNumber || "—"}
                      </td>

                      <td className="px-4 py-3">
                        {row.partName || "—"}
                      </td>

                      <td className="px-4 py-3">
                        {row.action === "create" && (
                          <span className="rounded-full bg-green-100 px-2 py-1 text-xs text-green-800">
                            Create
                          </span>
                        )}

                        {row.action === "update" && (
                          <span className="rounded-full bg-blue-100 px-2 py-1 text-xs text-blue-800">
                            Update
                          </span>
                        )}

                        {row.action === "invalid" && (
                          <span className="rounded-full bg-red-100 px-2 py-1 text-xs text-red-800">
                            Invalid
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3">
                        {row.errors.length > 0 ? (
                          <ul className="list-inside list-disc text-xs text-red-600">
                            {row.errors.map((error, index) => (
                              <li key={index}>{error}</li>
                            ))}
                          </ul>
                        ) : (
                          <span className="text-xs text-green-700">
                            Valid
                          </span>
                        )}
                      </td>

                    </tr>
                  ))}

                  {preview.rows.length === 0 && (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-4 py-8 text-center text-gray-500"
                      >
                        No Parts found in the worksheet.
                      </td>
                    </tr>
                  )}

                </tbody>
              </table>

            </div>

            {/* FOOTER */}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 p-5">

              <div className="text-sm text-gray-500">
                {preview.invalidCount > 0
                  ? "Correct invalid rows before importing."
                  : "Review the rows before confirming the import."}
              </div>

              <div className="flex gap-2">

                <button
                  type="button"
                  onClick={resetImport}
                  disabled={isImporting}
                  className="rounded-lg border border-gray-300 px-4 py-2 text-sm hover:bg-gray-50"
                >
                  Close
                </button>

                <button
                  type="button"
                  onClick={handleImport}
                  disabled={
                    isImporting ||
                    preview.invalidCount > 0 ||
                    preview.rows.length === 0 ||
                    !!importResults
                  }
                  className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Upload size={16} />

                  {isImporting
                    ? "Importing..."
                    : importResults
                      ? "Import Complete"
                      : "Confirm Import"}
                </button>

              </div>

            </div>

          </div>
        </div>
      )}

    </div>
  );
};

export default MasterWorkbookActions;
