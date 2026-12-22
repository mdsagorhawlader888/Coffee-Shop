const assert = require("assert");
const { hashPassword, verifyPassword, hashToken, generateSessionToken } = require("../auth");
const { createApiServer, slugify, isSafeImageUrl } = require("../server");

function createMockDb() {
  const adminHash = hashPassword("StrongPass123!");
  const admins = [{ id: 1, name: "Store Admin", email: "admin@aethercoffee.com", password_hash: adminHash, role: "owner" }];
  const sessions = [];
  const menu = [
    { id: 1, slug: "espresso", name: "Espresso", category: "drinks", price_cents: 350, description: "Rich and bold", tasting_notes: "Dark Cocoa", serving_option: "Hot", image_url: "", is_available: 1, sort_order: 1 }
  ];
  const orders = [];
  const orderItems = [];
  const messages = [];

  async function execute(sql, params = []) {
    const s = sql.replace(/\s+/g, " ").trim();
    if (s.startsWith("SELECT 1")) return [[{ 1: 1 }]];
    if (s.includes("FROM admins WHERE email =")) return [admins.filter((a) => a.email === params[0])];
    if (s.startsWith("INSERT INTO admin_sessions")) {
      sessions.push({ id: sessions.length + 1, admin_id: params[0], token_hash: params[1], expires_at: params[2] });
      return [{ insertId: sessions.length, affectedRows: 1 }];
    }
    if (s.startsWith("DELETE FROM admin_sessions WHERE expires_at")) return [{ affectedRows: 0 }];
    if (s.startsWith("DELETE FROM admin_sessions WHERE token_hash")) {
      const idx = sessions.findIndex((x) => x.token_hash === params[0]);
      if (idx >= 0) sessions.splice(idx, 1);
      return [{ affectedRows: idx >= 0 ? 1 : 0 }];
    }
    if (s.includes("FROM admin_sessions s INNER JOIN admins a")) {
      const sess = sessions.find((x) => x.token_hash === params[0]);
      if (!sess) return [[]];
      const admin = admins.find((a) => a.id === sess.admin_id);
      return [[{ ...admin, session_id: sess.id }]];
    }
    if (s.includes("FROM menu_items WHERE is_available = 1")) return [menu.filter((m) => m.is_available === 1)];
    if (s.includes("FROM menu_items ORDER BY")) return [menu];
    if (s.startsWith("INSERT INTO menu_items")) {
      const row = { id: menu.length + 1, slug: params[0], name: params[1], category: params[2], price_cents: params[3], description: params[4], tasting_notes: params[5], serving_option: params[6], image_url: params[7], is_available: params[8], sort_order: params[9] };
      menu.push(row);
      return [{ insertId: row.id, affectedRows: 1 }];
    }
    if (s.startsWith("DELETE FROM menu_items WHERE id =")) {
      const idx = menu.findIndex((m) => m.id === params[0]);
      if (idx >= 0) menu.splice(idx, 1);
      return [{ affectedRows: idx >= 0 ? 1 : 0 }];
    }
    if (s.startsWith("INSERT INTO contact_messages")) {
      const row = { id: messages.length + 1, name: params[0], email: params[1], subject: params[2], message: params[3], is_read: 0, created_at: new Date().toISOString() };
      messages.push(row);
      return [{ insertId: row.id, affectedRows: 1 }];
    }
    if (s.includes("AS total_messages")) return [[{ total_messages: messages.length, unread_messages: messages.filter((m) => m.is_read === 0).length }]];
    if (s.includes("FROM contact_messages")) return [messages];
    if (s.startsWith("INSERT INTO orders")) {
      const row = { id: orders.length + 1, order_code: params[0], customer_name: params[1], customer_phone: params[2], notes: params[3], total_cents: params[4], status: "received", created_at: new Date().toISOString() };
      orders.push(row);
      return [{ insertId: row.id, affectedRows: 1 }];
    }
    if (s.startsWith("INSERT INTO order_items")) {
      orderItems.push({ order_id: params[0], menu_item_id: params[1], menu_item_name: params[2], unit_price_cents: params[3], quantity: params[4] });
      return [{ insertId: orderItems.length, affectedRows: 1 }];
    }
    if (s.includes("AS total_orders")) {
      return [[{ total_orders: orders.length, total_revenue_cents: orders.reduce((acc, o) => acc + o.total_cents, 0), open_orders: orders.length }]];
    }
    if (s.includes("AS total_items")) return [[{ total_items: menu.length, active_items: menu.filter((m) => m.is_available === 1).length }]];
    if (s.includes("AS total_messages")) return [[{ total_messages: messages.length, unread_messages: messages.filter((m) => m.is_read === 0).length }]];
    if (s.includes("GROUP BY DATE(created_at)")) return [[]];
    if (s.includes("GROUP BY menu_item_name")) return [[]];
    if (s.includes("FROM orders ORDER BY")) return [orders];
    if (s.includes("FROM orders o")) return [orders];
    if (s.includes("FROM order_items WHERE order_id IN")) return [orderItems];
    if (s.startsWith("UPDATE orders SET status =")) {
      const o = orders.find((x) => x.id === params[1]);
      if (o) o.status = params[0];
      return [{ affectedRows: o ? 1 : 0 }];
    }
    return [[]];
  }

  return {
    execute,
    query: execute,
    async getConnection() {
      return {
        execute,
        beginTransaction: async () => {},
        commit: async () => {},
        rollback: async () => {},
        release: () => {}
      };
    }
  };
}

