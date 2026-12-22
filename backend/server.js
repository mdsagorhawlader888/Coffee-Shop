require("dotenv").config();
const http = require("http");
const crypto = require("crypto");
const { pool: defaultPool, pingDb, withTransaction } = require("./db");
const {
  verifyPassword,
  generateSessionToken,
  hashToken,
  getSessionExpiryDate,
  extractBearerToken
} = require("./auth");

const PORT = Number(process.env.PORT) || 3001;
const VALID_CATEGORIES = new Set(["drinks", "pastries"]);
const VALID_ORDER_STATUSES = new Set(["received", "preparing", "ready", "completed", "cancelled"]);
const MAX_LOGIN_ATTEMPTS = 8;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;

function parseAllowedOrigins() {
  const raw = process.env.CORS_ORIGINS || "http://127.0.0.1:4173,http://localhost:4173,https://coffee-shop-15s.pages.dev";
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

function getCorsOrigin(req, allowedOrigins) {
  const origin = req.headers.origin;
  if (!origin) return "";
  if (allowedOrigins.includes("*")) return origin;
  if (allowedOrigins.includes(origin)) return origin;
  return "";
}

function sendJson(req, res, status, payload, allowedOrigins) {
  const corsOrigin = getCorsOrigin(req, allowedOrigins);
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization"
  };
  if (corsOrigin) {
    headers["Access-Control-Allow-Origin"] = corsOrigin;
    headers["Vary"] = "Origin";
  }
  res.writeHead(status, headers);
  if (status === 204) {
    res.end();
  } else {
    res.end(JSON.stringify(payload));
  }
}

function readJsonBody(req, maxBytes = 64 * 1024) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > maxBytes) {
        req.destroy();
        reject(new Error("Payload too large"));
      }
    });
    req.on("end", () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error("Invalid JSON"));
      }
    });
    req.on("error", reject);
  });
}

function cleanText(value, maxLen = 500) {
  return typeof value === "string" ? value.trim().slice(0, maxLen) : "";
}

function slugify(text) {
  return String(text || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 110);
}

function isSafeImageUrl(url) {
  if (!url) return true;
  if (url.startsWith("assets/") || url.startsWith("/assets/")) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function formatMenuRow(row) {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    category: row.category,
    price: Number((Number(row.price_cents) / 100).toFixed(2)),
    priceCents: Number(row.price_cents),
    description: row.description,
    tastingNotes: row.tasting_notes || "",
    servingOption: row.serving_option || "",
    imageUrl: row.image_url || "",
    isAvailable: Boolean(row.is_available),
    sortOrder: Number(row.sort_order || 0)
  };
}

