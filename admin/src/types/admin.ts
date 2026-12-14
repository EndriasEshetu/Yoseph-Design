import { Product } from "../data/products";

export type OrderStatus =
  | "pending"
  | "processed"
  | "shipped"
  | "delivered"
  | "cancelled";

export type DeliveryMethod = "delivery" | "pickup";
export type PaymentMethod =
  | "telebirr"
  | "cbe"
  | "cash_on_delivery"
  | "bank_transfer";
export type PaymentStatus = "unpaid" | "paid" | "refunded";

export interface DeliveryInfo {
  method: DeliveryMethod;
  city?: string;
  address?: string;
  notes?: string;
}

export interface OrderItem extends Product {
  quantity: number;
}

export interface CustomerInfo {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
}

export interface Order {
  id: string;
  date: string;
  status: OrderStatus;
  items: OrderItem[];
  total: number;
  customer: CustomerInfo;
  delivery?: DeliveryInfo;
  paymentMethod?: PaymentMethod;
  paymentStatus?: PaymentStatus;
  paymentReference?: string;
}

export interface AdminUser {
  id: string;
  email: string;
  role: "admin";
}

export type ContactMessageStatus = "new" | "read" | "archived";

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  phone: string;
  category: string;
  message: string;
  status: ContactMessageStatus;
  createdAt: string;
  updatedAt: string;
}
