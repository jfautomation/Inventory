
import { api } from "../api/client";

export async function uploadImage(file: File): Promise<number> {
    const fileName = file.name.replace(/["\r\n]/g, "_");

    const res = await api.post(
        "/wp/v2/media",
        file,
        {
            headers: {
                "Content-Disposition": `attachment; filename="${fileName}"`,
                "Content-Type": file.type || "application/octet-stream",
            },
        }
    );

    const imageId = Number(res.data?.id);

    if (!imageId) {
        throw new Error(`WordPress did not return an image ID for ${file.name}`);
    }

    return imageId;
}
