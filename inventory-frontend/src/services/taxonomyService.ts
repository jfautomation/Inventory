import { api } from "../api/client";

export const TaxonomyService = {

  //////////////////////////////////////////////////
  // PARTS
  //////////////////////////////////////////////////

  getPart: async (id: number) => {
    const res = await api.get("/inventory/v1/parts", {
      params: { id },
    });

    return res.data?.find((p: any) => p.id === id);
  },


  //////////////////////////////////////////////////
  // CREATE PART
  //////////////////////////////////////////////////

  

   
createPart: async (data: {
    name: string;
    part_number: string;
    brand_id: number;
    category_id: number;
    series_id?: number | null;
    base_price?: number | null;
    short_description: string;
    long_description: string;
    image_id?: number | null;
    additional_image_ids?: number[];
    seo_title?: string;
    meta_description?: string;
    search_terms?: string;
    gtin?: string;
    google_product_category?: string;
}) => {
    const res = await api.post(
        "/inventory/v1/parts",
        data
    );

    return res.data;
},

  


  //////////////////////////////////////////////////
  // UPDATE PART
  //////////////////////////////////////////////////

  updatePart: async (
  id: number,
  data: Partial<{
    name: string;
    part_number: string;
    brand_id: number;
    category_id: number;
    series_id: number | null;
    base_price: number | null;
    short_description: string;
    long_description: string;
    seo_title: string;
    meta_description: string;
    search_terms: string;
    image_id: number | null;
    additional_image_ids: number[];
    gtin: string;
google_product_category: string;
  }>
) => {
  const res = await api.put(
    `/inventory/v1/parts/${id}`,
    data
  );

  return res.data;
},


  //////////////////////////////////////////////////
  // DELETE PART
  //////////////////////////////////////////////////

  deletePart: async (id: number) => {
    const res = await api.delete(
      `/inventory/v1/parts/${id}`
    );

    return res.data;
  },


  //////////////////////////////////////////////////
  // SERIES
  //////////////////////////////////////////////////

  getSeriesByBrand: async (brandId: number) => {
    console.log("=== API CALL: GET SERIES ===");
    console.log("brandId:", brandId);

    const res = await api.get(
      "/inventory/v1/series",
      {
        params: {
          brand_id: brandId,
        },
      }
    );

    console.log("=== SERIES API RESPONSE ===");
    console.log("status:", res.status);
    console.log("data:", res.data);
    console.log(
      "isArray:",
      Array.isArray(res.data)
    );

    return res.data;
  },

};