async function run() {
  // 1. Auth crypto tests
  const h = hashPassword("Coffee!2026");
  assert.strictEqual(verifyPassword("Coffee!2026", h), true);
  assert.strictEqual(verifyPassword("WrongPass!", h), false);
  assert.strictEqual(hashToken("abc").length, 64);
  assert.strictEqual(generateSessionToken().length, 64);
  assert.strictEqual(slugify("Matcha Oat Latte!"), "matcha-oat-latte");
  assert.strictEqual(isSafeImageUrl("javascript:alert(1)"), false);
  assert.strictEqual(isSafeImageUrl("https://images.unsplash.com/photo-1"), true);

  // 2. HTTP route contract tests against isolated mock DB
  const app = createApiServer({ db: createMockDb(), allowedOrigins: ["http://127.0.0.1:4173"] });
  await new Promise((r) => app.listen(0, "127.0.0.1", r));
  const port = app.address().port;
  const base = `http://127.0.0.1:${port}`;

  try {
    let r = await fetch(base + "/api/health");
    assert.strictEqual(r.status, 200);
    assert.strictEqual((await r.json()).db, "connected");

    r = await fetch(base + "/api/menu");
    assert.strictEqual(r.status, 200);
    assert.strictEqual((await r.json()).items.length, 1);

    // Unauthorized admin blocked
    r = await fetch(base + "/api/admin/stats");
    assert.strictEqual(r.status, 401);

    // Bad login rejected
    r = await fetch(base + "/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "admin@aethercoffee.com", password: "wrong" })
    });
    assert.strictEqual(r.status, 401);

    // Valid login issues bearer token
    r = await fetch(base + "/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "admin@aethercoffee.com", password: "StrongPass123!" })
    });
    assert.strictEqual(r.status, 200);
    const { token } = await r.json();
    assert.ok(token);

    // Transactional order creation validates server-side price
    r = await fetch(base + "/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ customerName: "Sagor", items: [{ name: "Espresso", qty: 2, price: 0.01 }] })
    });
    assert.strictEqual(r.status, 201);
    const orderData = await r.json();
    assert.strictEqual(orderData.order.total, 7.0); // Ignores tampered 0.01!
    assert.ok(orderData.order.orderCode.startsWith("AET-"));

    // Admin contact + menu CRUD + order status update
    r = await fetch(base + "/api/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Ali", email: "ali@example.com", subject: "Hi", message: "Great espresso!" })
    });
    assert.strictEqual(r.status, 201);

    const authHeader = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
    r = await fetch(base + "/api/admin/stats", { headers: authHeader });
    assert.strictEqual(r.status, 200);
    const stats = await r.json();
    assert.strictEqual(stats.kpis.totalOrders, 1);
    assert.strictEqual(stats.kpis.totalRevenue, 7.0);
    assert.strictEqual(stats.kpis.unreadMessages, 1);

    r = await fetch(base + `/api/admin/orders/${orderData.order.id}/status`, {
      method: "PATCH",
      headers: authHeader,
      body: JSON.stringify({ status: "preparing" })
    });
    assert.strictEqual(r.status, 200);

    r = await fetch(base + "/api/admin/menu", {
      method: "POST",
      headers: authHeader,
      body: JSON.stringify({ name: "Cortado", category: "drinks", price: 3.75, description: "Balanced double espresso" })
    });
    assert.strictEqual(r.status, 201);
    const created = await r.json();

    r = await fetch(base + `/api/admin/menu/${created.item.id}`, { method: "DELETE", headers: authHeader });
    assert.strictEqual(r.status, 200);

    // Reject javascript: image URL
    r = await fetch(base + "/api/admin/menu", {
      method: "POST",
      headers: authHeader,
      body: JSON.stringify({ name: "Bad", category: "drinks", price: 3, description: "Bad URL", imageUrl: "javascript:alert(1)" })
    });
    assert.strictEqual(r.status, 400);

    // Logout revokes token
    r = await fetch(base + "/api/admin/logout", { method: "POST", headers: authHeader });
    assert.strictEqual(r.status, 200);
    r = await fetch(base + "/api/admin/stats", { headers: authHeader });
    assert.strictEqual(r.status, 401);

    console.log("ALL BACKEND SMOKE TESTS PASSED!");
  } finally {
    await new Promise((r) => app.close(r));
  }
}

run().catch((err) => {
  console.error("Smoke test failed:", err);
  process.exit(1);
});
