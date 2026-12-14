import "dotenv/config";
import crypto from "crypto";
import dns from "dns/promises";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import multer from "multer";
import mongoose from "mongoose";
import { Resend } from "resend";
import { z } from "zod";
import { v2 as cloudinary } from "cloudinary";
import { connectDB } from "./db.js";
import {
  getProducts,
  getProductById,
  addProduct,
  updateProduct,
  deleteProduct,
  getOrders,
  createOrder,
  updateOrderStatus,
  updateOrderPayment,
  getStudioModels,
  getStudioModelById,
  addStudioModel,
  updateStudioModel,
  deleteStudioModel,
  createContactMessage,
  getContactMessages,
  updateContactMessageStatus,
  deleteContactMessage,
  type ProductDoc,
  type OrderDoc,
  type OrderStatus,
  type StudioModelDoc,
  type ContactMessageStatus,
  subscribeNewsletter,
  getNewsletterSubscribers,
  getDashboardStats,
  deleteNewsletterSubscriber,
  deleteNewsletterSubscribersByIds,
} from "./store.js";
import {
  AdminSettings,
  hashPassword,
  verifyPassword,
} from "./models/AdminSettings.js";
import { ClientUser } from "./models/ClientUser.js";
import { Order } from "./models/Order.js";
import { Product } from "./models/Product.js";
import { ClientModelAccess } from "./models/ClientModelAccess.js";
import { getRawCloudinaryAsset } from "./cloudinaryAssets.js";

const app = express();
const PORT = process.env.PORT ?? 4000;

app.disable("x-powered-by");
if (process.env.NODE_ENV === "production") {
  app.set("trust proxy", 1);
}

app.use(helmet());

const devOrigins =
  process.env.NODE_ENV !== "production"
    ? [
        "http://localhost:3000",
        "http://localhost:3001",
        "http://localhost:5173",
        "http://localhost:5174",
      ]
    : [];

const envOrigins = (process.env.ALLOWED_ORIGINS ?? "")
  .split(",")
  .map((o) => o.trim().replace(/\/+$/, ""))
  .filter(Boolean);

const allowedOrigins = new Set<string>([...envOrigins, ...devOrigins]);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) {
        return callback(null, true);
      }
      const normalizedOrigin = origin.trim().replace(/\/+$/, "");
      return callback(null, allowedOrigins.has(normalizedOrigin));
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  }),
);
app.use(express.json({ limit: "100kb" }));

function createLimiter(windowMs: number, max: number) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      res
        .status(429)
        .json({ error: "Too many requests, please try again later." });
    },
  });
}

const apiLimiter = createLimiter(15 * 60 * 1000, 300);
const adminLoginLimiter = createLimiter(15 * 60 * 1000, 10);
const clientLoginLimiter = createLimiter(15 * 60 * 1000, 10);
const registerLimiter = createLimiter(60 * 60 * 1000, 5);
const contactLimiter = createLimiter(60 * 60 * 1000, 5);
const newsletterLimiter = createLimiter(60 * 60 * 1000, 5);
const orderLimiter = createLimiter(60 * 60 * 1000, 20);

app.use("/api", apiLimiter);

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, uptime: process.uptime() });
});

function createBadRequestError(message: string): Error & { status: number } {
  return Object.assign(new Error(message), { status: 400 });
}

// Cloudinary configuration
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

// Multer configuration for memory storage
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (
    _req: express.Request,
    file: Express.Multer.File,
    cb: multer.FileFilterCallback,
  ) => {
    if (file.mimetype.startsWith("image/")) {
      cb(null, true);
    } else {
      cb(createBadRequestError("Only image files are allowed"));
    }
  },
});

const pdfUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 },
  fileFilter: (
    _req: express.Request,
    file: Express.Multer.File,
    cb: multer.FileFilterCallback,
  ) => {
    if (file.mimetype === "application/pdf") {
      cb(null, true);
    } else {
      cb(createBadRequestError("Only PDF files are allowed"));
    }
  },
});

const MODEL_FILE_EXTENSIONS: Record<string, string[]> = {
  RVT: [".rvt"],
  FBX: [".fbx"],
  OBJ: [".obj"],
  SKP: [".skp"],
  "3DS": [".3ds"],
  DWG: [".dwg"],
};

const modelUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 100 * 1024 * 1024 },
  fileFilter: (
    req: express.Request,
    file: Express.Multer.File,
    cb: multer.FileFilterCallback,
  ) => {
    const format = String(req.params.format ?? "")
      .trim()
      .toUpperCase();
    const allowedExts = MODEL_FILE_EXTENSIONS[format];

    if (!allowedExts) {
      cb(createBadRequestError("Unsupported model format"));
      return;
    }

    const lower = file.originalname.toLowerCase();
    const isAllowed = allowedExts.some((ext) => lower.endsWith(ext));
    if (!isAllowed) {
      cb(
        createBadRequestError(
          `Invalid file extension for ${format}. Expected ${allowedExts.join(
            ", ",
          )}`,
        ),
      );
      return;
    }

    cb(null, true);
  },
});

// Admin auth — credentials stored in MongoDB (created via `npm run create-admin -w server`)
const ADMIN_TOKEN_TTL_MS = 1000 * 60 * 60 * 8; // 8 hours
const rawAdminTokenSecret = process.env.ADMIN_TOKEN_SECRET ?? "";
if (
  process.env.NODE_ENV === "production" &&
  rawAdminTokenSecret.length < 32
) {
  console.error(
    "ADMIN_TOKEN_SECRET must be set and at least 32 characters in production.",
  );
  process.exit(1);
}
const ADMIN_TOKEN_SECRET =
  rawAdminTokenSecret || "dev-only-admin-token-secret-change-me";
const CLIENT_TOKEN_SECRET =
  process.env.CLIENT_TOKEN_SECRET ?? "fallback-client-secret-change-me";

