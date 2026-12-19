# Local Coffee Shop Website

A clean, responsive 5-page coffee shop & bakery website built with semantic HTML, CSS, and vanilla JavaScript, deployed on Cloudflare Pages with GitHub Auto-Deploy — plus a relational SQL schema and zero-dependency Node.js REST API foundation.

## Live Website
- **Production (GitHub Auto-Deploy):** https://coffee-shop-15s.pages.dev/
- **GitHub Repository:** https://github.com/mdsagorhawlader888/Coffee-Shop

## Project Structure
```text
Coffee Shop/
├── frontend/
│   ├── index.html      # Home (Hero Bento, 4-Column Carousels, Highlights, Hours)
│   ├── about.html      # Editorial Story, Mission, Stats Strip, & Team
│   ├── menu.html       # 12 Boutique Cards, Filter, Search, & Persistent Order Bag
│   ├── gallery.html    # 6 Square Photos with Hover Zoom & Lightbox Carousel
│   ├── contact.html    # Contact Form, Info, & As-Sunnah Foundation Google Map
│   ├── 404.html        # Branded Not Found page (no Soft-404)
│   ├── style.css       # Roasted Espresso & Warm Oat Design System + Dark Mode
│   └── script.js       # Safe DOM Rendering, localStorage Bag, Carousel & Transitions
├── backend/
│   ├── package.json    # Backend scripts
│   └── server.js       # Zero-dependency Node REST API (/api/health, /api/menu, /api/contact, /api/orders)
└── database/
    ├── schema.sql      # Relational schema (menu_items, contact_messages, orders, order_items)
    └── seed.sql        # Seed data for all 12 signature Drinks & Pastries
```

## Run Backend API Locally
```bash
cd backend
npm start
```
Endpoints:
- `GET /api/health`
- `GET /api/menu`
- `POST /api/contact`
- `POST /api/orders`

> Note: `frontend/` runs standalone on Cloudflare Pages. For persistent production storage, import `database/schema.sql` and `database/seed.sql` into PostgreSQL, SQLite, or Cloudflare D1.
