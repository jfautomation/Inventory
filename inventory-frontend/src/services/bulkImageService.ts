
import type { Part } from "../types";
import { uploadImage } from "./mediaService";
import { PartService } from "./partService";

export interface BulkImageMatch {
  file: File;
  part: Part;
  role: "primary" | "additional";
  sequence: number;
}

export interface BulkImagePreview {
  matches: BulkImageMatch[];
  unmatchedFiles: string[];
  invalidFiles: {
    fileName: string;
    error: string;
  }[];
}

export interface BulkImageImportResults {
  uploadedFiles: number;
  assignedParts: number;
  skippedPrimary: number;
  unmatchedFiles: string[];
  failed: {
    partNumber: string;
    fileName: string;
    error: string;
  }[];
}

interface BulkImageImportOptions {
  replaceExistingPrimary?: boolean;
  onProgress?: (
    completed: number,
    total: number,
    fileName: string
  ) => void;
}

/**
 * Match image filenames to existing Part Numbers.
 *
 * Examples:
 * 767676.jpg       = primary
 * 767676_2.jpg     = additional
 * 767676_3.jpg     = additional
 */
export function previewBulkImages(
  files: File[],
  parts: Part[]
): BulkImagePreview {
  const matches: BulkImageMatch[] = [];
  const unmatchedFiles: string[] = [];
  const invalidFiles: BulkImagePreview["invalidFiles"] = [];

  const supportedExtensions = [
    ".jpg",
    ".jpeg",
    ".png",
    ".webp",
    ".gif",
  ];

  const sortedParts = parts
  .filter(
    (part): part is Part & { part_number: string } =>
      typeof part.part_number === "string" &&
      part.part_number.trim() !== ""
  )
  .sort(
    (a, b) =>
      b.part_number.length - a.part_number.length
  );

  const usedAssignments = new Set<string>();

  for (const file of files) {
    const fileName = file.name;
    const lowerName = fileName.toLowerCase();

    const extension = supportedExtensions.find((ext) =>
      lowerName.endsWith(ext)
    );

    if (!extension) {
      invalidFiles.push({
        fileName,
        error: "Unsupported image format.",
      });
      continue;
    }

    const stem = fileName.slice(0, -extension.length);
    const normalizedStem = stem.toLowerCase();

    const candidates: {
      part: Part;
      role: "primary" | "additional";
      sequence: number;
    }[] = [];

    for (const part of sortedParts) {
      const partNumber = part.part_number.trim().toLowerCase();

      if (normalizedStem === partNumber) {
        candidates.push({
          part,
          role: "primary",
          sequence: 1,
        });
        continue;
      }

      if (normalizedStem.startsWith(`${partNumber}_`)) {
        const suffix = normalizedStem.slice(
          partNumber.length + 1
        );

        if (/^\d+$/.test(suffix)) {
          const sequence = Number(suffix);

          if (sequence >= 2) {
            candidates.push({
              part,
              role: "additional",
              sequence,
            });
          }
        }
      }
    }

    if (candidates.length === 0) {
      unmatchedFiles.push(fileName);
      continue;
    }

  const longestLength = Math.max(
  ...candidates.map(
    (candidate) => candidate.part.part_number!.length
  )
);



    const bestCandidates = candidates.filter(
      (candidate) =>
        (candidate.part.part_number ?? "").length === longestLength
    );

    if (bestCandidates.length !== 1) {
      invalidFiles.push({
        fileName,
        error: "Filename matches multiple Parts.",
      });
      continue;
    }

    const match = bestCandidates[0];

    const assignmentKey =
      `${match.part.id}-${match.role}-${match.sequence}`;

    if (usedAssignments.has(assignmentKey)) {
      invalidFiles.push({
        fileName,
        error: "Duplicate image assignment for this Part.",
      });
      continue;
    }

    usedAssignments.add(assignmentKey);

    matches.push({
      file,
      part: match.part,
      role: match.role,
      sequence: match.sequence,
    });
  }

  matches.sort((a, b) => {
    if (a.part.id !== b.part.id) {
      return a.part.id - b.part.id;
    }

    return a.sequence - b.sequence;
  });

  return {
    matches,
    unmatchedFiles,
    invalidFiles,
  };
}

/**
 * Upload matched images and assign their attachment IDs
 * to the corresponding Parts.
 */
export async function importBulkImages(
  preview: BulkImagePreview,
  options: BulkImageImportOptions = {}
): Promise<BulkImageImportResults> {
  const {
    replaceExistingPrimary = false,
    onProgress,
  } = options;

  const results: BulkImageImportResults = {
    uploadedFiles: 0,
    assignedParts: 0,
    skippedPrimary: 0,
    unmatchedFiles: preview.unmatchedFiles,
    failed: [],
  };

  const grouped = new Map<number, BulkImageMatch[]>();

  for (const match of preview.matches) {
    const existing = grouped.get(match.part.id) ?? [];
    existing.push(match);
    grouped.set(match.part.id, existing);
  }

  const total = preview.matches.length;
  let completed = 0;

  for (const [, partMatches] of grouped) {
    const part = partMatches[0].part;

    let newPrimaryImageId: number | null = null;
    const newAdditionalImageIds: number[] = [];

    for (const match of partMatches) {
      const isPrimary = match.role === "primary";

      if (
        isPrimary &&
        part.image_id &&
        !replaceExistingPrimary
      ) {
        results.skippedPrimary++;
        completed++;

        onProgress?.(
          completed,
          total,
          match.file.name
        );

        continue;
      }

      try {
        const imageId = await uploadImage(match.file);

        results.uploadedFiles++;

        if (isPrimary) {
          newPrimaryImageId = imageId;
        } else {
          newAdditionalImageIds.push(imageId);
        }
      } catch (error: any) {
        results.failed.push({
          partNumber: part.part_number ?? "Unknown",
          fileName: match.file.name,
          error:
            error?.message ??
            "Image upload failed.",
        });
      } finally {
        completed++;

        onProgress?.(
          completed,
          total,
          match.file.name
        );
      }
    }

    if (
      newPrimaryImageId === null &&
      newAdditionalImageIds.length === 0
    ) {
      continue;
    }

    try {
      const updateData: {
        image_id?: number;
        additional_image_ids?: number[];
      } = {};

      if (newPrimaryImageId !== null) {
        updateData.image_id = newPrimaryImageId;
      }

      const existingAdditionalIds =
        part.additional_image_ids ?? [];

      const preservedAdditionalIds = [
        ...existingAdditionalIds,
      ];

      // Preserve the old primary image as an additional image
      // when the user explicitly replaces it.
      if (
        newPrimaryImageId !== null &&
        part.image_id &&
        replaceExistingPrimary
      ) {
        preservedAdditionalIds.push(part.image_id);
      }

      updateData.additional_image_ids = [
        ...new Set([
          ...preservedAdditionalIds,
          ...newAdditionalImageIds,
        ]),
      ];

      await PartService.update(part.id, updateData);

      results.assignedParts++;
    } catch (error: any) {
      results.failed.push({
        partNumber: part.part_number ?? "Unknown",
        fileName: "Part image assignment",
        error:
          error?.message ??
          "Unable to update Part image fields.",
      });
    }
  }

  return results;
}