function createApiServer({ db = defaultPool, allowedOrigins = parseAllowedOrigins() } = {}) {
  const loginBuckets = new Map();

  function isLoginRateLimited(ip) {
    const now = Date.now();
    const bucket = loginBuckets.get(ip);
    if (!bucket || now - bucket.startedAt > LOGIN_WINDOW_MS) {
      loginBuckets.set(ip, { count: 0, startedAt: now });
      return false;
    }
    return bucket.count >= MAX_LOGIN_ATTEMPTS;
  }

  function recordFailedLogin(ip) {
    const now = Date.now();
    const bucket = loginBuckets.get(ip);
    if (!bucket || now - bucket.startedAt > LOGIN_WINDOW_MS) {
      loginBuckets.set(ip, { count: 1, startedAt: now });
    } else {
      bucket.count += 1;
    }
  }

  function clearFailedLogin(ip) {
    loginBuckets.delete(ip);
  }

  async function requireAdmin(req, res) {
    const token = extractBearerToken(req);
    if (!token) {
      sendJson(req, res, 401, { error: "Authentication required." }, allowedOrigins);
      return null;
    }
    const tokenHash = hashToken(token);
    const [rows] = await db.execute(
      `SELECT a.id, a.name, a.email, a.role, s.id AS session_id
       FROM admin_sessions s
       INNER JOIN admins a ON a.id = s.admin_id
       WHERE s.token_hash = ? AND s.expires_at > UTC_TIMESTAMP()
       LIMIT 1`,
      [tokenHash]
    );
    if (!rows || rows.length === 0) {
      sendJson(req, res, 401, { error: "Session expired or invalid." }, allowedOrigins);
      return null;
    }
    return { admin: { id: rows[0].id, name: rows[0].name, email: rows[0].email, role: rows[0].role }, tokenHash };
  }

  return http.createServer(async (req, res) => {
    const parsedUrl = new URL(req.url || "/", "http://127.0.0.1");
    const pathname = parsedUrl.pathname;
    const method = req.method || "GET";
    const ip = (req.socket && req.socket.remoteAddress) || "unknown";

    if (method === "OPTIONS") {
      return sendJson(req, res, 204, {}, allowedOrigins);
    }

    try {
      // ====================
      // PUBLIC ROUTES
      // ====================

      if (method === "GET" && pathname === "/api/health") {
        const connected = await pingDb(db);
        return sendJson(
          req,
          res,
          connected ? 200 : 503,
          { status: connected ? "ok" : "degraded", service: "aether-coffee-api", db: connected ? "connected" : "disconnected" },
          allowedOrigins
        );
      }

      if (method === "GET" && pathname === "/api/menu") {
        const [rows] = await db.execute(
          `SELECT id, slug, name, category, price_cents, description, tasting_notes, serving_option, image_url, is_available, sort_order
           FROM menu_items
           WHERE is_available = 1
           ORDER BY category ASC, sort_order ASC, id ASC`
        );
        return sendJson(req, res, 200, { items: rows.map(formatMenuRow) }, allowedOrigins);
      }

      if (method === "POST" && pathname === "/api/contact") {
        const body = await readJsonBody(req);
        const name = cleanText(body.name, 120);
        const email = cleanText(body.email, 190);
        const subject = cleanText(body.subject, 190);
        const message = cleanText(body.message, 2500);

        if (!name || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !subject || !message) {
          return sendJson(req, res, 400, { error: "All fields with a valid email address are required." }, allowedOrigins);
        }

        const [result] = await db.execute(
          `INSERT INTO contact_messages (name, email, subject, message) VALUES (?, ?, ?, ?)`,
          [name, email, subject, message]
        );
        return sendJson(req, res, 201, { ok: true, id: result.insertId }, allowedOrigins);
      }

      if (method === "POST" && pathname === "/api/orders") {
        const body = await readJsonBody(req);
        const rawItems = Array.isArray(body.items) ? body.items : [];
        const customerName = cleanText(body.customerName, 120) || "Walk-in Guest";
        const customerPhone = cleanText(body.customerPhone, 40) || null;
        const notes = cleanText(body.notes, 500) || null;

        if (rawItems.length === 0 || rawItems.length > 40) {
          return sendJson(req, res, 400, { error: "Order must include between 1 and 40 items." }, allowedOrigins);
        }

        const order = await withTransaction(async (conn) => {
          const [menuRows] = await conn.execute(
            `SELECT id, name, price_cents, is_available FROM menu_items WHERE is_available = 1`
          );
          const byName = new Map(menuRows.map((m) => [m.name.toLowerCase(), m]));
          const byId = new Map(menuRows.map((m) => [Number(m.id), m]));

          let totalCents = 0;
          const validated = [];

          for (const entry of rawItems) {
            const qty = Number.isInteger(entry.qty) && entry.qty > 0 && entry.qty <= 50 ? entry.qty : 0;
            const match =
              (entry.id && byId.get(Number(entry.id))) ||
              (typeof entry.name === "string" && byName.get(entry.name.trim().toLowerCase()));
            if (!match || qty === 0) {
              const err = new Error("Invalid menu item or quantity.");
              err.statusCode = 400;
              throw err;
            }
            const unitPriceCents = Number(match.price_cents);
            totalCents += unitPriceCents * qty;
            validated.push({
              menuItemId: match.id,
              name: match.name,
              unitPriceCents,
              qty
            });
          }

          const orderCode = "AET-" + crypto.randomBytes(3).toString("hex").toUpperCase();
          const [orderRes] = await conn.execute(
            `INSERT INTO orders (order_code, customer_name, customer_phone, notes, total_cents, status)
             VALUES (?, ?, ?, ?, ?, 'received')`,
            [orderCode, customerName, customerPhone, notes, totalCents]
          );

          for (const line of validated) {
            await conn.execute(
              `INSERT INTO order_items (order_id, menu_item_id, menu_item_name, unit_price_cents, quantity)
               VALUES (?, ?, ?, ?, ?)`,
              [orderRes.insertId, line.menuItemId, line.name, line.unitPriceCents, line.qty]
            );
          }

          return {
            id: orderRes.insertId,
            orderCode,
            customerName,
            total: Number((totalCents / 100).toFixed(2)),
            status: "received",
            items: validated.map((v) => ({
              name: v.name,
              unitPrice: Number((v.unitPriceCents / 100).toFixed(2)),
              qty: v.qty
            }))
          };
        }, db);

        return sendJson(req, res, 201, { ok: true, order }, allowedOrigins);
      }

      // ====================
      // ADMIN AUTH ROUTES
      // ====================

      if (method === "POST" && pathname === "/api/admin/login") {
        if (isLoginRateLimited(ip)) {
          return sendJson(req, res, 429, { error: "Too many login attempts. Please wait 15 minutes." }, allowedOrigins);
        }

        const body = await readJsonBody(req);
        const email = cleanText(body.email, 190).toLowerCase();
        const password = typeof body.password === "string" ? body.password : "";

        if (!email || !password) {
          return sendJson(req, res, 400, { error: "Email and password are required." }, allowedOrigins);
        }

        const [rows] = await db.execute(
          `SELECT id, name, email, password_hash, role FROM admins WHERE email = ? LIMIT 1`,
          [email]
        );

        if (!rows || rows.length === 0 || !verifyPassword(password, rows[0].password_hash)) {
          recordFailedLogin(ip);
          return sendJson(req, res, 401, { error: "Invalid email or password." }, allowedOrigins);
        }

        clearFailedLogin(ip);
        const token = generateSessionToken();
        const tokenHash = hashToken(token);
        const expiresAt = getSessionExpiryDate();

        await db.execute(
          `INSERT INTO admin_sessions (admin_id, token_hash, expires_at) VALUES (?, ?, ?)`,
          [rows[0].id, tokenHash, expiresAt]
        );

        // Opportunistic expired session cleanup
        db.execute(`DELETE FROM admin_sessions WHERE expires_at <= UTC_TIMESTAMP()`).catch(() => {});

        return sendJson(
          req,
          res,
          200,
          {
            ok: true,
            token,
            expiresAt: expiresAt.toISOString(),
            admin: { id: rows[0].id, name: rows[0].name, email: rows[0].email, role: rows[0].role }
          },
          allowedOrigins
        );
      }

      if (method === "POST" && pathname === "/api/admin/logout") {
        const token = extractBearerToken(req);
        if (token) {
          await db.execute(`DELETE FROM admin_sessions WHERE token_hash = ?`, [hashToken(token)]);
        }
        return sendJson(req, res, 200, { ok: true }, allowedOrigins);
      }

      if (method === "GET" && pathname === "/api/admin/me") {
        const session = await requireAdmin(req, res);
        if (!session) return;
        return sendJson(req, res, 200, { admin: session.admin }, allowedOrigins);
      }

      // ====================
      // ADMIN PROTECTED ROUTES
      // ====================

      if (method === "GET" && pathname === "/api/admin/stats") {
        const session = await requireAdmin(req, res);
        if (!session) return;

        const [[orderAgg]] = await db.execute(
          `SELECT
             COUNT(*) AS total_orders,
             COALESCE(SUM(CASE WHEN status <> 'cancelled' THEN total_cents ELSE 0 END), 0) AS total_revenue_cents,
             COALESCE(SUM(CASE WHEN status IN ('received', 'preparing', 'ready') THEN 1 ELSE 0 END), 0) AS open_orders
           FROM orders`
        );
        const [[menuAgg]] = await db.execute(
          `SELECT COUNT(*) AS total_items, COALESCE(SUM(CASE WHEN is_available = 1 THEN 1 ELSE 0 END), 0) AS active_items FROM menu_items`
        );
        const [[msgAgg]] = await db.execute(
          `SELECT COUNT(*) AS total_messages, COALESCE(SUM(CASE WHEN is_read = 0 THEN 1 ELSE 0 END), 0) AS unread_messages FROM contact_messages`
        );
        const [seriesRows] = await db.execute(
          `SELECT DATE(created_at) AS day, COUNT(*) AS orders_count,
                  COALESCE(SUM(CASE WHEN status <> 'cancelled' THEN total_cents ELSE 0 END), 0) AS revenue_cents
           FROM orders
           WHERE created_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL 6 DAY)
           GROUP BY DATE(created_at)
           ORDER BY day ASC`
        );
        const [topRows] = await db.execute(
          `SELECT menu_item_name AS name, SUM(quantity) AS qty, SUM(unit_price_cents * quantity) AS revenue_cents
           FROM order_items oi
           INNER JOIN orders o ON o.id = oi.order_id
           WHERE o.status <> 'cancelled'
           GROUP BY menu_item_name
           ORDER BY qty DESC
           LIMIT 5`
        );
        const [recentRows] = await db.execute(
          `SELECT id, order_code, customer_name, total_cents, status, created_at
           FROM orders
           ORDER BY created_at DESC, id DESC
           LIMIT 6`
        );

        return sendJson(
          req,
          res,
          200,
          {
            kpis: {
              totalOrders: Number(orderAgg.total_orders || 0),
              openOrders: Number(orderAgg.open_orders || 0),
              totalRevenue: Number((Number(orderAgg.total_revenue_cents || 0) / 100).toFixed(2)),
              activeMenuItems: Number(menuAgg.active_items || 0),
              totalMenuItems: Number(menuAgg.total_items || 0),
              unreadMessages: Number(msgAgg.unread_messages || 0),
              totalMessages: Number(msgAgg.total_messages || 0)
            },
            dailySeries: seriesRows.map((r) => ({
              day: String(r.day).slice(0, 10),
              orders: Number(r.orders_count || 0),
              revenue: Number((Number(r.revenue_cents || 0) / 100).toFixed(2))
            })),
            topItems: topRows.map((r) => ({
              name: r.name,
              qty: Number(r.qty || 0),
              revenue: Number((Number(r.revenue_cents || 0) / 100).toFixed(2))
            })),
            recentOrders: recentRows.map((r) => ({
              id: r.id,
              orderCode: r.order_code,
              customerName: r.customer_name || "Walk-in Guest",
              total: Number((Number(r.total_cents || 0) / 100).toFixed(2)),
              status: r.status,
              createdAt: r.created_at
            }))
          },
          allowedOrigins
        );
      }

      if (method === "GET" && pathname === "/api/admin/orders") {
        const session = await requireAdmin(req, res);
        if (!session) return;

        const status = cleanText(parsedUrl.searchParams.get("status") || "", 24);
        const query = cleanText(parsedUrl.searchParams.get("q") || "", 120);
        const where = [];
        const params = [];

        if (status && status !== "all" && VALID_ORDER_STATUSES.has(status)) {
          where.push("o.status = ?");
          params.push(status);
        }
        if (query) {
          where.push("(o.order_code LIKE ? OR o.customer_name LIKE ?)");
          params.push(`%${query}%`, `%${query}%`);
        }

        const sql = `SELECT o.id, o.order_code, o.customer_name, o.customer_phone, o.notes, o.total_cents, o.status, o.created_at
                     FROM orders o
                     ${where.length ? "WHERE " + where.join(" AND ") : ""}
                     ORDER BY o.created_at DESC, o.id DESC
                     LIMIT 100`;
        const [orderRows] = await db.execute(sql, params);

        let itemsByOrder = new Map();
        if (orderRows.length > 0) {
          const ids = orderRows.map((o) => o.id);
          const placeholders = ids.map(() => "?").join(",");
          const [lineRows] = await db.execute(
            `SELECT order_id, menu_item_name, unit_price_cents, quantity
             FROM order_items
             WHERE order_id IN (${placeholders})`,
            ids
          );
          for (const line of lineRows) {
            if (!itemsByOrder.has(line.order_id)) itemsByOrder.set(line.order_id, []);
            itemsByOrder.get(line.order_id).push({
              name: line.menu_item_name,
              unitPrice: Number((Number(line.unit_price_cents) / 100).toFixed(2)),
              qty: Number(line.quantity)
            });
          }
        }

        return sendJson(
          req,
          res,
          200,
          {
            orders: orderRows.map((o) => ({
              id: o.id,
              orderCode: o.order_code,
              customerName: o.customer_name || "Walk-in Guest",
              customerPhone: o.customer_phone || "",
              notes: o.notes || "",
              total: Number((Number(o.total_cents) / 100).toFixed(2)),
              status: o.status,
              createdAt: o.created_at,
              items: itemsByOrder.get(o.id) || []
            }))
          },
          allowedOrigins
        );
      }

      const orderStatusMatch = /^\/api\/admin\/orders\/(\d+)\/status$/.exec(pathname);
      if (method === "PATCH" && orderStatusMatch) {
        const session = await requireAdmin(req, res);
        if (!session) return;

        const orderId = Number(orderStatusMatch[1]);
        const body = await readJsonBody(req);
        const status = cleanText(body.status, 24);
        if (!VALID_ORDER_STATUSES.has(status)) {
          return sendJson(req, res, 400, { error: "Invalid order status." }, allowedOrigins);
        }

        const [result] = await db.execute(`UPDATE orders SET status = ? WHERE id = ?`, [status, orderId]);
        if (result.affectedRows === 0) {
          return sendJson(req, res, 404, { error: "Order not found." }, allowedOrigins);
        }
        return sendJson(req, res, 200, { ok: true, id: orderId, status }, allowedOrigins);
      }

      if (method === "GET" && pathname === "/api/admin/menu") {
        const session = await requireAdmin(req, res);
        if (!session) return;

        const [rows] = await db.execute(
          `SELECT id, slug, name, category, price_cents, description, tasting_notes, serving_option, image_url, is_available, sort_order
           FROM menu_items
           ORDER BY category ASC, sort_order ASC, id ASC`
        );
        return sendJson(req, res, 200, { items: rows.map(formatMenuRow) }, allowedOrigins);
      }

      if (method === "POST" && pathname === "/api/admin/menu") {
        const session = await requireAdmin(req, res);
        if (!session) return;

        const body = await readJsonBody(req);
        const name = cleanText(body.name, 140);
        const category = cleanText(body.category, 20);
        const priceNum = Number(body.price);
        const priceCents = Number.isFinite(priceNum) ? Math.round(priceNum * 100) : 0;
        const description = cleanText(body.description, 500);
        const tastingNotes = cleanText(body.tastingNotes, 255) || null;
        const servingOption = cleanText(body.servingOption, 120) || null;
        const imageUrl = cleanText(body.imageUrl, 500) || null;
        const isAvailable = body.isAvailable === false ? 0 : 1;
        const sortOrder = Number.isInteger(Number(body.sortOrder)) ? Math.max(0, Number(body.sortOrder)) : 99;
        const slug = slugify(body.slug || name);

        if (!name || !slug || !VALID_CATEGORIES.has(category) || priceCents <= 0 || !description) {
          return sendJson(req, res, 400, { error: "Name, valid category, positive price, and description are required." }, allowedOrigins);
        }
        if (!isSafeImageUrl(imageUrl)) {
          return sendJson(req, res, 400, { error: "Image URL must use http(s) or a local assets/ path." }, allowedOrigins);
        }

        const [result] = await db.execute(
          `INSERT INTO menu_items (slug, name, category, price_cents, description, tasting_notes, serving_option, image_url, is_available, sort_order)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [slug, name, category, priceCents, description, tastingNotes, servingOption, imageUrl, isAvailable, sortOrder]
        );
        return sendJson(
          req,
          res,
          201,
          {
            ok: true,
            item: formatMenuRow({
              id: result.insertId,
              slug,
              name,
              category,
              price_cents: priceCents,
              description,
              tasting_notes: tastingNotes,
              serving_option: servingOption,
              image_url: imageUrl,
              is_available: isAvailable,
              sort_order: sortOrder
            })
          },
          allowedOrigins
        );
      }

      const menuItemMatch = /^\/api\/admin\/menu\/(\d+)$/.exec(pathname);
      if (menuItemMatch && method === "PUT") {
        const session = await requireAdmin(req, res);
        if (!session) return;

        const id = Number(menuItemMatch[1]);
        const body = await readJsonBody(req);
        const name = cleanText(body.name, 140);
        const category = cleanText(body.category, 20);
        const priceNum = Number(body.price);
        const priceCents = Number.isFinite(priceNum) ? Math.round(priceNum * 100) : 0;
        const description = cleanText(body.description, 500);
        const tastingNotes = cleanText(body.tastingNotes, 255) || null;
        const servingOption = cleanText(body.servingOption, 120) || null;
        const imageUrl = cleanText(body.imageUrl, 500) || null;
        const isAvailable = body.isAvailable === false ? 0 : 1;
        const sortOrder = Number.isInteger(Number(body.sortOrder)) ? Math.max(0, Number(body.sortOrder)) : 0;

        if (!name || !VALID_CATEGORIES.has(category) || priceCents <= 0 || !description) {
          return sendJson(req, res, 400, { error: "Name, valid category, positive price, and description are required." }, allowedOrigins);
        }
        if (!isSafeImageUrl(imageUrl)) {
          return sendJson(req, res, 400, { error: "Image URL must use http(s) or a local assets/ path." }, allowedOrigins);
        }

        const [result] = await db.execute(
          `UPDATE menu_items
           SET name = ?, category = ?, price_cents = ?, description = ?, tasting_notes = ?, serving_option = ?, image_url = ?, is_available = ?, sort_order = ?
           WHERE id = ?`,
          [name, category, priceCents, description, tastingNotes, servingOption, imageUrl, isAvailable, sortOrder, id]
        );
        if (result.affectedRows === 0) {
          return sendJson(req, res, 404, { error: "Menu item not found." }, allowedOrigins);
        }
        return sendJson(req, res, 200, { ok: true, id }, allowedOrigins);
      }

      if (menuItemMatch && method === "DELETE") {
        const session = await requireAdmin(req, res);
        if (!session) return;

        const id = Number(menuItemMatch[1]);
        const [result] = await db.execute(`DELETE FROM menu_items WHERE id = ?`, [id]);
        if (result.affectedRows === 0) {
          return sendJson(req, res, 404, { error: "Menu item not found." }, allowedOrigins);
        }
        return sendJson(req, res, 200, { ok: true, id }, allowedOrigins);
      }

      if (method === "GET" && pathname === "/api/admin/messages") {
        const session = await requireAdmin(req, res);
        if (!session) return;

        const filter = parsedUrl.searchParams.get("filter") || "all";
        const where = filter === "unread" ? "WHERE is_read = 0" : "";
        const [rows] = await db.execute(
          `SELECT id, name, email, subject, message, is_read, created_at
           FROM contact_messages
           ${where}
           ORDER BY created_at DESC, id DESC
           LIMIT 100`
        );
        return sendJson(
          req,
          res,
          200,
          {
            messages: rows.map((m) => ({
              id: m.id,
              name: m.name,
              email: m.email,
              subject: m.subject,
              message: m.message,
              isRead: Boolean(m.is_read),
              createdAt: m.created_at
            }))
          },
          allowedOrigins
        );
      }

      const msgReadMatch = /^\/api\/admin\/messages\/(\d+)\/read$/.exec(pathname);
      if (method === "PATCH" && msgReadMatch) {
        const session = await requireAdmin(req, res);
        if (!session) return;

        const id = Number(msgReadMatch[1]);
        const body = await readJsonBody(req);
        const isRead = body.isRead === false ? 0 : 1;
        const [result] = await db.execute(`UPDATE contact_messages SET is_read = ? WHERE id = ?`, [isRead, id]);
        if (result.affectedRows === 0) {
          return sendJson(req, res, 404, { error: "Message not found." }, allowedOrigins);
        }
        return sendJson(req, res, 200, { ok: true, id, isRead: Boolean(isRead) }, allowedOrigins);
      }

      const msgDeleteMatch = /^\/api\/admin\/messages\/(\d+)$/.exec(pathname);
      if (method === "DELETE" && msgDeleteMatch) {
        const session = await requireAdmin(req, res);
        if (!session) return;

        const id = Number(msgDeleteMatch[1]);
        const [result] = await db.execute(`DELETE FROM contact_messages WHERE id = ?`, [id]);
        if (result.affectedRows === 0) {
          return sendJson(req, res, 404, { error: "Message not found." }, allowedOrigins);
        }
        return sendJson(req, res, 200, { ok: true, id }, allowedOrigins);
      }

      return sendJson(req, res, 404, { error: "Not found" }, allowedOrigins);
    } catch (err) {
      if (err && err.code === "ER_DUP_ENTRY") {
        return sendJson(req, res, 409, { error: "A record with that unique value already exists." }, allowedOrigins);
      }
      const status = err && err.statusCode ? err.statusCode : err && err.message === "Invalid JSON" ? 400 : 500;
      return sendJson(req, res, status, { error: status === 500 ? "Internal server error" : err.message }, allowedOrigins);
    }
  });
}

const server = createApiServer();

if (require.main === module) {
  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Aether Coffee MySQL API listening on http://127.0.0.1:${PORT}`);
  });

  function shutdown() {
    server.close(async () => {
      try {
        await defaultPool.end();
      } catch {}
      process.exit(0);
    });
  }
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

module.exports = { server, createApiServer, slugify, isSafeImageUrl };
