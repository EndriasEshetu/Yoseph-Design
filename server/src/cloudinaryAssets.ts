export function getRawCloudinaryAsset(url: string): {
  publicId: string;
  type: "upload" | "authenticated";
} {
  const parsedUrl = new URL(url);
  const match = parsedUrl.pathname.match(
    /\/raw\/(upload|authenticated)\/(?:v\d+\/)?(.+)$/,
  );

  if (!match) {
    throw new Error("URL is not a supported Cloudinary raw asset URL");
  }

  const type = match[1];
  if (type !== "upload" && type !== "authenticated") {
    throw new Error("URL is not a supported Cloudinary raw asset URL");
  }

  return {
    type,
    publicId: decodeURIComponent(match[2]),
  };
}
