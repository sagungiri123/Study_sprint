import { randomUUID } from "node:crypto";
import { Readable } from "node:stream";
import { v2 as cloudinary, type UploadApiResponse } from "cloudinary";
import type { Config } from "./config.js";
import type { CloudAsset, PaperStorage } from "./types.js";
export function createCloudinaryStorage(config: Config): PaperStorage {
  cloudinary.config({
    cloud_name: config.CLOUDINARY_CLOUD_NAME,
    api_key: config.CLOUDINARY_API_KEY,
    api_secret: config.CLOUDINARY_API_SECRET,
    secure: true,
  });
  return {
    async save(bytes, extension, userId, paperId) {
      const publicId = `study-sprint/${userId}/${paperId}-${randomUUID()}.${extension}`;
      const result = await new Promise<UploadApiResponse>((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          {
            resource_type: "raw",
            type: "authenticated",
            public_id: publicId,
            overwrite: false,
            unique_filename: false,
            use_filename: false,
          },
          (error, result) =>
            error
              ? reject(error)
              : result
                ? resolve(result)
                : reject(Error("No upload result")),
        );
        stream.end(bytes);
      });
      if (
        result.resource_type !== "raw" ||
        result.type !== "authenticated" ||
        !result.asset_id ||
        result.public_id !== publicId
      )
        throw Error("Unexpected Cloudinary upload result");
      return {
        assetId: result.asset_id,
        publicId: result.public_id,
        resourceType: "raw",
        deliveryType: "authenticated",
      };
    },
    async open(asset: CloudAsset) {
      // The signed, short-lived API URL stays on the server. The browser only receives
      // our authenticated /api/papers/:id/file response, never a provider delivery URL.
      const now = Math.floor(Date.now() / 1000);
      const params = {
        asset_id: asset.assetId,
        attachment: "false",
        expires_at: String(now + 60),
        timestamp: String(now),
      };
      const signature = cloudinary.utils.api_sign_request(
        params,
        config.CLOUDINARY_API_SECRET,
      );
      const url = new URL(
        `https://api.cloudinary.com/v1_1/${config.CLOUDINARY_CLOUD_NAME}/asset/download`,
      );
      Object.entries({
        ...params,
        api_key: config.CLOUDINARY_API_KEY,
        signature,
      }).forEach(([k, v]) => url.searchParams.set(k, v));
      const result = await fetch(url, { signal: AbortSignal.timeout(30_000) });
      if (!result.ok || !result.body)
        throw Error("Private Cloudinary delivery failed");
      const length = Number(result.headers.get("content-length"));
      return {
        stream: Readable.fromWeb(
          result.body as import("node:stream/web").ReadableStream,
        ),
        ...(length > 0 ? { size: length } : {}),
      };
    },
    async remove(asset) {
      await cloudinary.uploader.destroy(asset.publicId, {
        resource_type: "raw",
        type: "authenticated",
        invalidate: true,
      });
    },
  };
}
