
import { api } from "../api/client";
import type { Part } from "../types";

export type PartPayload = {
  name: string;
  part_number: string;
  brand_id: number;
  category_id: number;

  series_id?: number | null;
  base_price?: number | null;
  gtin?: string;
  google_product_category?: string;
  description?: string;
  short_description?: string;
  long_description?: string;
  image_id?: number | null;
  additional_image_ids?: number[];
  seo_title?: string;
  meta_description?: string;
  search_terms?: string;
};

export const PartService = {
  getAll: async (): Promise<Part[]> => {
    const res = await api.get("/inventory/v1/parts");
    return res.data as Part[];
  },

  create: async (data: PartPayload): Promise<Part> => {
    const res = await api.post(
      "/inventory/v1/parts",
      data
    );

    return res.data as Part;
  },

  update: async (
    id: number,
    data: Partial<PartPayload>
  ): Promise<Part> => {
    const res = await api.put(
      `/inventory/v1/parts/${id}`,
      data
    );

    return res.data as Part;
  },

  delete: async (id: number): Promise<void> => {
    await api.delete(`/inventory/v1/parts/${id}`);
  },
};
