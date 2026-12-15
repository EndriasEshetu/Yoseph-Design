import React, { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X, Truck, Phone } from "lucide-react";
import { useCart } from "../context/CartContext";
import { useShop } from "../context/ShopContext";
import { toast } from "sonner";
import type { DeliveryMethod, PaymentMethod } from "../context/ShopContext";

const PAYMENT_INSTRUCTIONS: Record<PaymentMethod, string> = {
  telebirr: "Send payment to Telebirr number +251947263021.",
  cbe: "Transfer to CBE account 1000258682177.",
  cash_on_delivery: "Pay in cash when your order is delivered.",
  other_bank: "Other bank transfer is currently not available.",
};

export const CheckoutModal = ({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) => {
  const { items, total, clearCart } = useCart();
  const { createOrder } = useShop();
  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    deliveryMethod: "delivery" as DeliveryMethod,
    city: "",
    address: "",
    notes: "",
    paymentMethod: "" as PaymentMethod | "",
  });

  const handleComplete = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalizedPhone = formData.phone.trim();
    const phoneRegex = /^(09|07)\d{8}$/;

    if (!phoneRegex.test(normalizedPhone)) {
      toast.error(
        "Phone number must start with 09 or 07 and be exactly 10 digits.",
      );
      return;
    }
    if (formData.deliveryMethod === "delivery" && !formData.address.trim()) {
      toast.error("An address is required for delivery.");
      return;
    }
    if (!formData.paymentMethod) {
      toast.error("Please select a payment method.");
      return;
    }

    try {
      await createOrder({
        customerName: `${formData.firstName} ${formData.lastName}`,
        email: formData.email,
        phone: normalizedPhone,
        items: items.map((item) => ({
          id: item.id,
          quantity: item.quantity,
        })),
        delivery: {
          method: formData.deliveryMethod,
          ...(formData.deliveryMethod === "delivery"
            ? {
                city: formData.city.trim(),
                address: formData.address.trim(),
              }
            : {}),
          ...(formData.notes.trim() ? { notes: formData.notes.trim() } : {}),
        },
        paymentMethod: formData.paymentMethod,
      });

      toast.success("Order received. We will contact you shortly to confirm.");

      clearCart();
      onClose();
      setFormData({
        firstName: "",
        lastName: "",
        email: "",
        phone: "",
        deliveryMethod: "delivery",
        city: "",
        address: "",
        notes: "",
        paymentMethod: "",
      });
    } catch (error) {
      toast.error("Failed to place order. Please try again.");
    }
  };

  return (
    <Dialog.Root open={isOpen} onOpenChange={onClose}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[110]" />
        <Dialog.Content className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-2xl bg-white z-[111] shadow-2xl focus:outline-none flex flex-col md:flex-row max-h-[90vh] overflow-hidden">
          {/* Left Side: Form */}
          <div className="flex-1 p-8 overflow-y-auto">
            <div className="flex justify-between items-center mb-8">
              <Dialog.Title className="text-2xl font-light tracking-tight">
                Checkout
              </Dialog.Title>
              <Dialog.Close className="p-1 hover:bg-neutral-100 rounded-full md:hidden">
                <X size={20} />
              </Dialog.Close>
            </div>

            <form onSubmit={handleComplete} className="space-y-6">
              <div className="space-y-4">
                <h3 className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
                  Shipping Information
                </h3>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[10px] uppercase font-bold text-neutral-600">
                      First Name
                    </label>
                    <input
                      required
                      className="w-full border-b border-neutral-200 py-2 focus:border-primary outline-none text-sm"
                      placeholder="John"
                      value={formData.firstName}
                      onChange={(e) =>
                        setFormData({ ...formData, firstName: e.target.value })
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] uppercase font-bold text-neutral-600">
                      Last Name
                    </label>
                    <input
                      required
                      className="w-full border-b border-neutral-200 py-2 focus:border-primary outline-none text-sm"
                      placeholder="Doe"
                      value={formData.lastName}
                      onChange={(e) =>
                        setFormData({ ...formData, lastName: e.target.value })
                      }
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] uppercase font-bold text-neutral-600">
                    Email Address
                  </label>
                  <input
                    required
                    type="email"
                    className="w-full border-b border-neutral-200 py-2 focus:border-primary outline-none text-sm"
                    placeholder="john@example.com"
                    value={formData.email}
                    onChange={(e) =>
                      setFormData({ ...formData, email: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] uppercase font-bold text-neutral-600">
                    Phone Number
                  </label>
                  <input
                    required
                    type="tel"
                    className="w-full border-b border-neutral-200 py-2 focus:border-primary outline-none text-sm"
                    placeholder="09XXXXXXXX"
                    value={formData.phone}
                    pattern="^(09|07)\d{8}$"
                    title="Phone number must start with 09 or 07 and be exactly 10 digits"
                    onChange={(e) =>
                      setFormData({ ...formData, phone: e.target.value })
                    }
                  />
                </div>
              </div>

              <div className="space-y-4">
                <h3 className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
                  Delivery Information
                </h3>
                <div className="space-y-1">
                  <label className="text-[10px] uppercase font-bold text-neutral-600">
                    Delivery Method
                  </label>
                  <select
                    className="w-full border-b border-neutral-200 py-2 focus:border-primary outline-none text-sm bg-white"
                    value={formData.deliveryMethod}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        deliveryMethod: e.target.value as DeliveryMethod,
                      })
                    }
                  >
                    <option value="delivery">Delivery</option>
                    <option value="pickup">Pickup</option>
                  </select>
                </div>
                {formData.deliveryMethod === "delivery" && (
                  <>
                    <div className="space-y-1">
                      <label className="text-[10px] uppercase font-bold text-neutral-600">
                        City
                      </label>
                      <input
                        className="w-full border-b border-neutral-200 py-2 focus:border-primary outline-none text-sm"
                        value={formData.city}
                        onChange={(e) =>
                          setFormData({ ...formData, city: e.target.value })
                        }
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] uppercase font-bold text-neutral-600">
                        Delivery Address
                      </label>
                      <input
                        required
                        className="w-full border-b border-neutral-200 py-2 focus:border-primary outline-none text-sm"
                        value={formData.address}
                        onChange={(e) =>
                          setFormData({ ...formData, address: e.target.value })
                        }
                      />
                    </div>
                  </>
                )}
                <div className="space-y-1">
                  <label className="text-[10px] uppercase font-bold text-neutral-600">
                    Notes (optional)
                  </label>
                  <textarea
                    className="w-full border-b border-neutral-200 py-2 focus:border-primary outline-none text-sm resize-y"
                    value={formData.notes}
                    onChange={(e) =>
                      setFormData({ ...formData, notes: e.target.value })
                    }
                  />
                </div>
              </div>

              <div className="space-y-3">
                <h3 className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
                  Payment Method
                </h3>
                <select
                  required
                  className="w-full border-b border-neutral-200 py-2 focus:border-primary outline-none text-sm bg-white"
                  value={formData.paymentMethod}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      paymentMethod: e.target.value as PaymentMethod | "",
                    })
                  }
                >
                  <option value="">Select a payment method</option>
                  <option value="telebirr">Telebirr</option>
                  <option value="cbe">CBE</option>
                  <option value="cash_on_delivery">Cash on delivery</option>
                  <option value="other_bank">
                    Other bank transfer (currently unavailable)
                  </option>
                </select>
                {formData.paymentMethod && (
                  <p className="text-xs text-muted-foreground">
                    {PAYMENT_INSTRUCTIONS[formData.paymentMethod]}
                  </p>
                )}
              </div>

              <button
                type="submit"
                className="w-full bg-primary text-primary-foreground py-4 mt-8 text-xs font-bold uppercase tracking-widest hover:bg-primary-hover transition-colors"
              >
                Order Now Br {total.toLocaleString()}
              </button>
            </form>
          </div>

          {/* Right Side: Summary (Desktop Only) */}
          <div className="w-72 bg-neutral-50 p-8 hidden md:block border-l border-neutral-100">
            <div className="flex justify-between mb-8">
              <h3 className="text-sm font-bold uppercase tracking-widest">
                Order Summary
              </h3>
              <Dialog.Close className="p-1 hover:bg-neutral-200 rounded-full">
                <X size={16} />
              </Dialog.Close>
            </div>

            <div className="space-y-4 mb-8">
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground uppercase tracking-wider">
                  Subtotal
                </span>
                <span>Br {total.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground uppercase tracking-wider">
                  Shipping
                </span>
                <span className="text-primary font-bold uppercase tracking-tighter text-[10px]">
                  {formData.deliveryMethod === "pickup" ? "Pickup" : "Free"}
                </span>
              </div>
              <div className="border-t pt-4 flex justify-between font-bold">
                <span className="text-xs uppercase tracking-widest">Total</span>
                <span className="text-lg">Br {total.toLocaleString()}</span>
              </div>
            </div>

            <div className="space-y-4 pt-4">
              <div className="flex flex-col gap-3 text-muted-foreground">
                <div className="flex">
                  <Truck size={16} />
                  <span className="text-[10px] uppercase tracking-widest ml-2">
                    {formData.deliveryMethod === "pickup"
                      ? "Store Pickup"
                      : "2-Day White Glove Delivery"}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Phone size={16} />
                  <span className="text-[10px] uppercase tracking-widest text-primary font-bold">
                    +251 947 263 021
                  </span>
                </div>
              </div>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};
