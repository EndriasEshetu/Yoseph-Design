const CLOUDINARY_IMAGE_URL =
  /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(.*)$/;

export function cldImage(url: string, width: number): string {
  const match = url.match(CLOUDINARY_IMAGE_URL);
  if (!match) return url;

  const safeWidth = Number.isFinite(width)
    ? Math.max(1, Math.round(width))
    : 400;
  const [, uploadPath, assetPath] = match;
  const versionedPath = assetPath.match(/(?:^|\/)(v\d+\/.*)$/)?.[1];
  const deliveryPath = versionedPath ?? assetPath;

  return `${uploadPath}w_${safeWidth},c_limit,q_auto,f_auto/${deliveryPath}`;
}
