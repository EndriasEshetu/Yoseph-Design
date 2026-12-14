import mongoose from "mongoose";

export async function connectDB(): Promise<void> {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error(
      "MONGODB_URI is not set. Add it to your .env file or Render environment variables."
    );
  }
  await mongoose.connect(uri, {
    autoIndex: process.env.NODE_ENV !== "production",
  });
  console.log("Connected to MongoDB Atlas");
}
