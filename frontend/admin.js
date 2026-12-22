(function () {
  "use strict";

  const TOKEN_KEY = "aether-admin-token";
  const STATUS_OPTIONS = ["received", "preparing", "ready", "completed", "cancelled"];
  const VIEW_META = {
    overview: { title: "Overview", sub: "Live MySQL store summary" },
    orders: { title: "Orders", sub: "Track incoming orders and update kitchen status" },
    menu: { title: "Menu Manager", sub: "Add, edit, toggle, or remove drinks and pastries" },
    messages: { title: "Messages", sub: "Guest inquiries submitted from the Contact page" }
  };

  let state = {
    view: "overview",
    token: readStorage(TOKEN_KEY),
    admin: null,
    orderFilter: "all",
    orderQuery: "",
    menuCat: "all",
    menuQuery: "",
    msgFilter: "all",
    orders: [],
    menuItems: [],
    messages: [],
    pendingConfirm: null
  };

  function readStorage(key) {
    try { return localStorage.getItem(key) || ""; } catch { return ""; }
  }

  function writeStorage(key, val) {
    try {
      if (val) localStorage.setItem(key, val);
      else localStorage.removeItem(key);
    } catch {}
  }

  function apiBase() {
    return (window.AETHER_API_BASE || "").replace(/\/+$/, "");
  }

  function toast(message, isError = false) {
    const stack = document.getElementById("toast-stack");
    if (!stack) return;
    const el = document.createElement("div");
    el.className = "toast" + (isError ? " is-error" : "");
    el.textContent = message;
    stack.appendChild(el);
    setTimeout(() => { el.remove(); }, 3200);
  }

  function formatMoney(n) {
    return "$" + (Number(n) || 0).toFixed(2);
  }

  function formatDate(raw) {
    if (!raw) return "—";
    const dt = new Date(raw);
    if (Number.isNaN(dt.getTime())) return String(raw).slice(0, 16);
    return dt.toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
  }

  function clearEl(el) {
    while (el && el.firstChild) el.removeChild(el.firstChild);
  }

  function el(tag, attrs = {}, text = "") {
    const node = document.createElement(tag);
    Object.keys(attrs).forEach((k) => {
      if (k === "className") node.className = attrs[k];
      else if (k === "dataset") Object.assign(node.dataset, attrs[k]);
      else node.setAttribute(k, attrs[k]);
    });
    if (text) node.textContent = text;
    return node;
  }

  function debounce(fn, wait) {
    let t = null;
    return function (...args) {
      clearTimeout(t);
      t = setTimeout(() => fn.apply(this, args), wait);
    };
  }

  async function apiFetch(path, options = {}) {
    const base = apiBase();
    if (!base) {
      throw new Error("Backend API URL is not configured yet.");
    }
    const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
    if (state.token) headers.Authorization = "Bearer " + state.token;
    const res = await fetch(base + path, { ...options, headers });
    let data = {};
    try { data = await res.json(); } catch {}
    if (res.status === 401 && path !== "/api/admin/login") {
      signOutLocal("Session expired. Please sign in again.");
      throw new Error(data.error || "Unauthorized");
    }
    if (!res.ok) {
      throw new Error(data.error || "Request failed (" + res.status + ")");
    }
    return data;
  }

  // ====================
  // Theme & Mobile Nav
  // ====================

  const themeBtn = document.getElementById("theme-toggle");
  if (themeBtn) {
    themeBtn.addEventListener("click", () => {
      const dark = document.documentElement.getAttribute("data-theme") === "dark";
      if (dark) {
        document.documentElement.removeAttribute("data-theme");
        writeStorage("coffee-theme", "light");
      } else {
        document.documentElement.setAttribute("data-theme", "dark");
        writeStorage("coffee-theme", "dark");
      }
    });
  }

  const sidebar = document.getElementById("sidebar");
  const sidebarBackdrop = document.getElementById("sidebar-backdrop");
  const mobileMenuBtn = document.getElementById("mobile-menu-btn");

  function setSidebarOpen(open) {
    if (sidebar) sidebar.classList.toggle("is-open", open);
    if (sidebarBackdrop) sidebarBackdrop.classList.toggle("is-open", open);
  }
  if (mobileMenuBtn) mobileMenuBtn.addEventListener("click", () => setSidebarOpen(true));
  if (sidebarBackdrop) sidebarBackdrop.addEventListener("click", () => setSidebarOpen(false));

  // ====================
  // Auth & Health Check
  // ====================

  const authScreen = document.getElementById("auth-screen");
  const adminShell = document.getElementById("admin-shell");
  const authStatusDot = document.getElementById("auth-status-dot");
  const authStatusText = document.getElementById("auth-status-text");
  const connDot = document.getElementById("conn-dot");
  const connLabel = document.getElementById("conn-label");

  async function checkApiHealth() {
    const base = apiBase();
    if (!base) {
      authStatusDot.className = "status-dot is-offline";
      authStatusText.textContent = "API URL not set — configure below to connect MySQL backend.";
      connDot.className = "status-dot is-offline";
      connLabel.textContent = "API Unset";
      return false;
    }
    try {
      const res = await fetch(base + "/api/health");
      const data = await res.json();
      if (res.ok && data.db === "connected") {
        authStatusDot.className = "status-dot is-online";
        authStatusText.textContent = "Connected to Aether Coffee MySQL API";
        connDot.className = "status-dot is-online";
        connLabel.textContent = "MySQL Live";
        return true;
      }
      throw new Error("DB disconnected");
    } catch {
      authStatusDot.className = "status-dot is-offline";
      authStatusText.textContent = "API offline at " + base + " (start backend & MySQL)";
      connDot.className = "status-dot is-offline";
      connLabel.textContent = "Offline";
      return false;
    }
  }

  function showAuth() {
    authScreen.classList.remove("hidden");
    adminShell.classList.add("hidden");
  }

  function showShell() {
    authScreen.classList.add("hidden");
    adminShell.classList.remove("hidden");
    if (state.admin) {
      document.getElementById("admin-name").textContent = state.admin.name || "Store Admin";
      document.getElementById("admin-email").textContent = state.admin.email || "";
      document.getElementById("admin-avatar").textContent = (state.admin.name || "A").charAt(0).toUpperCase();
    }
  }

  function signOutLocal(notice) {
    state.token = "";
    state.admin = null;
    writeStorage(TOKEN_KEY, "");
    showAuth();
    if (notice) toast(notice, true);
  }

  document.getElementById("api-config-toggle").addEventListener("click", () => {
    const box = document.getElementById("api-config-box");
    box.classList.toggle("hidden");
    document.getElementById("api-url-input").value = apiBase();
  });

  document.getElementById("api-url-save").addEventListener("click", () => {
    const val = document.getElementById("api-url-input").value.trim().replace(/\/+$/, "");
    writeStorage("aether-api-base", val);
    window.AETHER_API_BASE = val;
    toast("API URL updated");
    checkApiHealth();
  });

  document.getElementById("login-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const errBox = document.getElementById("login-error");
    const submitBtn = document.getElementById("login-submit");
    errBox.classList.remove("visible");

    const email = document.getElementById("login-email").value.trim();
    const password = document.getElementById("login-password").value;
    submitBtn.disabled = true;
    submitBtn.textContent = "Signing in…";

    try {
      const data = await apiFetch("/api/admin/login", {
        method: "POST",
        body: JSON.stringify({ email, password })
      });
      state.token = data.token;
      state.admin = data.admin;
      writeStorage(TOKEN_KEY, data.token);
      showShell();
      await loadView(state.view);
      toast("Welcome back, " + (data.admin.name || "Admin"));
    } catch (err) {
      errBox.textContent = err.message;
      errBox.classList.add("visible");
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "Sign In";
    }
  });

  document.getElementById("logout-btn").addEventListener("click", async () => {
    try { await apiFetch("/api/admin/logout", { method: "POST" }); } catch {}
    signOutLocal();
    toast("Signed out safely");
  });

  // ====================
  // View Switching
  // ====================

  function switchView(viewName) {
    if (!VIEW_META[viewName]) return;
    state.view = viewName;
    document.getElementById("view-title").textContent = VIEW_META[viewName].title;
    document.getElementById("view-subtitle").textContent = VIEW_META[viewName].sub;

    document.querySelectorAll(".nav-item").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.view === viewName);
    });
    document.querySelectorAll(".panel-view").forEach((panel) => {
      panel.classList.toggle("is-active", panel.id === "view-" + viewName);
    });
    setSidebarOpen(false);
    loadView(viewName);
  }

  document.querySelectorAll(".nav-item").forEach((btn) => {
    btn.addEventListener("click", () => switchView(btn.dataset.view));
  });
  document.querySelectorAll("[data-jump]").forEach((btn) => {
    btn.addEventListener("click", () => switchView(btn.dataset.jump));
  });
  document.getElementById("refresh-btn").addEventListener("click", () => {
    checkApiHealth();
    loadView(state.view);
    toast("Refreshed");
  });

  async function loadView(view) {
    if (!state.token) return;
    try {
      if (view === "overview") await loadOverview();
      else if (view === "orders") await loadOrders();
      else if (view === "menu") await loadMenu();
      else if (view === "messages") await loadMessages();
    } catch (err) {
      toast(err.message, true);
    }
  }

  function updateBadges(kpis) {
    const ob = document.getElementById("nav-orders-badge");
    const mb = document.getElementById("nav-messages-badge");
    if (ob) {
      ob.textContent = String(kpis.openOrders || 0);
      ob.hidden = !(kpis.openOrders > 0);
    }
    if (mb) {
      mb.textContent = String(kpis.unreadMessages || 0);
      mb.hidden = !(kpis.unreadMessages > 0);
    }
  }

  // ====================
  // View: Overview
  // ====================

  async function loadOverview() {
    const data = await apiFetch("/api/admin/stats");
    const k = data.kpis;
    updateBadges(k);

    document.getElementById("kpi-revenue").textContent = formatMoney(k.totalRevenue);
    document.getElementById("kpi-orders").textContent = String(k.totalOrders);
    document.getElementById("kpi-orders-meta").textContent = k.openOrders + " open right now";
    document.getElementById("kpi-menu").textContent = String(k.activeMenuItems);
    document.getElementById("kpi-menu-meta").textContent = k.totalMenuItems + " total items";
    document.getElementById("kpi-messages").textContent = String(k.unreadMessages);
    document.getElementById("kpi-messages-meta").textContent = k.totalMessages + " total inquiries";

    renderRevenueChart(data.dailySeries || []);
    renderTopItems(data.topItems || []);
    renderRecentOrders(data.recentOrders || []);
  }

  function renderRevenueChart(series) {
    const wrap = document.getElementById("revenue-chart");
    clearEl(wrap);
    if (!series.length) {
      wrap.appendChild(el("p", { className: "empty-state" }, "No order data yet for the past 7 days."));
      return;
    }

    const ns = "http://www.w3.org/2000/svg";
    const W = 560;
    const H = 210;
    const padX = 28;
    const padTop = 24;
    const padBottom = 34;
    const maxVal = Math.max(...series.map((s) => s.revenue), 10);
    const slotW = (W - padX * 2) / series.length;
    const barW = Math.min(44, slotW * 0.56);

    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.setAttribute("class", "chart-svg");

    const baseLine = document.createElementNS(ns, "line");
    baseLine.setAttribute("x1", padX);
    baseLine.setAttribute("x2", W - padX);
    baseLine.setAttribute("y1", H - padBottom);
    baseLine.setAttribute("y2", H - padBottom);
    baseLine.setAttribute("stroke", "currentColor");
    baseLine.setAttribute("stroke-opacity", "0.18");
    svg.appendChild(baseLine);

    series.forEach((pt, idx) => {
      const h = Math.max(4, ((pt.revenue / maxVal) * (H - padTop - padBottom)));
      const x = padX + idx * slotW + (slotW - barW) / 2;
      const y = H - padBottom - h;

      const rect = document.createElementNS(ns, "rect");
      rect.setAttribute("x", x.toFixed(1));
      rect.setAttribute("y", y.toFixed(1));
      rect.setAttribute("width", barW.toFixed(1));
      rect.setAttribute("height", h.toFixed(1));
      rect.setAttribute("fill", "#8B6A42");
      svg.appendChild(rect);

      const valTxt = document.createElementNS(ns, "text");
      valTxt.setAttribute("x", (x + barW / 2).toFixed(1));
      valTxt.setAttribute("y", (y - 6).toFixed(1));
      valTxt.setAttribute("text-anchor", "middle");
      valTxt.setAttribute("fill", "currentColor");
      valTxt.setAttribute("font-size", "11");
      valTxt.textContent = "$" + pt.revenue.toFixed(0);
      svg.appendChild(valTxt);

      const dayTxt = document.createElementNS(ns, "text");
      dayTxt.setAttribute("x", (x + barW / 2).toFixed(1));
      dayTxt.setAttribute("y", H - 12);
      dayTxt.setAttribute("text-anchor", "middle");
      dayTxt.setAttribute("fill", "currentColor");
      dayTxt.setAttribute("opacity", "0.65");
      dayTxt.setAttribute("font-size", "11");
      dayTxt.textContent = pt.day.slice(5);
      svg.appendChild(dayTxt);
    });

    wrap.appendChild(svg);
  }

  function renderTopItems(items) {
    const list = document.getElementById("top-items-list");
    clearEl(list);
    if (!items.length) {
      list.appendChild(el("li", { className: "empty-state" }, "Orders will populate top items."));
      return;
    }
    const maxQty = Math.max(...items.map((i) => i.qty), 1);
    items.forEach((item) => {
      const li = el("li");
      const meta = el("div", { className: "top-row-meta" });
      meta.appendChild(el("span", {}, item.name));
      meta.appendChild(el("strong", {}, item.qty + " sold · " + formatMoney(item.revenue)));
      const track = el("div", { className: "top-bar-track" });
      const fill = el("div", { className: "top-bar-fill" });
      fill.style.width = ((item.qty / maxQty) * 100).toFixed(1) + "%";
      track.appendChild(fill);
      li.appendChild(meta);
      li.appendChild(track);
      list.appendChild(li);
    });
  }

  function renderRecentOrders(orders) {
    const tbody = document.getElementById("recent-orders-body");
    clearEl(tbody);
    if (!orders.length) {
      const tr = el("tr");
      tr.appendChild(el("td", { colspan: "5", className: "empty-state" }, "No orders received yet."));
      tbody.appendChild(tr);
      return;
    }
    orders.forEach((o) => {
      const tr = el("tr");
      tr.appendChild(el("td", {}, o.orderCode));
      tr.appendChild(el("td", {}, o.customerName));
      const statusTd = el("td");
      statusTd.appendChild(el("span", { className: "status-badge status-" + o.status }, o.status));
      tr.appendChild(statusTd);
      tr.appendChild(el("td", {}, formatDate(o.createdAt)));
      tr.appendChild(el("td", { className: "align-right" }, formatMoney(o.total)));
      tbody.appendChild(tr);
    });
  }

  // ====================
  // View: Orders
  // ====================

  async function loadOrders() {
    const params = new URLSearchParams();
    if (state.orderFilter && state.orderFilter !== "all") params.set("status", state.orderFilter);
    if (state.orderQuery) params.set("q", state.orderQuery);
    const data = await apiFetch("/api/admin/orders?" + params.toString());
    state.orders = data.orders || [];
    renderOrders();
  }

  function renderOrders() {
    const tbody = document.getElementById("orders-body");
    clearEl(tbody);
    if (!state.orders.length) {
      const tr = el("tr");
      tr.appendChild(el("td", { colspan: "6", className: "empty-state" }, "No orders match this filter."));
      tbody.appendChild(tr);
      return;
    }
    state.orders.forEach((o) => {
      const tr = el("tr");
      tr.appendChild(el("td", {}, o.orderCode));
      tr.appendChild(el("td", {}, o.customerName));
      const itemCount = (o.items || []).reduce((acc, i) => acc + i.qty, 0);
      tr.appendChild(el("td", {}, itemCount + (itemCount === 1 ? " item" : " items")));

      const statusTd = el("td");
      const sel = el("select", { className: "status-select", "aria-label": "Status for " + o.orderCode });
      STATUS_OPTIONS.forEach((s) => {
        const opt = el("option", { value: s }, s.charAt(0).toUpperCase() + s.slice(1));
        if (s === o.status) opt.selected = true;
        sel.appendChild(opt);
      });
      sel.addEventListener("change", async () => {
        const prev = o.status;
        const next = sel.value;
        o.status = next;
        try {
          await apiFetch("/api/admin/orders/" + o.id + "/status", {
            method: "PATCH",
            body: JSON.stringify({ status: next })
          });
          toast("Order " + o.orderCode + " marked " + next);
        } catch (err) {
          o.status = prev;
          sel.value = prev;
          toast(err.message, true);
        }
      });
      statusTd.appendChild(sel);
      tr.appendChild(statusTd);

      tr.appendChild(el("td", { className: "align-right" }, formatMoney(o.total)));

      const actTd = el("td", { className: "align-right" });
      const viewBtn = el("button", { type: "button", className: "mini-btn" }, "View");
      viewBtn.addEventListener("click", () => openOrderDrawer(o));
      actTd.appendChild(viewBtn);
      tr.appendChild(actTd);
      tbody.appendChild(tr);
    });
  }

  function openOrderDrawer(order) {
    document.getElementById("drawer-order-code").textContent = order.orderCode;
    const body = document.getElementById("order-drawer-body");
    clearEl(body);
    body.appendChild(el("p", { className: "msg-meta" }, "Guest: " + order.customerName + (order.customerPhone ? " · " + order.customerPhone : "")));
    body.appendChild(el("p", { className: "msg-meta" }, "Placed: " + formatDate(order.createdAt)));
    body.appendChild(el("span", { className: "status-badge status-" + order.status }, order.status));

    const ul = el("ul", { className: "detail-list" });
    (order.items || []).forEach((line) => {
      const li = el("li");
      li.appendChild(el("span", {}, line.qty + " × " + line.name));
      li.appendChild(el("strong", {}, formatMoney(line.unitPrice * line.qty)));
      ul.appendChild(li);
    });
    const totalLi = el("li");
    totalLi.appendChild(el("strong", {}, "Total"));
    totalLi.appendChild(el("strong", {}, formatMoney(order.total)));
    ul.appendChild(totalLi);
    body.appendChild(ul);

    if (order.notes) {
      body.appendChild(el("p", { className: "msg-meta" }, "Note: " + order.notes));
    }
    const overlay = document.getElementById("order-drawer-overlay");
    overlay.classList.add("is-open");
    overlay.setAttribute("aria-hidden", "false");
  }

  function closeOrderDrawer() {
    const overlay = document.getElementById("order-drawer-overlay");
    overlay.classList.remove("is-open");
    overlay.setAttribute("aria-hidden", "true");
  }

  document.getElementById("order-drawer-close").addEventListener("click", closeOrderDrawer);
  document.getElementById("order-drawer-overlay").addEventListener("click", (e) => {
    if (e.target.id === "order-drawer-overlay") closeOrderDrawer();
  });

  document.querySelectorAll("#order-status-filters .pill").forEach((pill) => {
    pill.addEventListener("click", () => {
      document.querySelectorAll("#order-status-filters .pill").forEach((p) => p.classList.remove("is-active"));
      pill.classList.add("is-active");
      state.orderFilter = pill.dataset.status;
      loadOrders();
    });
  });

  document.getElementById("orders-search").addEventListener("input", debounce((e) => {
    state.orderQuery = e.target.value.trim();
    loadOrders();
  }, 220));

  // ====================
  // View: Menu Manager
  // ====================

  async function loadMenu() {
    const data = await apiFetch("/api/admin/menu");
    state.menuItems = data.items || [];
    renderMenuGrid();
  }

  function renderMenuGrid() {
    const grid = document.getElementById("menu-admin-grid");
    clearEl(grid);
    const q = state.menuQuery.toLowerCase();
    const filtered = state.menuItems.filter((item) => {
      const catOk = state.menuCat === "all" || item.category === state.menuCat;
      const qOk = !q || item.name.toLowerCase().includes(q) || item.description.toLowerCase().includes(q);
      return catOk && qOk;
    });

    if (!filtered.length) {
      grid.appendChild(el("p", { className: "empty-state" }, "No menu items found."));
      return;
    }

    filtered.forEach((item) => {
      const card = el("article", { className: "menu-admin-card" + (item.isAvailable ? "" : " is-unavailable") });
      const media = el("div", { className: "menu-admin-media" });
      if (item.imageUrl) {
        media.appendChild(el("img", { src: item.imageUrl, alt: item.name, loading: "lazy" }));
      }
      card.appendChild(media);

      const body = el("div", { className: "menu-admin-body" });
      body.appendChild(el("span", { className: "menu-admin-cat" }, item.category + (item.isAvailable ? "" : " · hidden")));
      const head = el("div", { className: "menu-admin-head" });
      head.appendChild(el("h3", {}, item.name));
      head.appendChild(el("strong", { className: "tabular" }, formatMoney(item.price)));
      body.appendChild(head);
      body.appendChild(el("p", { className: "menu-admin-desc" }, item.description));

      const foot = el("div", { className: "menu-admin-foot" });
      const toggleBtn = el("button", { type: "button", className: "mini-btn" }, item.isAvailable ? "Hide" : "Show");
      toggleBtn.addEventListener("click", async () => {
        const nextAvail = !item.isAvailable;
        item.isAvailable = nextAvail;
        renderMenuGrid();
        try {
          await apiFetch("/api/admin/menu/" + item.id, {
            method: "PUT",
            body: JSON.stringify({ ...item, isAvailable: nextAvail })
          });
          toast(item.name + (nextAvail ? " is now visible" : " hidden from menu"));
        } catch (err) {
          item.isAvailable = !nextAvail;
          renderMenuGrid();
          toast(err.message, true);
        }
      });

      const rightBtns = el("div", { className: "mini-actions" });
      const editBtn = el("button", { type: "button", className: "mini-btn" }, "Edit");
      editBtn.addEventListener("click", () => openMenuEditor(item));
      const delBtn = el("button", { type: "button", className: "mini-btn danger" }, "Delete");
      delBtn.addEventListener("click", () => confirmAction("Delete " + item.name + "?", "This removes the item permanently from MySQL.", async () => {
        await apiFetch("/api/admin/menu/" + item.id, { method: "DELETE" });
        state.menuItems = state.menuItems.filter((x) => x.id !== item.id);
        renderMenuGrid();
        toast("Deleted " + item.name);
      }));
      rightBtns.appendChild(editBtn);
      rightBtns.appendChild(delBtn);

      foot.appendChild(toggleBtn);
      foot.appendChild(rightBtns);
      body.appendChild(foot);
      card.appendChild(body);
      grid.appendChild(card);
    });
  }

  function openMenuEditor(item = null) {
    document.getElementById("menu-drawer-title").textContent = item ? "Edit Menu Item" : "New Menu Item";
    document.getElementById("menu-item-id").value = item ? String(item.id) : "";
    document.getElementById("menu-name").value = item ? item.name : "";
    document.getElementById("menu-category").value = item ? item.category : "drinks";
    document.getElementById("menu-price").value = item ? item.price.toFixed(2) : "";
    document.getElementById("menu-desc").value = item ? item.description : "";
    document.getElementById("menu-notes").value = item ? item.tastingNotes : "";
    document.getElementById("menu-serving").value = item ? item.servingOption : "";
    document.getElementById("menu-sort").value = item ? String(item.sortOrder) : "10";
    document.getElementById("menu-image").value = item ? item.imageUrl : "";
    document.getElementById("menu-available").checked = item ? item.isAvailable : true;
    const overlay = document.getElementById("menu-drawer-overlay");
    overlay.classList.add("is-open");
    overlay.setAttribute("aria-hidden", "false");
  }

  function closeMenuEditor() {
    const overlay = document.getElementById("menu-drawer-overlay");
    overlay.classList.remove("is-open");
    overlay.setAttribute("aria-hidden", "true");
  }

  document.getElementById("add-menu-btn").addEventListener("click", () => openMenuEditor(null));
  document.getElementById("menu-drawer-close").addEventListener("click", closeMenuEditor);
  document.getElementById("menu-cancel-btn").addEventListener("click", closeMenuEditor);
  document.getElementById("menu-drawer-overlay").addEventListener("click", (e) => {
    if (e.target.id === "menu-drawer-overlay") closeMenuEditor();
  });

  document.getElementById("menu-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const id = document.getElementById("menu-item-id").value;
    const payload = {
      name: document.getElementById("menu-name").value.trim(),
      category: document.getElementById("menu-category").value,
      price: Number(document.getElementById("menu-price").value),
      description: document.getElementById("menu-desc").value.trim(),
      tastingNotes: document.getElementById("menu-notes").value.trim(),
      servingOption: document.getElementById("menu-serving").value.trim(),
      sortOrder: Number(document.getElementById("menu-sort").value) || 0,
      imageUrl: document.getElementById("menu-image").value.trim(),
      isAvailable: document.getElementById("menu-available").checked
    };

    try {
      if (id) {
        await apiFetch("/api/admin/menu/" + id, { method: "PUT", body: JSON.stringify(payload) });
        toast("Menu item updated");
      } else {
        await apiFetch("/api/admin/menu", { method: "POST", body: JSON.stringify(payload) });
        toast("Menu item added");
      }
      closeMenuEditor();
      await loadMenu();
    } catch (err) {
      toast(err.message, true);
    }
  });

  document.querySelectorAll("#menu-category-filters .pill").forEach((pill) => {
    pill.addEventListener("click", () => {
      document.querySelectorAll("#menu-category-filters .pill").forEach((p) => p.classList.remove("is-active"));
      pill.classList.add("is-active");
      state.menuCat = pill.dataset.cat;
      renderMenuGrid();
    });
  });

  document.getElementById("menu-search").addEventListener("input", debounce((e) => {
    state.menuQuery = e.target.value.trim();
    renderMenuGrid();
  }, 180));

  // ====================
  // View: Messages
  // ====================

  async function loadMessages() {
    const data = await apiFetch("/api/admin/messages?filter=" + encodeURIComponent(state.msgFilter));
    state.messages = data.messages || [];
    renderMessages();
  }

  function renderMessages() {
    const list = document.getElementById("messages-list");
    clearEl(list);
    if (!state.messages.length) {
      list.appendChild(el("p", { className: "empty-state" }, "No inquiries in this view."));
      return;
    }

    state.messages.forEach((m) => {
      const card = el("article", { className: "msg-card" + (m.isRead ? "" : " is-unread") });
      const head = el("div", { className: "msg-head" });
      head.appendChild(el("h3", { className: "msg-subject" }, m.subject));
      head.appendChild(el("span", { className: "status-badge " + (m.isRead ? "status-completed" : "status-received") }, m.isRead ? "Read" : "Unread"));
      card.appendChild(head);
      card.appendChild(el("p", { className: "msg-meta" }, m.name + " · " + m.email + " · " + formatDate(m.createdAt)));
      card.appendChild(el("p", { className: "msg-body" }, m.message));

      const actions = el("div", { className: "msg-actions" });
      const readBtn = el("button", { type: "button", className: "mini-btn" }, m.isRead ? "Mark Unread" : "Mark Read");
      readBtn.addEventListener("click", async () => {
        const next = !m.isRead;
        try {
          await apiFetch("/api/admin/messages/" + m.id + "/read", { method: "PATCH", body: JSON.stringify({ isRead: next }) });
          m.isRead = next;
          renderMessages();
          toast(next ? "Marked as read" : "Marked as unread");
        } catch (err) {
          toast(err.message, true);
        }
      });

      const replyLink = el("a", {
        href: "mailto:" + m.email + "?subject=" + encodeURIComponent("Re: " + m.subject),
        className: "mini-btn",
        style: "text-decoration:none;"
      }, "Reply");

      const delBtn = el("button", { type: "button", className: "mini-btn danger" }, "Delete");
      delBtn.addEventListener("click", () => confirmAction("Delete message?", "This inquiry from " + m.name + " will be deleted.", async () => {
        await apiFetch("/api/admin/messages/" + m.id, { method: "DELETE" });
        state.messages = state.messages.filter((x) => x.id !== m.id);
        renderMessages();
        toast("Message deleted");
      }));

      actions.appendChild(readBtn);
      actions.appendChild(replyLink);
      actions.appendChild(delBtn);
      card.appendChild(actions);
      list.appendChild(card);
    });
  }

  document.querySelectorAll("#message-filters .pill").forEach((pill) => {
    pill.addEventListener("click", () => {
      document.querySelectorAll("#message-filters .pill").forEach((p) => p.classList.remove("is-active"));
      pill.classList.add("is-active");
      state.msgFilter = pill.dataset.filter;
      loadMessages();
    });
  });

  // ====================
  // Confirm Delete Modal
  // ====================

  function confirmAction(title, desc, onConfirm) {
    document.getElementById("confirm-title").textContent = title;
    document.getElementById("confirm-desc").textContent = desc;
    state.pendingConfirm = onConfirm;
    const overlay = document.getElementById("confirm-overlay");
    overlay.classList.add("is-open");
    overlay.setAttribute("aria-hidden", "false");
  }

  function closeConfirm() {
    state.pendingConfirm = null;
    const overlay = document.getElementById("confirm-overlay");
    overlay.classList.remove("is-open");
    overlay.setAttribute("aria-hidden", "true");
  }

  document.getElementById("confirm-cancel").addEventListener("click", closeConfirm);
  document.getElementById("confirm-overlay").addEventListener("click", (e) => {
    if (e.target.id === "confirm-overlay") closeConfirm();
  });
  document.getElementById("confirm-ok").addEventListener("click", async () => {
    const fn = state.pendingConfirm;
    closeConfirm();
    if (!fn) return;
    try { await fn(); } catch (err) { toast(err.message, true); }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeOrderDrawer();
      closeMenuEditor();
      closeConfirm();
      setSidebarOpen(false);
    }
  });

  // ====================
  // Boot
  // ====================

  async function init() {
    await checkApiHealth();
    if (state.token && apiBase()) {
      try {
        const data = await apiFetch("/api/admin/me");
        state.admin = data.admin;
        showShell();
        await loadOverview();
        return;
      } catch {
        signOutLocal();
        return;
      }
    }
    showAuth();
  }

  init();
})();
