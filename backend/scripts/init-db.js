require("dotenv").config();
const fs = require("fs");
const path = require("path");
const mysql = require("mysql2/promise");
const { buildPoolConfig } = require("../db");
const { hashPassword } = require("../auth");

async function main() {
  const dbName = process.env.DB_NAME || "aether_coffee";
  if (!/^[A-Za-z0-9_]+$/.test(dbName)) {
    throw new Error("Invalid DB_NAME. Use only letters, numbers, and underscores.");
  }

  // 1. Connect without database first to ensure database exists (safe for local MySQL)
  const adminConn = await mysql.createConnection(
    buildPoolConfig({ database: undefined, multipleStatements: true })
  );
  try {
    await adminConn.query(
      `CREATE DATABASE IF NOT EXISTS \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`
    );
  } finally {
    await adminConn.end();
  }

  // 2. Connect to target database and apply schema + idempotent seed
  const conn = await mysql.createConnection(
    buildPoolConfig({ database: dbName, multipleStatements: true })
  );

  try {
    const schemaPath = path.resolve(__dirname, "../../database/schema.sql");
    const seedPath = path.resolve(__dirname, "../../database/seed.sql");

    const schemaSql = fs.readFileSync(schemaPath, "utf8");
    await conn.query(schemaSql);
    console.log("Schema applied cleanly.");

    const seedSql = fs.readFileSync(seedPath, "utf8");
    await conn.query(seedSql);
    console.log("Seed menu items applied cleanly (12 items).");

    // 3. Optionally bootstrap initial admin account from .env
    const adminEmail = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
    const adminPassword = process.env.ADMIN_PASSWORD || "";
    const adminName = (process.env.ADMIN_NAME || "Store Admin").trim();

    if (adminEmail && adminPassword && adminPassword !== "change_me_to_a_strong_password") {
      const passwordHash = hashPassword(adminPassword);
      await conn.execute(
        `INSERT INTO admins (name, email, password_hash, role)
         VALUES (?, ?, ?, 'owner')
         ON DUPLICATE KEY UPDATE name = VALUES(name), password_hash = VALUES(password_hash)`,
        [adminName, adminEmail, passwordHash]
      );
      console.log(`Admin account ready for: ${adminEmail}`);
    } else {
      console.log("Notice: Skipped admin bootstrap. Set ADMIN_EMAIL and a strong ADMIN_PASSWORD in backend/.env, then rerun `npm run db:init`.");
    }
  } finally {
    await conn.end();
  }
}

main().catch((err) => {
  console.error("Database initialization failed:", err.message);
  process.exit(1);
});
