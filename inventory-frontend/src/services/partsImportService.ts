
import ExcelJS from "exceljs";

import { PartService } from "./partService";

import type { Part } from "../types";
import type { Term } from "../types";

const CLEAR_MARKER = "[CLEAR]";

export interface PartsImportRow {
  rowNumber: number;
  partNumber: string;
  partName: string;
  existingPart: Part | null;
  payload: Record<string, any>;
  action: "create" | "update" | "invalid";
  errors: string[];
}

export interface PartsImportPreview {
  rows: PartsImportRow[];
  newCount: number;
  updateCount: number;
  invalidCount: number;
}

interface ValidationOptions {
  parts: Part[];
  brands: Term[];
  categories: Term[];
  series: Term[];
}

const normalizeHeader = (value: ExcelJS.CellValue): string => {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
};

const cellValue = (
  worksheet: ExcelJS.Worksheet,
  rowNumber: number,
  columnNumber: number
): any => {
  const value = worksheet.getRow(rowNumber).getCell(columnNumber).value;

  if (value == null) return "";

  if (
    typeof value === "object" &&
    "text" in value
  ) {
    return value.text;
  }

  if (
    typeof value === "object" &&
    "result" in value
  ) {
    return value.result;
  }

  return value;
};

const textValue = (value: any): string => {
  return String(value ?? "").trim();
};

const numericValue = (
  value: any,
  fieldName: string,
  errors: string[],
  required = false
): number | null | undefined => {
  const text = textValue(value);

  if (!text) {
    if (required) {
      errors.push(`${fieldName} is required.`);
    }

    return required ? undefined : null;
  }

  const number = Number(text);

  if (!Number.isFinite(number)) {
    errors.push(`${fieldName} must be a valid number.`);
    return undefined;
  }

  return number;
};

const optionalText = (
  value: any,
  payloadKey: string,
  payload: Record<string, any>
) => {
  const text = textValue(value);

  if (text === CLEAR_MARKER) {
    payload[payloadKey] = "";
    return;
  }

  if (text !== "") {
    payload[payloadKey] = text;
  }
};

const optionalNumber = (
  value: any,
  payloadKey: string,
  payload: Record<string, any>,
  errors: string[]
) => {
  const text = textValue(value);

  if (!text) return;

  if (text === CLEAR_MARKER) {
    payload[payloadKey] = null;
    return;
  }

  const number = Number(text);

  if (!Number.isFinite(number)) {
    errors.push(`${payloadKey} must be a valid number.`);
    return;
  }

  payload[payloadKey] = number;
};

const optionalImageIds = (
  value: any,
  payload: Record<string, any>,
  errors: string[]
) => {
  const text = textValue(value);

  if (!text) return;

  if (text === CLEAR_MARKER) {
    payload.additional_image_ids = [];
    return;
  }

  const ids = text
    .split(";")
    .map((item) => Number(item.trim()));

  if (ids.some((id) => !Number.isInteger(id) || id <= 0)) {
    errors.push("Additional Image IDs must be valid IDs separated by semicolons.");
    return;
  }

  payload.additional_image_ids = ids;
};

