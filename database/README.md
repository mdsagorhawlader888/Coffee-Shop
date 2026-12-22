# Aether Coffee — MySQL Database

Pure **MySQL 8.x (InnoDB, `utf8mb4_unicode_ci`)** relational schema and idempotent seed data.

## Files
- `schema.sql` — 6 tables (`admins`, `admin_sessions`, `menu_items`, `orders`, `order_items`, `contact_messages`) with foreign keys and performance indexes.
- `seed.sql` — Idempotent seed (`INSERT ... ON DUPLICATE KEY UPDATE`) for all 12 signature drinks & pastries using the exact verified images from `frontend/menu.html`.

## Setup
Recommended (creates database, applies schema + seed + hashed Admin account automatically):
```bash
cd backend
npm run db:init
```
Manual import (XAMPP phpMyAdmin / MySQL CLI):
```bash
mysql -u root -p -e "CREATE DATABASE IF NOT EXISTS aether_coffee CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
mysql -u root -p aether_coffee < database/schema.sql
mysql -u root -p aether_coffee < database/seed.sql
```
