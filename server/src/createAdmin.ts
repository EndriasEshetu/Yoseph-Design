import "dotenv/config";
import readline from "readline/promises";
import { Writable } from "stream";
import mongoose from "mongoose";
import { AdminSettings, hashPassword } from "./models/AdminSettings.js";

const MIN_PASSWORD_LENGTH = 12;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function promptAdminCredentials(): Promise<{
  email: string;
  password: string;
}> {
  const envEmail = process.env.ADMIN_EMAIL?.trim() ?? "";
  const envPassword = process.env.ADMIN_PASSWORD ?? "";
  if (envEmail && envPassword) {
    return { email: envEmail, password: envPassword };
  }

  let muted = false;
  const output = new Writable({
    write(chunk, encoding, callback) {
      if (!muted) {
        process.stdout.write(chunk, encoding);
      }
      callback();
    },
  });

  const rl = readline.createInterface({
    input: process.stdin,
    output,
    terminal: Boolean(process.stdin.isTTY),
  });

  try {
    const email = envEmail || (await rl.question("Admin email: ")).trim();

    let password = envPassword;
    if (!password) {
      process.stdout.write(
        `Admin password (min ${MIN_PASSWORD_LENGTH} characters): `,
      );
      muted = true;
      password = await rl.question("");
      muted = false;
      process.stdout.write("\n");
    }

    return { email, password };
  } finally {
    rl.close();
  }
}

async function createAdmin() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error("MONGODB_URI is not set. Add it to your server/.env file.");
    process.exit(1);
  }

  await mongoose.connect(uri);

  try {
    const existing = await AdminSettings.findOne();
    if (existing) {
      console.error(
        "Admin account already exists. Refusing to overwrite or create a second admin.",
      );
      process.exitCode = 1;
      return;
    }

    const { email, password } = await promptAdminCredentials();
    const normalizedEmail = email.trim().toLowerCase();

    if (!EMAIL_REGEX.test(normalizedEmail)) {
      console.error("Invalid email format.");
      process.exitCode = 1;
      return;
    }

    if (password.length < MIN_PASSWORD_LENGTH) {
      console.error(
        `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`,
      );
      process.exitCode = 1;
      return;
    }

    const { hash, salt } = hashPassword(password);
    await AdminSettings.create({
      email: normalizedEmail,
      passwordHash: hash,
      passwordSalt: salt,
    });

    console.log(`Admin account created for ${normalizedEmail}.`);
  } finally {
    await mongoose.disconnect();
  }
}

createAdmin().catch((err) => {
  console.error("Failed to create admin:", err instanceof Error ? err.message : err);
  process.exit(1);
});