export const previewPartsWorkbook = async (
  file: File,
  options: ValidationOptions
): Promise<PartsImportPreview> => {
  const workbook = new ExcelJS.Workbook();

  const buffer = await file.arrayBuffer();

  await workbook.xlsx.load(buffer);

  const worksheet = workbook.getWorksheet("Parts");

  if (!worksheet) {
    throw new Error('The workbook does not contain a "Parts" worksheet.');
  }

  const headerMap = new Map<string, number>();

  worksheet.getRow(1).eachCell((cell, columnNumber) => {
    headerMap.set(normalizeHeader(cell.value), columnNumber);
  });

  const requiredHeaders = [
    "partname",
    "partnumber",
    "brandid",
    "categoryid",
  ];

  const missingHeaders = requiredHeaders.filter(
    (header) => !headerMap.has(header)
  );

  if (missingHeaders.length) {
    throw new Error(
      `Missing required columns: ${missingHeaders.join(", ")}`
    );
  }

  const getCell = (
    rowNumber: number,
    header: string
  ) => {
    const column = headerMap.get(header);

    return column
      ? cellValue(worksheet, rowNumber, column)
      : "";
  };

  const existingByPartNumber = new Map(
    options.parts
      .filter((part) => part.part_number)
      .map((part) => [
        part.part_number!.trim().toLowerCase(),
        part,
      ])
  );

  const uploadedPartNumbers = new Set<string>();
  const rows: PartsImportRow[] = [];

  for (let rowNumber = 2; rowNumber <= worksheet.rowCount; rowNumber++) {
    const partNumber = textValue(getCell(rowNumber, "partnumber"));
    const partName = textValue(getCell(rowNumber, "partname"));

    if (!partNumber && !partName) continue;

    const errors: string[] = [];
    const payload: Record<string, any> = {};

    if (!partName) errors.push("Part Name is required.");
    if (!partNumber) errors.push("Part Number is required.");

    const normalizedPartNumber = partNumber.toLowerCase();

    if (normalizedPartNumber) {
      if (uploadedPartNumbers.has(normalizedPartNumber)) {
        errors.push("Duplicate Part Number in uploaded workbook.");
      }

      uploadedPartNumbers.add(normalizedPartNumber);
    }

    const brandId = numericValue(
      getCell(rowNumber, "brandid"),
      "Brand ID",
      errors,
      true
    );

    const categoryId = numericValue(
      getCell(rowNumber, "categoryid"),
      "Category ID",
      errors,
      true
    );

    if (
      brandId !== undefined &&
      !options.brands.some((term) => term.id === brandId)
    ) {
      errors.push(`Brand ID ${brandId} does not exist.`);
    }

    if (
      categoryId !== undefined &&
      !options.categories.some((term) => term.id === categoryId)
    ) {
      errors.push(`Category ID ${categoryId} does not exist.`);
    }

    payload.name = partName;
    payload.part_number = partNumber;

    if (brandId !== undefined) payload.brand_id = brandId;
    if (categoryId !== undefined) payload.category_id = categoryId;

    const seriesText = textValue(getCell(rowNumber, "seriesid"));

    if (seriesText === CLEAR_MARKER) {
      payload.series_id = null;
    } else if (seriesText) {
      const seriesId = numericValue(
        seriesText,
        "Series ID",
        errors
      );

      if (seriesId !== undefined && seriesId !== null) {
        if (!options.series.some((term) => term.id === seriesId)) {
          errors.push(`Series ID ${seriesId} does not exist.`);
        } else {
          payload.series_id = seriesId;
        }
      }
    }

    optionalNumber(
      getCell(rowNumber, "baseprice"),
      "base_price",
      payload,
      errors
    );

    optionalText(getCell(rowNumber, "gtin"), "gtin", payload);
    optionalText(
      getCell(rowNumber, "googleproductcategory"),
      "google_product_category",
      payload
    );
    optionalText(getCell(rowNumber, "description"), "description", payload);
    optionalText(
      getCell(rowNumber, "shortdescription"),
      "short_description",
      payload
    );
    optionalText(
      getCell(rowNumber, "longdescription"),
      "long_description",
      payload
    );
    optionalNumber(
      getCell(rowNumber, "imageid"),
      "image_id",
      payload,
      errors
    );
    optionalImageIds(
      getCell(rowNumber, "additionalimageids"),
      payload,
      errors
    );
    optionalText(getCell(rowNumber, "seotitle"), "seo_title", payload);
    optionalText(
      getCell(rowNumber, "metadescription"),
      "meta_description",
      payload
    );
    optionalText(
      getCell(rowNumber, "searchterms"),
      "search_terms",
      payload
    );

    const existingPart = existingByPartNumber.get(
      normalizedPartNumber
    ) ?? null;

    rows.push({
      rowNumber,
      partNumber,
      partName,
      existingPart,
      payload,
      action: errors.length
        ? "invalid"
        : existingPart
          ? "update"
          : "create",
      errors,
    });
  }

  return {
    rows,
    newCount: rows.filter((row) => row.action === "create").length,
    updateCount: rows.filter((row) => row.action === "update").length,
    invalidCount: rows.filter((row) => row.action === "invalid").length,
  };
};

export const importPartsWorkbook = async (
  preview: PartsImportPreview
) => {
  if (preview.invalidCount > 0) {
    throw new Error(
      "The workbook contains invalid rows. Correct them before importing."
    );
  }

  const results = {
    created: 0,
    updated: 0,
    failed: [] as { rowNumber: number; partNumber: string; error: string }[],
  };

  for (const row of preview.rows) {
    try {
      if (row.action === "create") {
        await PartService.create(row.payload as any);
        results.created++;
      } else if (row.action === "update" && row.existingPart) {
        await PartService.update(
          row.existingPart.id,
          row.payload as any
        );

        results.updated++;
      }
    } catch (error: any) {
      results.failed.push({
        rowNumber: row.rowNumber,
        partNumber: row.partNumber,
        error:
          error?.response?.data?.message ??
          error?.message ??
          "Unknown error",
      });
    }
  }

  return results;
};

