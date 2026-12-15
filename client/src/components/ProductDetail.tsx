import * as Dialog from "@radix-ui/react-dialog";
import { X, ShoppingBag, Minus, Plus, Share2, Loader2 } from "lucide-react";
import { SiTiktok } from "react-icons/si";
import {
  FaInstagram,
  FaWhatsapp,
  FaFacebookF,
  FaLinkedinIn,
  FaTelegramPlane,
} from "react-icons/fa";
import { Product } from "../data/products";
import { useCart } from "../context/CartContext";
import {
  shareProductImageAndLink,
  downloadImageAndCopyProductLink,
  getSocialShareUrl,
  type SocialSharePlatform,
} from "../lib/productShare";
import { toast } from "sonner";
import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { cldImage } from "../lib/cloudinaryImages";

interface ProductDetailProps {
  product: Product | null;
  isOpen: boolean;
  onClose: () => void;
}

export const ProductDetail = ({
  product,
  isOpen,
  onClose,
}: ProductDetailProps) => {
  const { addItem } = useCart();
  const [quantity, setQuantity] = useState(1);
  // Main image first, then additional images; main section shows selected, thumbnails show all
  const allImages = product ? [product.image, ...(product.images ?? [])] : [];
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [isSharing, setIsSharing] = useState(false);
  const mainImage = allImages[selectedImageIndex] ?? allImages[0] ?? "";
  const mainImageSrc = cldImage(mainImage, 1200);
  const mainImageSrcSet =
    mainImageSrc === mainImage
      ? undefined
      : `${cldImage(mainImage, 800)} 800w, ${mainImageSrc} 1200w`;

  useEffect(() => {
    setSelectedImageIndex(0);
    setQuantity(1);
    setIsSharing(false);
  }, [product?.id]);

  if (!product) return null;

  const handleAddToCart = () => {
    for (let i = 0; i < quantity; i++) {
      addItem(product);
    }
    toast.success(`${quantity} × ${product.name} added to cart`);
    setQuantity(1);
    onClose();
  };

  const incrementQuantity = () => setQuantity((prev) => Math.min(prev + 1, 10));
  const decrementQuantity = () => setQuantity((prev) => Math.max(prev - 1, 1));

  const shareLinks: readonly {
    type: SocialSharePlatform;
    name: string;
    icon: typeof SiTiktok;
    actionLabel: string;
  }[] = [
    {
      type: "tiktok",
      name: "TikTok",
      icon: SiTiktok,
      actionLabel: "Download image & copy link for TikTok",
    },
    {
      type: "instagram",
      name: "Instagram",
      icon: FaInstagram,
      actionLabel: "Download image & copy link for Instagram",
    },
    {
      type: "whatsapp",
      name: "WhatsApp",
      icon: FaWhatsapp,
      actionLabel: "Share on WhatsApp",
    },
    {
      type: "facebook",
      name: "Facebook",
      icon: FaFacebookF,
      actionLabel: "Share on Facebook",
    },
    {
      type: "linkedin",
      name: "LinkedIn",
      icon: FaLinkedinIn,
      actionLabel: "Share on LinkedIn",
    },
    {
      type: "telegram",
      name: "Telegram",
      icon: FaTelegramPlane,
      actionLabel: "Share on Telegram",
    },
  ];

  const handleNativeImageShare = async () => {
    if (isSharing) return;
    setIsSharing(true);

    try {
      const outcome = await shareProductImageAndLink(
        product,
        mainImage || product.image,
      );

      if (outcome.status === "shared" || outcome.status === "cancelled") {
        return;
      }

      const { imageDownloaded, linkCopied, reason } = outcome;

      if (reason === "cors") {
        if (linkCopied) {
          toast.info("Product link copied to clipboard", {
            description:
              "Image host restrictions prevented automatic attachment. You can share the copied link or save the image manually.",
          });
        } else {
          toast.error("Could not attach product image", {
            description:
              "Image host restrictions blocked automatic access. Please copy the link from your browser.",
          });
        }
        return;
      }

      if (reason === "network") {
        toast.error("Network error while loading product image", {
          description: linkCopied
            ? "The product link was copied to your clipboard so you can still share it."
            : "Please check your internet connection and try again.",
        });
        return;
      }

      if (reason === "missing-image") {
        if (linkCopied) {
          toast.info("Product link copied to clipboard", {
            description: "No product image was available to attach.",
          });
        } else {
          toast.error("Product image is unavailable to share.");
        }
        return;
      }

      if (imageDownloaded && linkCopied) {
        toast.success("Product image downloaded & link copied", {
          description:
            "Attach the downloaded image and paste the copied link in your preferred app.",
        });
      } else if (imageDownloaded) {
        toast.info("Product image downloaded", {
          description:
            "Could not access clipboard automatically. Please copy the product URL from your browser.",
        });
      } else if (linkCopied) {
        toast.info("Product link copied to clipboard", {
          description:
            "Direct image sharing is unavailable on this browser. You can share the copied link directly.",
        });
      } else {
        toast.error("Image sharing is unavailable on this browser", {
          description:
            "Please copy the product URL from the address bar to share.",
        });
      }
    } finally {
      setIsSharing(false);
    }
  };

  const handleShare = async (type: SocialSharePlatform) => {
    if (type === "instagram" || type === "tiktok") {
      if (isSharing) return;
      setIsSharing(true);
      const label = type === "instagram" ? "Instagram" : "TikTok";

      try {
        const { imageDownloaded, linkCopied } =
          await downloadImageAndCopyProductLink(
            product,
            mainImage || product.image,
          );

        if (imageDownloaded && linkCopied) {
          toast.info(`${label} does not support direct web link sharing`, {
            description: `Product image downloaded and link copied! Open ${label} to post the image and paste the link.`,
          });
        } else if (linkCopied) {
          toast.info(`${label} does not support direct web link sharing`, {
            description: `Product link copied! Save the product image manually and paste the link in ${label}.`,
          });
        } else {
          toast.error(`Could not prepare product share for ${label}`, {
            description: `Save the product image and copy the link from your browser to post on ${label}.`,
          });
        }
      } finally {
        setIsSharing(false);
      }
      return;
    }

    const targetUrl = getSocialShareUrl(type, product);
    if (!targetUrl) return;

    window.open(targetUrl, "_blank", "noopener,noreferrer");
  };

  return (
    <Dialog.Root
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) {
          setQuantity(1);
          setSelectedImageIndex(0);
          onClose();
        }
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[120]" />
        <AnimatePresence>
          {isOpen && (
            <Dialog.Content asChild forceMount>
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 20 }}
                transition={{ duration: 0.2 }}
                className="fixed inset-3 sm:inset-auto sm:left-1/2 sm:top-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2 sm:w-[calc(100%-2rem)] sm:max-w-md md:max-w-2xl lg:max-w-4xl sm:max-h-[85vh] bg-white z-[121] shadow-2xl focus:outline-none rounded-xl overflow-hidden"
              >
                {/* Mobile Close Button - Fixed at top */}
                <button
                  onClick={onClose}
                  className="absolute top-3 right-3 z-10 p-2 bg-white/90 backdrop-blur-sm rounded-full shadow-lg md:hidden"
                >
                  <X size={20} />
                </button>

                <div className="flex flex-col md:flex-row h-full sm:h-auto sm:max-h-[85vh]">
                  {/* Image Section */}
                  <div className="relative w-full md:flex-1 h-44 sm:h-52 md:h-auto md:min-h-[420px] lg:min-h-[500px] bg-neutral-100 shrink-0">
                    <img
                      src={mainImageSrc}
                      srcSet={mainImageSrcSet}
                      sizes="(max-width: 768px) 100vw, 50vw"
                      alt={product.name}
                      width={1200}
                      height={1500}
                      className="w-full h-full object-cover"
                    />
                    {/* Category Badge on Image - Mobile */}
                    <span className="absolute bottom-3 left-3 px-3 py-1 bg-white/90 backdrop-blur-sm text-[10px] font-bold uppercase tracking-widest rounded-full md:hidden">
                      {product.category}
                    </span>
                  </div>

                  {/* Content Section */}
                  <div className="flex-1 flex flex-col overflow-y-auto">
                    <div className="p-4 sm:p-5 md:p-8 lg:p-10 flex flex-col h-full">
                      {/* Header */}
                      <div className="flex justify-between items-start mb-3 sm:mb-4 md:mb-6">
                        <div>
                          <span className="hidden md:block text-[10px] font-bold uppercase tracking-[0.3em] text-muted-foreground mb-1">
                            {product.category}
                          </span>
                          <h2 className="text-lg sm:text-xl md:text-2xl font-semibold tracking-tight">
                            {product.name}
                          </h2>
                          <p className="text-lg sm:text-xl md:text-2xl font-light mt-0.5">
                            Br {product.price.toLocaleString()}
                          </p>
                        </div>
                        {/* Desktop Close Button */}
                        <Dialog.Close className="hidden md:flex p-2 hover:bg-neutral-100 rounded-full transition-colors">
                          <X size={20} />
                        </Dialog.Close>
                      </div>

                      {/* Description */}
                      <p className="text-xs sm:text-sm md:text-base text-neutral-600 leading-relaxed mb-4 md:mb-6">
                        {product.description}
                      </p>

                      {/* Main image + Additional images thumbnails */}
                      <div className="mb-4 md:mb-6">
                        <p className="text-[10px] sm:text-xs font-semibold uppercase tracking-wider mb-2 sm:mb-3">
                          Additional images
                        </p>
                        <div className="flex gap-1.5 sm:gap-2 flex-wrap">
                          {allImages.map((img, index) => (
                            <button
                              key={index}
                              type="button"
                              onClick={() => setSelectedImageIndex(index)}
                              className={`w-11 h-11 sm:w-14 sm:h-14 rounded-lg overflow-hidden border-2 shrink-0 transition-all ${
                                selectedImageIndex === index
                                  ? "border-primary ring-2 ring-primary-border"
                                  : "border-neutral-200 hover:border-neutral-300"
                              }`}
                            >
                              <img
                                src={cldImage(img, 400)}
                                alt={
                                  index === 0
                                    ? product.name
                                    : `${product.name} view ${index}`
                                }
                                width={400}
                                height={400}
                                loading="lazy"
                                decoding="async"
                                className="w-full h-full object-cover"
                              />
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Quantity Selector */}
                      <div className="mb-4 md:mb-6">
                        <p className="text-[10px] sm:text-xs font-semibold uppercase tracking-wider mb-2 sm:mb-3">
                          Quantity
                        </p>
                        <div className="inline-flex items-center border border-neutral-200 rounded-lg">
                          <button
                            onClick={decrementQuantity}
                            className="p-3 hover:bg-neutral-100 transition-colors disabled:opacity-50"
                            disabled={quantity <= 1}
                          >
                            <Minus size={16} />
                          </button>
                          <span className="w-12 text-center font-medium">
                            {quantity}
                          </span>
                          <button
                            onClick={incrementQuantity}
                            className="p-3 hover:bg-neutral-100 transition-colors disabled:opacity-50"
                            disabled={quantity >= 10}
                          >
                            <Plus size={16} />
                          </button>
                        </div>
                      </div>

                      {/* Spacer */}
                      <div className="flex-1 min-h-4" />

                      {/* Add to Cart Button */}
                      <button
                        onClick={handleAddToCart}
                        className="w-full bg-primary text-primary-foreground py-3 md:py-4 text-xs sm:text-sm font-semibold uppercase tracking-wider hover:bg-primary-hover transition-all flex items-center justify-center gap-2 sm:gap-3 rounded-lg shadow-lg hover:shadow-xl"
                      >
                        <ShoppingBag size={16} className="sm:hidden" />
                        <ShoppingBag size={18} className="hidden sm:block" />
                        Add to Bag — Br{" "}
                        {(product.price * quantity).toLocaleString()}
                      </button>

                      {/* Share with friends */}
                      <div className="my-4 pt-4 md:mt-6 md:pt-6 border-t border-neutral-100">
                        <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2 sm:mb-3">
                          Share with friends
                        </p>
                        <button
                          type="button"
                          onClick={handleNativeImageShare}
                          disabled={isSharing}
                          aria-label={`Share ${product.name} image and link`}
                          className="w-full mb-3 px-4 py-2.5 rounded-lg border border-neutral-200 bg-neutral-50 hover:bg-primary hover:border-primary hover:text-primary-foreground text-foreground text-xs font-semibold uppercase tracking-wider transition-all flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
                        >
                          {isSharing ? (
                            <Loader2 size={15} className="animate-spin" />
                          ) : (
                            <Share2 size={15} />
                          )}
                          <span>
                            {isSharing
                              ? "Preparing share..."
                              : "Share Product Image & Link"}
                          </span>
                        </button>
                        <div className="flex flex-wrap gap-1.5 sm:gap-2 mb-3 sm:mb-4">
                          {shareLinks.map((social) => (
                            <button
                              key={social.type}
                              type="button"
                              disabled={isSharing}
                              onClick={() => handleShare(social.type)}
                              aria-label={social.actionLabel}
                              title={social.actionLabel}
                              className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-neutral-100 text-neutral-600 flex items-center justify-center hover:bg-primary hover:text-primary-foreground transition-colors disabled:opacity-60 cursor-pointer"
                            >
                              <social.icon size={14} className="sm:hidden" />
                              <social.icon
                                size={18}
                                className="hidden sm:block"
                              />
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            </Dialog.Content>
          )}
        </AnimatePresence>
      </Dialog.Portal>
    </Dialog.Root>
  );
};