type AdminAuthPayload = {
  role: "admin";
  sub: string;
  iat: number;
  exp: number;
  pwv: string;
};

type AdminRequest = express.Request & {
  adminUser?: { id: string; email: string };
};

function getPasswordVersion(passwordSalt: string): string {
  return crypto.createHash("sha256").update(passwordSalt).digest("hex");
}

function createAdminToken(admin: {
  id: string;
  passwordSalt: string;
}): string {
  const iat = Date.now();
  const payload: AdminAuthPayload = {
    role: "admin",
    sub: admin.id,
    iat,
    exp: iat + ADMIN_TOKEN_TTL_MS,
    pwv: getPasswordVersion(admin.passwordSalt),
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString(
    "base64url",
  );
  const signature = crypto
    .createHmac("sha256", ADMIN_TOKEN_SECRET)
    .update(encodedPayload)
    .digest("hex");
  return `admin-${encodedPayload}.${signature}`;
}

type ClientAuthPayload = {
  userId: string;
  email: string;
  exp: number;
};

type ClientRequest = express.Request & {
  clientUser?: { id: string; email: string };
};

function safeJsonParse<T>(value: string): T | null {
  try {
    return JSON.parse(value) as T;
  } catch {
    return null;
  }
}

function createClientToken(userId: string, email: string): string {
  const payload: ClientAuthPayload = {
    userId,
    email,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 30,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString(
    "base64url",
  );
  const signature = crypto
    .createHmac("sha256", CLIENT_TOKEN_SECRET)
    .update(encodedPayload)
    .digest("hex");
  return `client-${encodedPayload}.${signature}`;
}

function verifyClientToken(token: string): ClientAuthPayload | null {
  if (!token || !token.startsWith("client-")) return null;
  const raw = token.slice("client-".length);
  const dot = raw.lastIndexOf(".");
  if (dot <= 0) return null;

  const encodedPayload = raw.slice(0, dot);
  const signature = raw.slice(dot + 1);

  const expected = crypto
    .createHmac("sha256", CLIENT_TOKEN_SECRET)
    .update(encodedPayload)
    .digest("hex");

  if (signature.length !== expected.length) return null;
  try {
    const sigBuf = Buffer.from(signature, "hex");
    const expectedBuf = Buffer.from(expected, "hex");
    if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;
  } catch {
    return null;
  }

  const decoded = Buffer.from(encodedPayload, "base64url").toString("utf8");
  const payload = safeJsonParse<ClientAuthPayload>(decoded);
  if (!payload?.userId || !payload?.email || !payload?.exp) return null;
  if (payload.exp < Date.now()) return null;
  return payload;
}

function verifyAdminToken(token: string): AdminAuthPayload | null {
  if (!token || !token.startsWith("admin-")) return null;
  const raw = token.slice("admin-".length);
  const dot = raw.lastIndexOf(".");
  if (dot <= 0) return null;

  const encodedPayload = raw.slice(0, dot);
  const signature = raw.slice(dot + 1);

  const expected = crypto
    .createHmac("sha256", ADMIN_TOKEN_SECRET)
    .update(encodedPayload)
    .digest("hex");

  if (signature.length !== expected.length) return null;
  try {
    const sigBuf = Buffer.from(signature, "hex");
    const expectedBuf = Buffer.from(expected, "hex");
    if (
      sigBuf.length !== expectedBuf.length ||
      !crypto.timingSafeEqual(sigBuf, expectedBuf)
    ) {
      return null;
    }
  } catch {
    return null;
  }

  const decoded = Buffer.from(encodedPayload, "base64url").toString("utf8");
  const payload = safeJsonParse<AdminAuthPayload>(decoded);
  if (
    !payload ||
    payload.role !== "admin" ||
    typeof payload.sub !== "string" ||
    !payload.sub ||
    typeof payload.iat !== "number" ||
    typeof payload.exp !== "number" ||
    typeof payload.pwv !== "string" ||
    !payload.pwv
  ) {
    return null;
  }
  if (payload.exp <= Date.now()) return null;
  return payload;
}

app.post("/api/auth/login", adminLoginLimiter, async (req, res, next) => {
  try {
    const { email, password } = req.body ?? {};
    if (typeof email !== "string" || typeof password !== "string") {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    const admin = await AdminSettings.findOne();
    if (
      !admin ||
      email.trim().toLowerCase() !== admin.email ||
      !verifyPassword(password, admin.passwordHash, admin.passwordSalt)
    ) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    const token = createAdminToken({
      id: String(admin._id),
      passwordSalt: admin.passwordSalt,
    });
    return res.json({
      token,
      user: { id: admin.id, email: admin.email, role: "admin" },
    });
  } catch (err) {
    next(err);
  }
});

async function requireAdmin(
  req: AdminRequest,
  res: express.Response,
  next: express.NextFunction,
) {
  try {
    const token = req.headers.authorization?.replace(/^Bearer\s+/i, "").trim();
    if (!token) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const payload = verifyAdminToken(token);
    if (!payload || !mongoose.isValidObjectId(payload.sub)) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const admin = await AdminSettings.findById(payload.sub);
    if (!admin) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const expectedPwv = getPasswordVersion(admin.passwordSalt);
    const pwvBuf = Buffer.from(payload.pwv, "utf8");
    const expectedPwvBuf = Buffer.from(expectedPwv, "utf8");
    if (
      pwvBuf.length !== expectedPwvBuf.length ||
      !crypto.timingSafeEqual(pwvBuf, expectedPwvBuf)
    ) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    req.adminUser = { id: String(admin._id), email: admin.email };
    next();
  } catch (err) {
    return next(err);
  }
}

async function sendProductAnnouncement(email: string, product: ProductDoc) {
  const apiKey = process.env.RESEND_API_KEY;
  const from =
    process.env.RESEND_FROM_EMAIL ??
    process.env.RESEND_FROM ??
    "Yoseph Design <onboarding@resend.dev>";

  if (!apiKey) {
    console.warn(
      "Resend is not configured. Skipping product announcement email to",
      email,
    );
    return;
  }

  const resend = new Resend(apiKey);

  const productUrl = `${process.env.CLIENT_URL ?? "http://localhost:3000"}/?product=${encodeURIComponent(product.id)}`;

  const { error } = await resend.emails.send({
    from,
    to: email,
    subject: `New product added: ${product.name}`,
    text: `A new product is now available: ${product.name}\n\n${product.description}\n\nView it here: ${productUrl}`,
    html: `
      <div style="font-family:Arial,sans-serif;line-height:1.6;color:#111">
        <h2 style="margin:0 0 12px">New product added</h2>
        <p style="margin:0 0 12px"><strong>${product.name}</strong></p>
        <p style="margin:0 0 16px">${product.description}</p>
        <p style="margin:0 0 16px"><a href="${productUrl}" style="display:inline-block;padding:10px 16px;background:#d97706;color:#fff;text-decoration:none;border-radius:8px">View product</a></p>
      </div>
    `,
  });

  if (error) {
    throw new Error(error.message);
  }
}

function escapeHtml(value: string | number): string {
  const replacements: Record<string, string> = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  };
  return String(value).replace(/[&<>"']/g, (character) => replacements[character]);
}

async function sendOrderEmails(order: OrderDoc): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.warn("RESEND_API_KEY is not set. Skipping order emails for", order.id);
    return;
  }

  const from = process.env.RESEND_FROM_EMAIL;
  if (!from) {
    console.warn(
      "RESEND_FROM_EMAIL is not set. Skipping order emails for",
      order.id,
    );
    return;
  }

  const resend = new Resend(apiKey);
  const customerName =
    `${order.customer.firstName} ${order.customer.lastName}`.trim();
  const itemsText = order.items
    .map(
      (item) =>
        `- ${item.name} — quantity ${item.quantity} — Br ${item.price}`,
    )
    .join("\n");
  const itemsHtml = order.items
    .map(
      (item) => `
        <tr>
          <td style="padding:8px;border-bottom:1px solid #eee">${escapeHtml(item.name)}</td>
          <td style="padding:8px;border-bottom:1px solid #eee">${escapeHtml(item.quantity)}</td>
          <td style="padding:8px;border-bottom:1px solid #eee">Br ${escapeHtml(item.price)}</td>
        </tr>`,
    )
    .join("");
  const detailsText = [
    `Order ID: ${order.id}`,
    "Status: pending",
    "Items:",
    itemsText,
    `Total: Br ${order.total}`,
  ].join("\n");
  const detailsHtml = `
    <h2 style="margin:0 0 16px">Order ${escapeHtml(order.id)}</h2>
    <p><strong>Status:</strong> pending</p>
    <table style="width:100%;border-collapse:collapse;text-align:left">
      <thead>
        <tr>
          <th style="padding:8px;border-bottom:1px solid #ddd">Item</th>
          <th style="padding:8px;border-bottom:1px solid #ddd">Quantity</th>
          <th style="padding:8px;border-bottom:1px solid #ddd">Price</th>
        </tr>
      </thead>
      <tbody>${itemsHtml}</tbody>
    </table>
    <p><strong>Total:</strong> Br ${escapeHtml(order.total)}</p>`;

  const send = async (
    to: string,
    subject: string,
    text: string,
    html: string,
    label: string,
  ) => {
    try {
      const { error } = await resend.emails.send({ from, to, subject, text, html });
      if (error) throw new Error(error.message);
    } catch (error) {
      console.error(`Failed to send ${label} for order ${order.id}:`, error);
    }
  };

  const customerHtml = `
    <div style="font-family:Arial,sans-serif;line-height:1.6;color:#111">
      <p>Hello ${escapeHtml(customerName)},</p>
      ${detailsHtml}
      <p>We will contact you on your phone to confirm payment and delivery.</p>
    </div>`;
  const sends = [
    send(
      order.customer.email,
      `Order ${order.id} received`,
      `Hello ${customerName},\n\n${detailsText}\n\nWe will contact you on your phone to confirm payment and delivery.`,
      customerHtml,
      "customer confirmation email",
    ),
  ];

  const ownerEmail = process.env.ORDER_NOTIFY_EMAIL?.trim();
  if (ownerEmail) {
    const ownerHtml = `
      <div style="font-family:Arial,sans-serif;line-height:1.6;color:#111">
        <h2 style="margin:0 0 16px">New order received</h2>
        <p><strong>Customer:</strong> ${escapeHtml(customerName)}</p>
        <p><strong>Email:</strong> ${escapeHtml(order.customer.email)}</p>
        <p><strong>Phone:</strong> ${escapeHtml(order.customer.phone)}</p>
        ${detailsHtml}
      </div>`;
    sends.push(
      send(
        ownerEmail,
        `New order ${order.id}`,
        `New order received\nCustomer: ${customerName}\nEmail: ${order.customer.email}\nPhone: ${order.customer.phone}\n\n${detailsText}`,
        ownerHtml,
        "shop owner notification",
      ),
    );
  } else {
    console.warn(
      "ORDER_NOTIFY_EMAIL is not set. Skipping owner notification for",
      order.id,
    );
  }

  await Promise.all(sends);
}

async function notifySubscribersAboutProduct(product: ProductDoc) {
  try {
    const subscribers = await getNewsletterSubscribers();
    if (subscribers.length === 0) return;

    const batchSize = 25;
    for (let i = 0; i < subscribers.length; i += batchSize) {
      const batch = subscribers.slice(i, i + batchSize);
      await Promise.allSettled(
        batch.map((subscriber) =>
          sendProductAnnouncement(subscriber.email, product),
        ),
      );
    }
  } catch (error) {
    console.error("Failed to notify subscribers about new product:", error);
  }
}

async function hasConfirmedPurchase(
  userId: string,
  productId: string,
): Promise<boolean> {
  const paidOrder = await Order.findOne({
    userId,
    status: { $in: ["processed", "shipped", "delivered"] },
    "items.id": productId,
  });
  return !!paidOrder;
}

function requireClient(
  req: ClientRequest,
  res: express.Response,
  next: express.NextFunction,
) {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, "").trim();
  if (!token) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const payload = verifyClientToken(token);
  if (!payload) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  req.clientUser = { id: payload.userId, email: payload.email };
  next();
}

app.post("/api/client/auth/register", registerLimiter, async (req, res, next) => {
  try {
    const { email, password } = req.body ?? {};
    if (typeof email !== "string" || typeof password !== "string") {
      return res.status(400).json({ error: "Email and password are required" });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(normalizedEmail)) {
      return res.status(400).json({ error: "Invalid email format" });
    }
    if (password.length < 6) {
      return res
        .status(400)
        .json({ error: "Password must be at least 6 characters" });
    }

    const exists = await ClientUser.findOne({ email: normalizedEmail });
    if (exists) {
      return res.status(409).json({ error: "Email is already registered" });
    }

    const { hash, salt } = hashPassword(password);
    const user = await ClientUser.create({
      email: normalizedEmail,
      passwordHash: hash,
      passwordSalt: salt,
    });

    const token = createClientToken(String(user.id), user.email);
    return res.status(201).json({
      token,
      user: { id: String(user.id), email: user.email, role: "client" },
    });
  } catch (err) {
    next(err);
  }
});

app.post("/api/client/auth/login", clientLoginLimiter, async (req, res, next) => {
  try {
    const { email, password } = req.body ?? {};
    if (typeof email !== "string" || typeof password !== "string") {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await ClientUser.findOne({ email: normalizedEmail });
    if (
      !user ||
      !verifyPassword(password, user.passwordHash, user.passwordSalt)
    ) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    const token = createClientToken(String(user.id), user.email);
    return res.json({
      token,
      user: { id: String(user.id), email: user.email, role: "client" },
    });
  } catch (err) {
    next(err);
  }
});

app.get(
  "/api/client/auth/me",
  requireClient,
  async (req: ClientRequest, res, next) => {
    try {
      const clientUser = req.clientUser;
      if (!clientUser) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const user = await ClientUser.findById(clientUser.id);
      if (!user) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      res.json({
        user: { id: String(user.id), email: user.email, role: "client" },
      });
    } catch (err) {
      next(err);
    }
  },
);

// --- Settings endpoints (admin only) ---

app.get("/api/settings/profile", requireAdmin, async (_req, res, next) => {
  try {
    const admin = await AdminSettings.findOne();
    if (!admin) {
      return res.status(401).json({ error: "Unauthorized" });
    }
    res.json({ email: admin.email });
  } catch (err) {
    next(err);
  }
});

app.put("/api/settings/profile", requireAdmin, async (req, res, next) => {
  try {
    const { email } = req.body ?? {};
    if (typeof email !== "string" || !email.trim()) {
      return res.status(400).json({ error: "Email is required" });
    }
    const trimmed = email.trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmed)) {
      return res.status(400).json({ error: "Invalid email format" });
    }

    const admin = await AdminSettings.findOne();
    if (!admin) {
      return res.status(401).json({ error: "Unauthorized" });
    }
    admin.email = trimmed;
    await admin.save();

    res.json({ email: admin.email });
  } catch (err) {
    next(err);
  }
});

