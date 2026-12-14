import mongoose, { Schema, Document } from "mongoose";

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

export interface IDeliveryInfo {
  method: DeliveryMethod;
  city?: string;
  address?: string;
  notes?: string;
}

export interface IOrderItem {
  id: string;
  name: string;
  description: string;
  price: number;
  category: string;
  image: string;
  quantity: number;
}

export interface ICustomerInfo {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
}

export interface IOrder extends Document {
  orderId: string;
  date: string;
  status: OrderStatus;
  userId?: string;
  items: IOrderItem[];
  total: number;
  customer: ICustomerInfo;
  delivery?: IDeliveryInfo;
  paymentMethod?: PaymentMethod;
  paymentStatus?: PaymentStatus;
  paymentReference?: string;
}

const DeliveryInfoSchema = new Schema<IDeliveryInfo>(
  {
    method: { type: String, enum: ["delivery", "pickup"], required: true },
    city: { type: String },
    address: { type: String },
    notes: { type: String },
  },
  { _id: false },
);

const OrderItemSchema = new Schema<IOrderItem>(
  {
    id: { type: String, required: true },
    name: { type: String, required: true },
    description: { type: String },
    price: { type: Number, required: true },
    category: { type: String },
    image: { type: String },
    quantity: { type: Number, required: true },
  },
  { _id: false },
);

const CustomerInfoSchema = new Schema<ICustomerInfo>(
  {
    firstName: { type: String, required: true },
    lastName: { type: String, required: true },
    email: { type: String, required: true },
    phone: { type: String, required: true },
  },
  { _id: false },
);

const OrderSchema = new Schema<IOrder>(
  {
    orderId: { type: String, required: true, unique: true },
    date: { type: String, required: true },
    status: {
      type: String,
      enum: ["pending", "processed", "shipped", "delivered", "cancelled"],
      default: "pending",
    },
    userId: { type: String },
    items: { type: [OrderItemSchema], required: true },
    total: { type: Number, required: true },
    customer: { type: CustomerInfoSchema, required: true },
    delivery: { type: DeliveryInfoSchema },
    paymentMethod: {
      type: String,
      enum: ["telebirr", "cbe", "cash_on_delivery", "bank_transfer"],
    },
    paymentStatus: {
      type: String,
      enum: ["unpaid", "paid", "refunded"],
      default: "unpaid",
    },
    paymentReference: { type: String },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform(_doc: any, ret: any) {
        ret.id = ret.orderId;
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  },
);

OrderSchema.index({ userId: 1 });
OrderSchema.index({ status: 1, createdAt: -1 });
OrderSchema.index({ createdAt: -1 });

export const Order = mongoose.model<IOrder>("Order", OrderSchema);
