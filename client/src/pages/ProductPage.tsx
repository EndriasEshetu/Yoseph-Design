import {
  Navigate,
  useLocation,
  useNavigate,
  useParams,
} from "react-router-dom";
import { ProductDetail } from "../components/ProductDetail";
import { JsonLd } from "../components/JsonLd";
import { useShop } from "../context/ShopContext";
import { cldImage } from "../lib/cloudinaryImages";
import {
  getCanonicalSiteUrl,
  useDocumentMetadata,
} from "../hooks/useDocumentMetadata";
import { SITE_NAME } from "../config/site";

export const ProductPage = () => {
  const { id = "" } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { products, loading } = useShop();
  const product = products.find((item) => item.id === id);
  const description =
    product?.description ||
    `Explore architectural furniture and bespoke interior pieces by ${SITE_NAME}.`;
  const canonicalPath = product
    ? `/product/${encodeURIComponent(product.id)}`
    : `/product/${encodeURIComponent(id)}`;
  const returnTo =
    (location.state as { returnTo?: string } | null)?.returnTo || "/";

  useDocumentMetadata(
    product ? `${product.name} | ${SITE_NAME}` : `Product | ${SITE_NAME}`,
    description,
    canonicalPath,
  );

  if (loading) {
    return (
      <div className="container mx-auto px-4 py-16 text-center text-muted-foreground">
        Loading product…
      </div>
    );
  }
  if (!product) return <Navigate to="/" replace />;

  const productUrl = new URL(canonicalPath, `${getCanonicalSiteUrl()}/`).toString();
  const image = cldImage(product.image, 1200);
  const absoluteImage = /^https?:\/\//i.test(image)
    ? image
    : new URL(image, `${getCanonicalSiteUrl()}/`).toString();

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Product",
          name: product.name,
          description: product.description,
          image: [absoluteImage],
          sku: product.id,
          category: product.category,
          brand: {
            "@type": "Brand",
            name: SITE_NAME,
          },
          offers: {
            "@type": "Offer",
            url: productUrl,
            priceCurrency: "ETB",
            price: product.price,
            availability: "https://schema.org/InStock",
          },
        }}
      />
      <ProductDetail
        product={product}
        isOpen
        onClose={() => navigate(returnTo, { replace: true })}
      />
    </>
  );
};