app.put("/api/settings/password", requireAdmin, async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body ?? {};
    if (
      typeof currentPassword !== "string" ||
      typeof newPassword !== "string"
    ) {
      return res
        .status(400)
        .json({ error: "Both current and new passwords are required" });
    }
    if (newPassword.length < 6) {
      return res
        .status(400)
        .json({ error: "New password must be at least 6 characters" });
    }

    const admin = await AdminSettings.findOne();
    if (
      !admin ||
      !verifyPassword(currentPassword, admin.passwordHash, admin.passwordSalt)
    ) {
      return res.status(400).json({ error: "Current password is incorrect" });
    }

    const { hash, salt } = hashPassword(newPassword);
    admin.passwordHash = hash;
    admin.passwordSalt = salt;
    await admin.save();

    const token = createAdminToken({
      id: String(admin._id),
      passwordSalt: admin.passwordSalt,
    });

    res.json({ message: "Password updated successfully", token });
  } catch (err) {
    next(err);
  }
});

app.get("/api/settings/services", requireAdmin, async (_req, res, next) => {
  try {
    const services = {
      mongodb: { connected: true },
      cloudinary: {
        configured: !!(
          process.env.CLOUDINARY_CLOUD_NAME &&
          process.env.CLOUDINARY_CLOUD_NAME !== "your_cloud_name"
        ),
      },
      emailVerification: {
        configured: !!process.env.ABSTRACTAPI_EMAIL_KEY,
      },
    };
    res.json(services);
  } catch (err) {
    next(err);
  }
});

