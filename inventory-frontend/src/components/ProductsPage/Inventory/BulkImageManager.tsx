
import React, { useMemo, useRef, useState } from "react";
import { ImagePlus, Upload, X, CheckCircle, AlertCircle } from "lucide-react";

import Button from "../../UI/Button/Button";
import { useInventory } from "../../../context/InventoryContext";
import {
  previewBulkImages,
  importBulkImages,
  type BulkImageImportResults,
} from "../../../services/bulkImageService";

interface BulkImageManagerProps {
  onClose: () => void;
}

const BulkImageManager: React.FC<BulkImageManagerProps> = ({
  onClose,
}) => {
  const { parts, fetchParts } = useInventory();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [files, setFiles] = useState<File[]>([]);
  const [replaceExistingPrimary, setReplaceExistingPrimary] =
    useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [progress, setProgress] = useState({
    completed: 0,
    total: 0,
    fileName: "",
  });
  const [results, setResults] =
    useState<BulkImageImportResults | null>(null);
  const [error, setError] = useState("");

  const preview = useMemo(
    () => previewBulkImages(files, parts),
    [files, parts]
  );

  const handleFileChange = (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const selectedFiles = Array.from(event.target.files ?? []);

    setFiles((current) => [...current, ...selectedFiles]);
    setResults(null);
    setError("");

    // Allow selecting the same file again if needed.
    event.target.value = "";
  };

  const removeFile = (fileName: string) => {
    setFiles((current) =>
      current.filter((file) => file.name !== fileName)
    );
    setResults(null);
  };

  const handleImport = async () => {
    if (preview.matches.length === 0) return;

    setIsImporting(true);
    setError("");
    setResults(null);
    setProgress({
      completed: 0,
      total: preview.matches.length,
      fileName: "",
    });

    try {
      const importResults = await importBulkImages(preview, {
        replaceExistingPrimary,
        onProgress: (completed, total, fileName) => {
          setProgress({ completed, total, fileName });
        },
      });

      setResults(importResults);
      await fetchParts();
    } catch (err: any) {
      setError(err?.message ?? "Bulk image import failed.");
    } finally {
      setIsImporting(false);
    }
  };

  const progressPercent =
    progress.total > 0
      ? Math.round((progress.completed / progress.total) * 100)
      : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">
              Bulk Image Manager
            </h2>
            <p className="text-sm text-gray-500">
              Match image filenames to Part Numbers.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isImporting}
            className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          <div className="rounded-lg border border-dashed border-gray-300 bg-gray-50 p-6 text-center">
            <ImagePlus
              size={32}
              className="mx-auto mb-3 text-gray-500"
            />

            <p className="font-medium text-gray-800">
              Select product images
            </p>

            <p className="mt-1 text-sm text-gray-500">
              Example: 767676.jpg, 767676_2.jpg,
              A06B-0123-B075.jpg
            </p>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              multiple
              onChange={handleFileChange}
              className="hidden"
            />

            <Button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="mt-4"
              disabled={isImporting}
            >
              <Upload size={16} className="mr-2" />
              Select Images
            </Button>
          </div>

          {files.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-gray-800">
                  Selected Files ({files.length})
                </h3>

                <button
                  type="button"
                  onClick={() => setFiles([])}
                  disabled={isImporting}
                  className="text-sm text-red-600 hover:underline"
                >
                  Clear all
                </button>
              </div>

              <div className="max-h-40 space-y-2 overflow-y-auto rounded-lg border p-3">
                {files.map((file, index) => (
                  <div
                    key={`${file.name}-${index}`}
                    className="flex items-center justify-between gap-3 text-sm"
                  >
                    <span className="truncate text-gray-700">
                      {file.name}
                    </span>

                    <button
                      type="button"
                      onClick={() => removeFile(file.name)}
                      disabled={isImporting}
                      className="shrink-0 text-gray-400 hover:text-red-600"
                    >
                      <X size={16} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {files.length > 0 && (
            <>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                <div className="rounded-lg bg-blue-50 p-3">
                  <p className="text-2xl font-bold text-blue-700">
                    {preview.matches.length}
                  </p>
                  <p className="text-xs text-blue-700">Matched</p>
                </div>

                <div className="rounded-lg bg-amber-50 p-3">
                  <p className="text-2xl font-bold text-amber-700">
                    {preview.unmatchedFiles.length}
                  </p>
                  <p className="text-xs text-amber-700">Unmatched</p>
                </div>

                <div className="rounded-lg bg-red-50 p-3">
                  <p className="text-2xl font-bold text-red-700">
                    {preview.invalidFiles.length}
                  </p>
                  <p className="text-xs text-red-700">Invalid</p>
                </div>

                <div className="rounded-lg bg-gray-100 p-3">
                  <p className="text-2xl font-bold text-gray-700">
                    {new Set(preview.matches.map((m) => m.part.id)).size}
                  </p>
                  <p className="text-xs text-gray-700">Parts Found</p>
                </div>
              </div>

              <div>
                <h3 className="mb-2 font-semibold text-gray-800">
                  Match Preview
                </h3>

                {preview.matches.length === 0 ? (
                  <p className="rounded-lg bg-gray-50 p-3 text-sm text-gray-500">
                    No matching images found.
                  </p>
                ) : (
                  <div className="max-h-64 overflow-auto rounded-lg border">
                    <table className="w-full text-left text-sm">
                      <thead className="sticky top-0 bg-gray-50">
                        <tr>
                          <th className="px-3 py-2">Image</th>
                          <th className="px-3 py-2">Part Number</th>
                          <th className="px-3 py-2">Assignment</th>
                        </tr>
                      </thead>

                      <tbody>
                        {preview.matches.map((match, index) => (
                          <tr
                            key={`${match.file.name}-${index}`}
                            className="border-t"
                          >
                            <td className="px-3 py-2">
                              {match.file.name}
                            </td>
                            <td className="px-3 py-2 font-medium">
                              {match.part.part_number ?? "Unknown"}
                            </td>
                            <td className="px-3 py-2">
                              {match.role === "primary"
                                ? "Primary image"
                                : `Additional image ${match.sequence}`}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {preview.unmatchedFiles.length > 0 && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
                  <p className="mb-2 font-medium text-amber-800">
                    Unmatched Files
                  </p>
                  {preview.unmatchedFiles.map((name) => (
                    <p key={name} className="text-sm text-amber-700">
                      {name}
                    </p>
                  ))}
                </div>
              )}

              {preview.invalidFiles.length > 0 && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-3">
                  <p className="mb-2 font-medium text-red-800">
                    Invalid Files
                  </p>
                  {preview.invalidFiles.map((item, index) => (
                    <p
                      key={`${item.fileName}-${index}`}
                      className="text-sm text-red-700"
                    >
                      {item.fileName}: {item.error}
                    </p>
                  ))}
                </div>
              )}

              <label className="flex items-start gap-2 text-sm text-gray-700">
                <input
                  type="checkbox"
                  checked={replaceExistingPrimary}
                  onChange={(event) =>
                    setReplaceExistingPrimary(event.target.checked)
                  }
                  disabled={isImporting}
                  className="mt-1"
                />
                <span>
                  Replace existing primary images. Previous primary images
                  will be preserved as additional images.
                </span>
              </label>
            </>
          )}

          {isImporting && (
            <div className="space-y-2 rounded-lg bg-blue-50 p-4">
              <div className="flex justify-between text-sm font-medium text-blue-800">
                <span>Uploading images...</span>
                <span>
                  {progress.completed} / {progress.total}
                </span>
              </div>

              <div className="h-2 overflow-hidden rounded-full bg-blue-100">
                <div
                  className="h-full rounded-full bg-blue-600 transition-all"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>

              <p className="truncate text-xs text-blue-700">
                {progress.fileName}
              </p>
            </div>
          )}

          {error && (
            <div className="flex gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-700">
              <AlertCircle size={18} />
              {error}
            </div>
          )}

          {results && (
            <div className="space-y-3 rounded-lg border border-green-200 bg-green-50 p-4">
              <div className="flex items-center gap-2 font-semibold text-green-800">
                <CheckCircle size={18} />
                Import Finished
              </div>

              <div className="grid grid-cols-2 gap-3 text-sm md:grid-cols-3">
                <p>Uploaded: <strong>{results.uploadedFiles}</strong></p>
                <p>Parts updated: <strong>{results.assignedParts}</strong></p>
                <p>Primary skipped: <strong>{results.skippedPrimary}</strong></p>
                <p>Unmatched: <strong>{results.unmatchedFiles.length}</strong></p>
                <p>Failures: <strong>{results.failed.length}</strong></p>
              </div>

              {results.failed.length > 0 && (
                <div className="space-y-1 text-sm text-red-700">
                  <p className="font-semibold">Failures</p>
                  {results.failed.map((failure, index) => (
                    <p key={`${failure.fileName}-${index}`}>
                      {failure.partNumber} — {failure.fileName}: {failure.error}
                    </p>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex justify-end gap-3 border-t px-6 py-4">
          <Button
            type="button"
            onClick={onClose}
            disabled={isImporting}
          >
            Close
          </Button>

          <Button
            type="button"
            onClick={handleImport}
            disabled={
              isImporting ||
              preview.matches.length === 0 ||
              results !== null
            }
          >
            {isImporting ? "Importing..." : "Upload & Assign Images"}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default BulkImageManager;
