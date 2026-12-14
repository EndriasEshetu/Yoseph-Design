import "dotenv/config";
import mongoose from "mongoose";
import { ContactMessage } from "./models/ContactMessage.js";
import { Order } from "./models/Order.js";
import { Product } from "./models/Product.js";

async function createDeclaredIndexes(): Promise<void> {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("MONGODB_URI is not set. Add it to your server/.env file.");
  }

  try {
    await mongoose.connect(uri, { autoIndex: false });

    for (const model of [Order, Product, ContactMessage]) {
      await model.createIndexes();
      console.log(`Created declared indexes for ${model.modelName}`);
    }
  } finally {
    await mongoose.disconnect();
  }
}

createDeclaredIndexes().catch((error: unknown) => {
  console.error("Failed to create MongoDB indexes:", error);
  process.exitCode = 1;
});