// Image Upload endpoint
app.post(
  "/api/upload",
  requireAdmin,
  upload.single("image"),
  async (req, res, next) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No image file provided" });
      }

      if (
        !process.env.CLOUDINARY_CLOUD_NAME ||
        process.env.CLOUDINARY_CLOUD_NAME === "your_cloud_name"
      ) {
        console.error("Upload failed: Cloudinary is not configured");
        return res.status(500).json({ error: "Media upload service is not configured" });
      }

      const result = await new Promise<any>((resolve, reject) => {
        const uploadStream = cloudinary.uploader.upload_stream(
          {
            folder: "yoseph-design/products",
            resource_type: "image",
            transformation: [
              { width: 1200, height: 1200, crop: "limit" },
              { quality: "auto:good" },
              { fetch_format: "auto" },
            ],
          },
          (error, result) => {
            if (error) reject(error);
            else resolve(result);
          },
        );
        uploadStream.end(req.file!.buffer);
      });

      res.json({
        url: result.secure_url,
        public_id: result.public_id,
      });
    } catch (error) {
      next(error);
    }
  },
);

// PDF Upload endpoint
app.post(
  "/api/upload-pdf",
  requireAdmin,
  pdfUpload.single("pdf"),
  async (req, res, next) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No PDF file provided" });
      }

      if (
        !process.env.CLOUDINARY_CLOUD_NAME ||
        process.env.CLOUDINARY_CLOUD_NAME === "your_cloud_name"
      ) {
        console.error("PDF upload failed: Cloudinary is not configured");
        return res.status(500).json({ error: "Media upload service is not configured" });
      }

      const result = await new Promise<any>((resolve, reject) => {
        const uploadStream = cloudinary.uploader.upload_stream(
          {
            folder: "yoseph-design/studio-pdfs",
            resource_type: "raw",
          },
          (error, result) => {
            if (error) reject(error);
            else resolve(result);
          },
        );
        uploadStream.end(req.file!.buffer);
      });

      res.json({
        url: result.secure_url,
        public_id: result.public_id,
      });
    } catch (error) {
      next(error);
    }
  },
);

