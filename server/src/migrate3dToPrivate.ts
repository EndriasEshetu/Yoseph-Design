import "dotenv/config";
import mongoose from "mongoose";
import { v2 as cloudinary } from "cloudinary";
import { connectDB } from "./db.js";
import { getRawCloudinaryAsset } from "./cloudinaryAssets.js";
import { Product } from "./models/Product.js";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

function getPrivatePublicId(publicId: string): string {
  const slash = publicId.lastIndexOf("/");
  const dot = publicId.lastIndexOf(".");
  const extensionIndex = dot > slash ? dot : publicId.length;
  return `${publicId.slice(0, extensionIndex)}-private${publicId.slice(extensionIndex)}`;
}

function isNotFoundError(error: unknown): boolean {
  if (typeof error !== "object" || error === null || !("http_code" in error)) {
    return false;
  }
  return error.http_code === 404;
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function findAuthenticatedAsset(publicId: string): Promise<any | null> {
  try {
    return await cloudinary.api.resource(publicId, {
      resource_type: "raw",
      type: "authenticated",
    });
  } catch (error) {
    if (isNotFoundError(error)) return null;
    throw error;
  }
}

async function migrate(): Promise<void> {
  const args = process.argv.slice(2);
  if (args.some((arg) => arg !== "--apply") || args.length > 1) {
    throw new Error("Usage: npm run migrate-3d-private -w server [-- --apply]");
  }
  const apply = args.includes("--apply");

  if (
    !process.env.CLOUDINARY_CLOUD_NAME ||
    !process.env.CLOUDINARY_API_KEY ||
    !process.env.CLOUDINARY_API_SECRET
  ) {
    throw new Error("CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET are required");
  }

  await connectDB();

  let migrated = 0;
  let planned = 0;
  let failed = 0;
  try {
    const products = await Product.find({ "modelFiles.0": { $exists: true } });

    for (const product of products) {
      for (const file of product.modelFiles ?? []) {
        if (!file.public_id && !file.url) {
          console.log(`Skipping ${product.id} ${file.format}: no uploaded asset`);
          continue;
        }

        try {
          const asset = file.url ? getRawCloudinaryAsset(file.url) : undefined;
          const sourcePublicId = file.public_id ?? asset?.publicId;
          if (!sourcePublicId) {
            throw new Error("Model file has no Cloudinary public ID");
          }

          if (asset?.type === "authenticated") {
            if (apply && file.public_id !== sourcePublicId) {
              file.public_id = sourcePublicId;
              await product.save();
            }
            console.log(`Already authenticated: ${product.id} ${file.format}`);
            continue;
          }

          const privatePublicId = getPrivatePublicId(sourcePublicId);
          planned++;
          console.log(
            `${apply ? "Migrating" : "Would migrate"} ${product.id} ${file.format}: ${sourcePublicId} -> ${privatePublicId}`,
          );
          if (!apply) continue;

          const existingAsset = await findAuthenticatedAsset(privatePublicId);
          const result =
            existingAsset ??
            (await cloudinary.uploader.rename(
              sourcePublicId,
              privatePublicId,
              {
                resource_type: "raw",
                type: "upload",
                to_type: "authenticated",
                overwrite: false,
                invalidate: true,
              },
            ));

          if (!result.public_id || !result.secure_url) {
            throw new Error("Cloudinary did not return the migrated asset URL and public ID");
          }

          file.public_id = result.public_id;
          file.url = result.secure_url;
          await product.save();
          migrated++;
        } catch (error) {
          failed++;
          console.error(`Failed ${product.id} ${file.format}:`, getErrorMessage(error));
        }
      }
    }
  } finally {
    await mongoose.disconnect();
  }

  console.log(
    apply
      ? `Migration complete: ${migrated} migrated, ${failed} failed.`
      : `Dry run complete: ${planned} planned, ${failed} failed.`,
  );
  if (failed > 0) process.exitCode = 1;
}

migrate().catch((error: unknown) => {
  console.error("3D model migration failed:", getErrorMessage(error));
  process.exitCode = 1;
});
