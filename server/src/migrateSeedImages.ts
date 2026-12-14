import "dotenv/config";
import { createHash } from "node:crypto";
import mongoose from "mongoose";
import { v2 as cloudinary } from "cloudinary";
import { connectDB } from "./db.js";
import { Product } from "./models/Product.js";
import { StudioModel } from "./models/StudioModel.js";

const LEGACY_SAMPLE_PDF_URL =
  "/3D-descriptions/1761161024950_1.3-Real-World-Applications-of-Machine-Learning.pdf";
const GCS_HOST = "storage.googleapis.com";
const GCS_BUCKET_PATH = "/dala-prod-public-storage/";
const MAX_IMAGE_BYTES = 25 * 1024 * 1024;

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function isSeedImageUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      url.hostname === GCS_HOST &&
      url.pathname.startsWith(GCS_BUCKET_PATH)
    );
  } catch {
    return false;
  }
}

function getCloudinaryPublicId(url: string): string {
  const hash = createHash("sha256").update(url).digest("hex").slice(0, 24);
  return `seed-images/${hash}`;
}

async function downloadImage(url: string): Promise<Buffer> {
  const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!response.ok) {
    throw new Error(`Image download failed with HTTP ${response.status}: ${url}`);
  }

  const contentLength = Number(response.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > MAX_IMAGE_BYTES) {
    throw new Error(`Image exceeds the ${MAX_IMAGE_BYTES}-byte migration limit: ${url}`);
  }

  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.startsWith("image/")) {
    throw new Error(`Expected an image from ${url}, received ${contentType || "no content type"}`);
  }

  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length === 0) {
    throw new Error(`Downloaded an empty image from ${url}`);
  }
  if (bytes.length > MAX_IMAGE_BYTES) {
    throw new Error(`Image exceeds the ${MAX_IMAGE_BYTES}-byte migration limit: ${url}`);
  }
  return bytes;
}

function uploadImage(bytes: Buffer, publicId: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const upload = cloudinary.uploader.upload_stream(
      {
        resource_type: "image",
        public_id: publicId,
        overwrite: true,
        unique_filename: false,
        use_filename: false,
      },
      (error, result) => {
        if (error) {
          reject(error);
          return;
        }
        if (!result?.secure_url) {
          reject(new Error(`Cloudinary did not return a secure URL for ${publicId}`));
          return;
        }
        resolve(result.secure_url);
      },
    );
    upload.end(bytes);
  });
}

async function migrate(): Promise<void> {
  const args = process.argv.slice(2);
  if (args.some((arg) => arg !== "--apply") || args.length > 1) {
    throw new Error("Usage: npm run migrate-seed-images -w server [-- --apply]");
  }
  const apply = args.includes("--apply");

  await connectDB();
  try {
    const [products, studioModels] = await Promise.all([
      Product.find(),
      StudioModel.find(),
    ]);
    const sourceUrls = new Set<string>();

    for (const product of products) {
      if (isSeedImageUrl(product.image)) sourceUrls.add(product.image);
      for (const image of product.images ?? []) {
        if (isSeedImageUrl(image)) sourceUrls.add(image);
      }
    }
    for (const model of studioModels) {
      if (isSeedImageUrl(model.image)) sourceUrls.add(model.image);
    }

    const legacyPdfModels = studioModels.filter(
      (model) => model.pdfUrl === LEGACY_SAMPLE_PDF_URL,
    );

    console.log(
      `${apply ? "Apply mode" : "Dry run"}: found ${sourceUrls.size} unique GCS image URL(s).`,
    );
    for (const url of sourceUrls) {
      const references = [
        ...products.flatMap((product) => [
          ...(product.image === url ? [`Product ${product.id}.image`] : []),
          ...(product.images?.includes(url) ? [`Product ${product.id}.images[]`] : []),
        ]),
        ...studioModels
          .filter((model) => model.image === url)
          .map((model) => `StudioModel ${model.id}.image`),
      ];
      console.log(`- ${url} (${references.join(", ")})`);
    }
    if (legacyPdfModels.length > 0) {
      console.log(
        `${apply ? "Will clear" : "Would clear"} the obsolete sample PDF URL from ${legacyPdfModels.length} StudioModel record(s).`,
      );
    }

    if (!apply) {
      console.log("Dry run complete. No database or Cloudinary changes made.");
      return;
    }

    if (
      sourceUrls.size > 0 &&
      (!process.env.CLOUDINARY_CLOUD_NAME ||
        !process.env.CLOUDINARY_API_KEY ||
        !process.env.CLOUDINARY_API_SECRET)
    ) {
      throw new Error(
        "CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET are required to migrate images",
      );
    }

    const replacements = new Map<string, string>();
    if (sourceUrls.size > 0) {
      cloudinary.config({
        cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
        api_key: process.env.CLOUDINARY_API_KEY,
        api_secret: process.env.CLOUDINARY_API_SECRET,
      });

      for (const url of sourceUrls) {
        const bytes = await downloadImage(url);
        const secureUrl = await uploadImage(bytes, getCloudinaryPublicId(url));
        replacements.set(url, secureUrl);
        console.log(`Uploaded ${url} -> ${secureUrl}`);
      }
    }

    let updatedProducts = 0;
    for (const product of products) {
      let changed = false;
      const replacement = replacements.get(product.image);
      if (replacement) {
        product.image = replacement;
        changed = true;
      }

      if (product.images?.length) {
        const nextImages = product.images.map((image) => {
          const nextImage = replacements.get(image);
          if (nextImage) changed = true;
          return nextImage ?? image;
        });
        product.images = nextImages;
      }

      if (changed) {
        await product.save();
        updatedProducts++;
      }
    }

    let updatedStudioModels = 0;
    for (const model of studioModels) {
      let changed = false;
      const replacement = replacements.get(model.image);
      if (replacement) {
        model.image = replacement;
        changed = true;
      }
      if (model.pdfUrl === LEGACY_SAMPLE_PDF_URL) {
        model.pdfUrl = undefined;
        changed = true;
      }
      if (changed) {
        await model.save();
        updatedStudioModels++;
      }
    }

    console.log(
      `Migration complete: ${replacements.size} unique image(s) uploaded, ${updatedProducts} product(s) and ${updatedStudioModels} studio model(s) updated.`,
    );
  } finally {
    await mongoose.disconnect();
  }
}

migrate().catch((error: unknown) => {
  console.error("Seed image migration failed:", getErrorMessage(error));
  process.exitCode = 1;
});