// 3D model file upload endpoint
app.post(
  "/api/upload-model-file/:format",
  requireAdmin,
  modelUpload.single("file"),
  async (req, res, next) => {
    try {
      const format = String(req.params.format ?? "")
        .trim()
        .toUpperCase();
      const allowedExts = MODEL_FILE_EXTENSIONS[format];

      if (!allowedExts) {
        return res.status(400).json({ error: "Unsupported model format" });
      }

      if (!req.file) {
        return res.status(400).json({ error: "No model file provided" });
      }

      if (
        !process.env.CLOUDINARY_CLOUD_NAME ||
        process.env.CLOUDINARY_CLOUD_NAME === "your_cloud_name"
      ) {
        console.error("Model upload failed: Cloudinary is not configured");
        return res.status(500).json({ error: "Media upload service is not configured" });
      }

      const baseName = req.file.originalname
        .replace(/\.[^/.]+$/, "")
        .replace(/[^a-zA-Z0-9-_]/g, "-")
        .slice(0, 48);
      const publicId = `${format}-${Date.now()}-${baseName || "model"}`;

      const result = await new Promise<any>((resolve, reject) => {
        const uploadStream = cloudinary.uploader.upload_stream(
          {
            folder: "yoseph-design/model-files",
            resource_type: "raw",
            type: "authenticated",
            public_id: publicId,
            use_filename: false,
            unique_filename: true,
          },
          (error, result) => {
            if (error) reject(error);
            else resolve(result);
          },
        );
        uploadStream.end(req.file!.buffer);
      });

      res.json({
        format,
        fileName: req.file.originalname,
        url: result.secure_url,
        public_id: result.public_id,
      });
    } catch (error) {
      next(error);
    }
  },
);

// Products (public read; admin write)
function toPublicProduct(product: ProductDoc) {
  const modelFiles = (product.modelFiles ?? []).map(({ format }) => ({ format }));
  return {
    ...product,
    modelFiles,
    has3D: modelFiles.length > 0,
  };
}

app.get("/api/products", async (_req, res, next) => {
  try {
    res.json((await getProducts()).map(toPublicProduct));
  } catch (err) {
    next(err);
  }
});

app.get("/api/products/:id", async (req, res, next) => {
  try {
    const p = await getProductById(req.params.id);
    if (!p) return res.status(404).json({ error: "Not found" });
    res.json(toPublicProduct(p));
  } catch (err) {
    next(err);
  }
});

app.get("/api/admin/products", requireAdmin, async (_req, res, next) => {
  try {
    res.json(await getProducts());
  } catch (err) {
    next(err);
  }
});

