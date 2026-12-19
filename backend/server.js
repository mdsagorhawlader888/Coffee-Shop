const http = require("http");
const crypto = require("crypto");

const PORT = Number(process.env.PORT) || 3001;

const MENU_ITEMS = [
  { id: 1, name: "Espresso", category: "drinks", price: 3.5, description: "Rich and bold" },
  { id: 2, name: "Latte", category: "drinks", price: 4.5, description: "Smooth with steamed milk" },
  { id: 3, name: "Cappuccino", category: "drinks", price: 4.0, description: "Perfect foam balance" },
  { id: 4, name: "Hot Chocolate", category: "drinks", price: 4.0, description: "Rich and creamy" },
  { id: 5, name: "Iced Coffee", category: "drinks", price: 3.5, description: "Refreshing cold brew" },
  { id: 6, name: "Chai Latte", category: "drinks", price: 4.5, description: "Spiced tea blend" },
  { id: 7, name: "Croissant", category: "pastries", price: 3.0, description: "Flaky and buttery" },
  { id: 8, name: "Blueberry Muffin", category: "pastries", price: 3.5, description: "Bursting with berries" },
  { id: 9, name: "Cinnamon Roll", category: "pastries", price: 4.0, description: "Sweet and gooey" },
  { id: 10, name: "Chocolate Chip Cookie", category: "pastries", price: 2.5, description: "Classic favorite" },
  { id: 11, name: "Scone", category: "pastries", price: 3.0, description: "Perfect with tea" },
  { id: 12, name: "Danish Pastry", category: "pastries", price: 3.5, description: "Fruity and sweet" }
];

const contactMessages = [];
const orders = [];

function sendJson(res, status, payload) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type"
  });
  res.end(JSON.stringify(payload));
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

const server = http.createServer(async (req, res) => {
  const url = (req.url || "/").split("?")[0];

  if (req.method === "OPTIONS") {
    return sendJson(res, 204, {});
  }

  if (req.method === "GET" && url === "/api/health") {
    return sendJson(res, 200, { status: "ok", service: "local-coffee-shop-api" });
  }

  if (req.method === "GET" && url === "/api/menu") {
    return sendJson(res, 200, { items: MENU_ITEMS });
  }

  if (req.method === "POST" && url === "/api/contact") {
    try {
      const body = await readJsonBody(req);
      const name = cleanText(body.name, 120);
      const email = cleanText(body.email, 180);
      const subject = cleanText(body.subject, 180);
      const message = cleanText(body.message, 2000);

      if (!name || !email || !email.includes("@") || !subject || !message) {
        return sendJson(res, 400, { error: "All fields with a valid email are required." });
      }

      const record = {
        id: contactMessages.length + 1,
        name,
        email,
        subject,
        message,
        createdAt: new Date().toISOString()
      };
      contactMessages.push(record);
      return sendJson(res, 201, { ok: true, id: record.id });
    } catch (err) {
      return sendJson(res, 400, { error: err.message });
    }
  }

  if (req.method === "POST" && url === "/api/orders") {
    try {
      const body = await readJsonBody(req);
      const items = Array.isArray(body.items) ? body.items : [];
      if (items.length === 0) {
        return sendJson(res, 400, { error: "Order must include at least one item." });
      }

      let total = 0;
      const validated = [];
      for (const entry of items) {
        const match = MENU_ITEMS.find((m) => m.name === entry.name);
        const qty = Number.isInteger(entry.qty) && entry.qty > 0 && entry.qty <= 50 ? entry.qty : 0;
        if (!match || qty === 0) {
          return sendJson(res, 400, { error: "Invalid menu item or quantity." });
        }
        total += match.price * qty;
        validated.push({ name: match.name, unitPrice: match.price, qty });
      }

      const orderCode = "LCS-" + crypto.randomBytes(3).toString("hex").toUpperCase();
      const order = {
        orderCode,
        items: validated,
        total: Number(total.toFixed(2)),
        status: "received",
        createdAt: new Date().toISOString()
      };
      orders.push(order);
      return sendJson(res, 201, { ok: true, order });
    } catch (err) {
      return sendJson(res, 400, { error: err.message });
    }
  }

  return sendJson(res, 404, { error: "Not found" });
});

if (require.main === module) {
  server.listen(PORT, "127.0.0.1", () => {
    console.log("Local Coffee Shop API running on http://127.0.0.1:" + PORT);
  });
}

module.exports = { server, MENU_ITEMS };
