# Local Coffee Shop Website

A clean, responsive 5-page coffee shop & bakery website built with semantic HTML, CSS, and vanilla JavaScript, deployed on Cloudflare Pages with GitHub Auto-Deploy.

## Live Website
- **Production (GitHub Auto-Deploy):** https://coffee-shop-15s.pages.dev/
- **GitHub Repository:** https://github.com/mdsagorhawlader888/Coffee-Shop

## Project Structure
```text
Coffee Shop/
├── frontend/
│   ├── index.html      # Home (Hero Bento, Drinks & Pastries Carousels, Hours)
│   ├── about.html      # Our Story, Mission, Highlights, & Team
│   ├── menu.html       # 12 Menu Items, Category Filter, Live Search, & Order Bag
│   ├── gallery.html    # 6 Square Photos with Hover Zoom & Lightbox Carousel
│   ├── contact.html    # Contact Form, Info, & As-Sunnah Foundation Google Map
│   ├── style.css       # Roasted Espresso & Warm Oat Design System + Dark Mode
│   └── script.js       # Carousel, Search, Order Bag, Lightbox, Nav, & Form Logic
├── backend/            # Reserved for future backend APIs
└── database/           # Reserved for future database schemas
```

## Features
- Responsive across Mobile (`< 768px`), Tablet (`768–1024px`), and Desktop (`> 1024px`)
- Light & Dark Espresso Mode (`localStorage` persisted)
- Interactive Menu category filtering, live search, and Order Bag drawer
- Keyboard-accessible Gallery with swipe & arrow-key Lightbox carousel
- Contact form validation and embedded As-Sunnah Foundation Google Map