app.post("/api/products", requireAdmin, async (req, res, next) => {
  try {
    const body = req.body as Omit<ProductDoc, "id">;
    const created = await addProduct(body);
    void notifySubscribersAboutProduct(created);
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

app.put("/api/products/:id", requireAdmin, async (req, res, next) => {
  try {
    const updated = await updateProduct(req.params.id, req.body);
    if (!updated) return res.status(404).json({ error: "Not found" });
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

app.delete("/api/products/:id", requireAdmin, async (req, res, next) => {
  try {
    const ok = await deleteProduct(req.params.id);
    if (!ok) return res.status(404).json({ error: "Not found" });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

// Orders (client create; admin read/update)
app.get("/api/orders", requireAdmin, async (_req, res, next) => {
  try {
    res.json(await getOrders());
  } catch (err) {
    next(err);
  }
});

const createOrderSchema = z.object({
  status: z
    .enum(["pending", "processed", "shipped", "delivered", "cancelled"])
    .optional(),
  items: z
    .array(
      z.object({
        id: z.string().trim().min(1),
        quantity: z.number().int().positive(),
        name: z.string().optional(),
        price: z.number().finite().nonnegative().optional(),
      }),
    )
    .min(1),
  total: z.number().finite().nonnegative().optional(),
  customer: z.object({
    firstName: z.string().trim().min(1),
    lastName: z.string().trim().min(1),
    email: z.string().email(),
    phone: z.string().trim().min(1),
  }),
  delivery: z
    .object({
      method: z.enum(["delivery", "pickup"]),
      city: z.string().trim().max(120).optional(),
      address: z.string().trim().max(500).optional(),
      notes: z.string().trim().max(2000).optional(),
    })
    .superRefine((delivery, context) => {
      if (delivery.method !== "delivery") return;
      if (!delivery.address) {
        context.addIssue({
          code: "custom",
          path: ["address"],
          message: "Address is required for delivery",
        });
      }
    })
    .optional(),
  paymentMethod: z
    .enum(["telebirr", "cbe", "cash_on_delivery", "bank_transfer"])
    .optional(),
  paymentStatus: z
    .enum(["unpaid", "paid", "refunded"])
    .optional()
    .refine((status) => status === undefined || status === "unpaid", {
      message: "New orders must start unpaid",
    }),
  paymentReference: z.string().trim().max(200).optional(),
});

app.post("/api/orders", orderLimiter, async (req, res, next) => {
  try {
    const parsed = createOrderSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: "Invalid order",
        details: parsed.error.issues,
      });
    }

    const requestedProductIds = parsed.data.items.map((item) => item.id);
    if (requestedProductIds.some((id) => !mongoose.isObjectIdOrHexString(id))) {
      return res.status(400).json({ error: "Order contains an invalid product ID" });
    }
    const productIds = [
      ...new Set(
        requestedProductIds.map((id) =>
          new mongoose.Types.ObjectId(id).toString(),
        ),
      ),
    ];

    const products = await Product.find({ _id: { $in: productIds } });
    if (products.length !== productIds.length) {
      return res.status(400).json({ error: "Order contains an unknown product ID" });
    }

    const productsById = new Map(
      products.map((product) => [String(product._id), product]),
    );
    const items: OrderDoc["items"] = [];
    for (const item of parsed.data.items) {
      const productId = new mongoose.Types.ObjectId(item.id).toString();
      const product = productsById.get(productId);
      if (!product) {
        return res.status(400).json({ error: "Order contains an unknown product ID" });
      }
      items.push({
        id: productId,
        name: product.name,
        description: product.description,
        category: product.category,
        image: product.image,
        price: product.price,
        quantity: item.quantity,
      });
    }
    const total = items.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0,
    );
    if (!Number.isFinite(total)) {
      return res.status(400).json({ error: "Order total is invalid" });
    }

    const token = req.headers.authorization?.replace(/^Bearer\s+/i, "").trim();
    const payload = token ? verifyClientToken(token) : null;
    const created = await createOrder({
      status: "pending",
      items,
      total,
      customer: parsed.data.customer,
      delivery: parsed.data.delivery,
      paymentMethod: parsed.data.paymentMethod,
      paymentStatus: "unpaid",
      paymentReference: parsed.data.paymentReference,
      userId: payload?.userId,
    });
    void sendOrderEmails(created).catch((error) => {
      console.error(`Failed to process order emails for ${created.id}:`, error);
    });
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

const updateOrderPaymentSchema = z.object({
  paymentStatus: z.enum(["unpaid", "paid", "refunded"]),
  paymentReference: z.string().trim().max(200).optional(),
});

app.put(
  "/api/orders/:id/payment",
  requireAdmin,
  async (req, res, next) => {
    try {
      const parsed = updateOrderPaymentSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: "Invalid payment update",
          details: parsed.error.issues,
        });
      }

      const updated = await updateOrderPayment(
        req.params.id,
        parsed.data.paymentStatus,
        parsed.data.paymentReference,
      );
      if (!updated) return res.status(404).json({ error: "Not found" });
      res.json(updated);
    } catch (err) {
      next(err);
    }
  },
);

app.put("/api/orders/:id/status", requireAdmin, async (req, res, next) => {
  try {
    const { status } = req.body as { status: OrderStatus };
    const updated = await updateOrderStatus(req.params.id, status);
    if (!updated) return res.status(404).json({ error: "Not found" });
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

app.get("/api/admin/client-access/users", requireAdmin, async (_req, res, next) => {
  try {
    const users = await ClientUser.find().sort({ createdAt: -1 });

    const paidOrders = await Order.find({
      userId: { $exists: true, $ne: null },
      status: { $in: ["processed", "shipped", "delivered"] },
    });

    const purchasedByUser = new Map<string, Set<string>>();
    for (const order of paidOrders) {
      if (!order.userId) continue;
      const set = purchasedByUser.get(order.userId) ?? new Set<string>();
      for (const item of order.items) {
        if (item.id) set.add(item.id);
      }
      purchasedByUser.set(order.userId, set);
    }

    const allPurchasedModelIds = Array.from(
      new Set(
        Array.from(purchasedByUser.values()).flatMap((set) => Array.from(set)),
      ),
    );

    const products = allPurchasedModelIds.length
      ? await Product.find({ _id: { $in: allPurchasedModelIds } })
      : [];

    const productMap = new Map(
      products.map((p) => [
        String(p._id),
        {
          id: String(p._id),
          name: p.name,
          formats: (p.modelFiles ?? []).map((file) => file.format),
        },
      ]),
    );

    const userIds = users.map((u) => String(u.id));
    const grants = userIds.length
      ? await ClientModelAccess.find({ userId: { $in: userIds } })
      : [];

    const grantedByUser = new Map<string, Set<string>>();
    for (const grant of grants) {
      const set = grantedByUser.get(grant.userId) ?? new Set<string>();
      set.add(grant.productId);
      grantedByUser.set(grant.userId, set);
    }

    const payload = users.map((user) => {
      const uid = String(user.id);
      const purchasedModelIds = Array.from(purchasedByUser.get(uid) ?? []);
      const purchasedModels = purchasedModelIds
        .map((id) => productMap.get(id))
        .filter(
          (p): p is { id: string; name: string; formats: string[] } => !!p,
        );

      return {
        id: uid,
        email: user.email,
        createdAt: user.createdAt,
        purchasedModels,
        grantedModelIds: Array.from(grantedByUser.get(uid) ?? []),
      };
    });

    res.json(payload);
  } catch (err) {
    next(err);
  }
});

app.put(
  "/api/admin/client-access/users/:userId/models/:productId",
  requireAdmin,
  async (req: AdminRequest, res, next) => {
    try {
      const { userId, productId } = req.params;
      const { allowed } = req.body as { allowed?: boolean };

      if (typeof allowed !== "boolean") {
        return res.status(400).json({ error: "allowed must be boolean" });
      }

      const user = await ClientUser.findById(userId);
      if (!user) {
        return res.status(404).json({ error: "Client user not found" });
      }

      const product = await Product.findById(productId);
      if (!product) {
        return res.status(404).json({ error: "Product not found" });
      }

      if (!allowed) {
        await ClientModelAccess.findOneAndDelete({ userId, productId });
        return res.json({ userId, productId, allowed: false });
      }

      const purchased = await hasConfirmedPurchase(userId, productId);
      if (!purchased) {
        return res.status(400).json({
          error:
            "This user has no confirmed purchase for the selected model. Access can only be granted for purchased models.",
        });
      }

      const adminEmail = req.adminUser?.email ?? "admin";
      await ClientModelAccess.findOneAndUpdate(
        { userId, productId },
        { userId, productId, grantedBy: adminEmail },
        { upsert: true, new: true, setDefaultsOnInsert: true },
      );

      return res.json({ userId, productId, allowed: true });
    } catch (err) {
      next(err);
    }
  },
);

app.get(
  "/api/models/:productId/download",
  requireClient,
  async (req: ClientRequest, res, next) => {
    try {
      const clientUser = req.clientUser;
      const productId = req.params.productId;
      const format = String(req.query.format ?? "")
        .trim()
        .toUpperCase();

      if (!clientUser) {
        return res.status(401).json({ error: "Unauthorized" });
      }
      if (!format) {
        return res.status(400).json({ error: "format query is required" });
      }

      const product = await Product.findById(productId);
      if (!product) {
        return res.status(404).json({ error: "Product not found" });
      }

      const matchedFile = (product.modelFiles ?? []).find(
        (file) => file.format.toUpperCase() === format,
      );

      if (!matchedFile || (!matchedFile.public_id && !matchedFile.url)) {
        return res.status(404).json({ error: "Model file not found" });
      }

      const paidOrder = await Order.findOne({
        userId: clientUser.id,
        status: { $in: ["processed", "shipped", "delivered"] },
        "items.id": productId,
      });

      if (!paidOrder) {
        return res.status(403).json({
          error: "You need a confirmed purchase to download this 3D model",
        });
      }

      const accessGrant = await ClientModelAccess.findOne({
        userId: clientUser.id,
        productId,
      });

      if (!accessGrant) {
        return res.status(403).json({
          error:
            "Download is currently disabled for your account. Please contact admin to enable this model.",
        });
      }

      const publicId =
        matchedFile.public_id ??
        getRawCloudinaryAsset(matchedFile.url!).publicId;
      const url = cloudinary.utils.private_download_url(
        publicId,
        format.toLowerCase(),
        {
          resource_type: "raw",
          type: "authenticated",
          expires_at: Math.floor(Date.now() / 1000) + 5 * 60,
          attachment: true,
        },
      );

      res.json({
        productId,
        format,
        url,
      });
    } catch (err) {
      next(err);
    }
  },
);

// --- Email verification via AbstractAPI (optional) ---

async function verifyEmailAbstract(
  email: string,
): Promise<{ ok: boolean; reason?: string }> {
  const key = process.env.ABSTRACTAPI_EMAIL_KEY;
  if (!key) return { ok: true };

  try {
    const url = `https://emailreputation.abstractapi.com/v1/?api_key=${encodeURIComponent(key)}&email=${encodeURIComponent(email)}`;
    const res = await fetch(url);
    if (!res.ok) return { ok: true };

    const data = await res.json();
    const status = data.email_deliverability?.status;
    const quality = data.email_quality;

    if (status === "undeliverable") {
      return {
        ok: false,
        reason: "This email address does not exist or cannot receive mail.",
      };
    }
    if (quality?.is_disposable) {
      return {
        ok: false,
        reason: "Disposable email addresses are not allowed.",
      };
    }
    if (quality?.score !== null && quality?.score < 0.3) {
      return {
        ok: false,
        reason: "This email address appears to be invalid or low quality.",
      };
    }
    return { ok: true };
  } catch {
    return { ok: true };
  }
}

// Contact form (public submit; admin list / manage)

const PROVIDER_RULES: Record<
  string,
  { minLocal: number; localPattern?: RegExp; label: string }
> = {
  "gmail.com": { minLocal: 6, localPattern: /^[a-zA-Z0-9.]+$/, label: "Gmail" },
  "googlemail.com": {
    minLocal: 6,
    localPattern: /^[a-zA-Z0-9.]+$/,
    label: "Gmail",
  },
  "yahoo.com": { minLocal: 4, label: "Yahoo" },
  "ymail.com": { minLocal: 4, label: "Yahoo" },
  "outlook.com": { minLocal: 3, label: "Outlook" },
  "hotmail.com": { minLocal: 3, label: "Hotmail" },
  "live.com": { minLocal: 3, label: "Outlook" },
};

function validateEmailLocal(email: string): string | null {
  const [local, domain] = email.split("@");
  if (!local || !domain) return "Invalid email address.";

  const rule = PROVIDER_RULES[domain.toLowerCase()];
  if (rule) {
    if (local.length < rule.minLocal) {
      return `${rule.label} usernames must be at least ${rule.minLocal} characters.`;
    }
    if (rule.localPattern && !rule.localPattern.test(local)) {
      return `${rule.label} usernames can only contain letters, numbers, and dots.`;
    }
  } else if (local.length < 2) {
    return "Email username is too short.";
  }
  return null;
}

async function verifyEmailDomain(email: string): Promise<boolean> {
  const domain = email.split("@")[1];
  if (!domain) return false;
  try {
    const records = await dns.resolveMx(domain);
    return records.length > 0;
  } catch {
    return false;
  }
}

app.post("/api/contact", contactLimiter, async (req, res, next) => {
  try {
    const { name, email, phone, category, message } = req.body ?? {};
    if (
      typeof name !== "string" ||
      typeof email !== "string" ||
      typeof category !== "string" ||
      typeof message !== "string"
    ) {
      return res.status(400).json({ error: "Invalid payload" });
    }
    const trimmed = {
      name: name.trim(),
      email: email.trim(),
      phone: typeof phone === "string" ? phone.trim() : "",
      category: category.trim(),
      message: message.trim(),
    };
    if (
      !trimmed.name ||
      !trimmed.email ||
      !trimmed.category ||
      !trimmed.message
    ) {
      return res
        .status(400)
        .json({ error: "Name, email, category, and message are required" });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmed.email)) {
      return res
        .status(400)
        .json({ error: "Please enter a valid email address." });
    }

    const localError = validateEmailLocal(trimmed.email);
    if (localError) {
      return res.status(400).json({ error: localError });
    }

    const domainValid = await verifyEmailDomain(trimmed.email);
    if (!domainValid) {
      return res.status(400).json({
        error:
          "This email domain does not exist or cannot receive mail. Please use a valid email address (e.g. Gmail, Yahoo, Outlook).",
      });
    }

    const abstractCheck = await verifyEmailAbstract(trimmed.email);
    if (!abstractCheck.ok) {
      return res.status(400).json({ error: abstractCheck.reason });
    }

    const created = await createContactMessage(trimmed);
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

app.get("/api/contact-messages", requireAdmin, async (_req, res, next) => {
  try {
    res.json(await getContactMessages());
  } catch (err) {
    next(err);
  }
});

app.patch("/api/contact-messages/:id", requireAdmin, async (req, res, next) => {
  try {
    const { status } = req.body as { status?: ContactMessageStatus };
    const allowed: ContactMessageStatus[] = ["new", "read", "archived"];
    if (!status || !allowed.includes(status)) {
      return res.status(400).json({ error: "Invalid status" });
    }
    const updated = await updateContactMessageStatus(req.params.id, status);
    if (!updated) return res.status(404).json({ error: "Not found" });
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

app.delete("/api/contact-messages/:id", requireAdmin, async (req, res, next) => {
  try {
    const ok = await deleteContactMessage(req.params.id);
    if (!ok) return res.status(404).json({ error: "Not found" });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

// Dashboard stats (admin only)
app.get("/api/dashboard-stats", requireAdmin, async (_req, res, next) => {
  try {
    res.json(await getDashboardStats());
  } catch (err) {
    next(err);
  }
});

// Newsletter (public subscribe; admin list)
app.post("/api/newsletter", newsletterLimiter, async (req, res, next) => {
  try {
    const { email } = req.body ?? {};
    if (typeof email !== "string" || !email.trim()) {
      return res.status(400).json({ error: "Email is required" });
    }
    const trimmedEmail = email.trim();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmedEmail)) {
      return res.status(400).json({ error: "Invalid email address" });
    }

    const domainValid = await verifyEmailDomain(trimmedEmail);
    if (!domainValid) {
      return res.status(400).json({
        error: "This email domain does not exist or cannot receive mail.",
      });
    }

    const abstractCheck = await verifyEmailAbstract(trimmedEmail);
    if (!abstractCheck.ok) {
      return res.status(400).json({ error: abstractCheck.reason });
    }

    const created = await subscribeNewsletter(trimmedEmail);
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

app.get("/api/newsletter", requireAdmin, async (_req, res, next) => {
  try {
    res.json(await getNewsletterSubscribers());
  } catch (err) {
    next(err);
  }
});

app.delete("/api/newsletter/:id", requireAdmin, async (req, res, next) => {
  try {
    const ok = await deleteNewsletterSubscriber(req.params.id);
    if (!ok) return res.status(404).json({ error: "Subscriber not found" });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

app.post("/api/newsletter/bulk-delete", requireAdmin, async (req, res, next) => {
  try {
    const { ids } = req.body as { ids?: string[] };
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ error: "ids array is required" });
    }

    const deletedCount = await deleteNewsletterSubscribersByIds(ids);
    res.json({ deletedCount });
  } catch (err) {
    next(err);
  }
});

// Studio models (public read; admin write)
app.get("/api/studio-models", async (_req, res, next) => {
  try {
    res.json(await getStudioModels());
  } catch (err) {
    next(err);
  }
});

app.get("/api/studio-models/:id", async (req, res, next) => {
  try {
    const m = await getStudioModelById(req.params.id);
    if (!m) return res.status(404).json({ error: "Not found" });
    res.json(m);
  } catch (err) {
    next(err);
  }
});

app.post("/api/studio-models", requireAdmin, async (req, res, next) => {
  try {
    const body = req.body as Omit<StudioModelDoc, "id">;
    const created = await addStudioModel(body);
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

app.put("/api/studio-models/:id", requireAdmin, async (req, res, next) => {
  try {
    const updated = await updateStudioModel(req.params.id, req.body);
    if (!updated) return res.status(404).json({ error: "Not found" });
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

app.delete("/api/studio-models/:id", requireAdmin, async (req, res, next) => {
  try {
    const ok = await deleteStudioModel(req.params.id);
    if (!ok) return res.status(404).json({ error: "Not found" });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

// Centralized error handler (must be registered after all routes)
app.use(
  (
    err: any,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => {
    if (res.headersSent) {
      return;
    }

    if (err instanceof multer.MulterError) {
      if (err.code === "LIMIT_FILE_SIZE") {
        return res.status(413).json({ error: "File too large" });
      }
      return res.status(400).json({ error: err.message });
    }

    if (err?.type === "entity.parse.failed") {
      return res.status(400).json({ error: "Invalid JSON payload" });
    }

    if (err?.type === "entity.too.large" || err?.status === 413) {
      return res.status(413).json({ error: "Request payload too large" });
    }

    if (err?.status === 400) {
      return res.status(400).json({ error: err.message || "Bad request" });
    }

    console.error("Unhandled error:", err);
    return res.status(500).json({ error: "Internal server error" });
  },
);

// Connect to MongoDB then start server
connectDB()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Server running at http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error("Failed to connect to MongoDB:", err.message);
    process.exit(1);
  });
