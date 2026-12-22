require("dotenv").config();
const mysql = require("mysql2/promise");

function buildPoolConfig(overrides = {}) {
  const useSsl = String(process.env.DB_SSL || "false").toLowerCase() === "true";
  return {
    host: process.env.DB_HOST || "127.0.0.1",
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME || "aether_coffee",
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    enableKeepAlive: true,
    keepAliveInitialDelay: 10000,
    timezone: "Z",
    ...(useSsl ? { ssl: { rejectUnauthorized: true } } : {}),
    ...overrides
  };
}

const pool = mysql.createPool(buildPoolConfig());

async function pingDb(targetPool = pool) {
  try {
    await targetPool.query("SELECT 1");
    return true;
  } catch {
    return false;
  }
}

async function withTransaction(fn, targetPool = pool) {
  const conn = await targetPool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

module.exports = { pool, buildPoolConfig, pingDb, withTransaction };
