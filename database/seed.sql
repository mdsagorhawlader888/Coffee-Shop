-- Aether Coffee — Idempotent MySQL Seed Data (12 Signature Drinks & Pastries)
-- Matches the exact verified imagery used in frontend/menu.html

INSERT INTO menu_items (slug, name, category, price_cents, description, tasting_notes, serving_option, image_url, is_available, sort_order) VALUES
  ('espresso', 'Espresso', 'drinks', 350, 'Rich and bold', 'Dark Cocoa · Roasted Almond', 'Hot · Single/Double', 'https://images.unsplash.com/photo-1753069490868-0b9d8b62b1b2?auto=format&fit=crop&w=800&q=85', 1, 1),
  ('latte', 'Latte', 'drinks', 450, 'Smooth with steamed milk', 'Velvety Milk · Sweet Caramel', 'Hot / Iced', 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=800&q=85', 1, 2),
  ('cappuccino', 'Cappuccino', 'drinks', 400, 'Perfect foam balance', 'Toasted Hazelnut · Microfoam', 'Hot · 8oz', 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=800&q=85', 1, 3),
  ('hot-chocolate', 'Hot Chocolate', 'drinks', 400, 'Rich and creamy', 'Belgian Dark Cocoa · Vanilla', 'Caffeine-Free', 'https://images.unsplash.com/photo-1577805947697-89e18249d767?auto=format&fit=crop&w=800&q=85', 1, 4),
  ('iced-coffee', 'Iced Coffee', 'drinks', 350, 'Refreshing cold brew', 'Crisp Citrus · Brown Sugar', 'Iced · 12oz', 'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=800&q=85', 1, 5),
  ('chai-latte', 'Chai Latte', 'drinks', 450, 'Spiced tea blend', 'Cardamom · Cinnamon · Honey', 'Hot / Iced', 'https://images.unsplash.com/photo-1571934811356-5cc061b6821f?auto=format&fit=crop&w=800&q=85', 1, 6),
  ('croissant', 'Croissant', 'pastries', 300, 'Flaky and buttery', 'Cultured Butter · Golden Crust', 'Baked 6 AM', 'https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&w=800&q=85', 1, 7),
  ('blueberry-muffin', 'Blueberry Muffin', 'pastries', 350, 'Bursting with berries', 'Wild Blueberries · Sugar Crumb', 'Fresh Bake', 'https://images.unsplash.com/photo-1558303420-f814d8a590f5?auto=format&fit=crop&w=800&q=85', 1, 8),
  ('cinnamon-roll', 'Cinnamon Roll', 'pastries', 400, 'Sweet and gooey', 'Ceylon Cinnamon · Cream Glaze', 'Served Warm', 'https://images.unsplash.com/photo-1509365465985-25d11c17e812?auto=format&fit=crop&w=800&q=85', 1, 9),
  ('chocolate-chip-cookie', 'Chocolate Chip Cookie', 'pastries', 250, 'Classic favorite', 'Sea Salt · Semi-Sweet Chunks', 'Soft Center', 'https://images.unsplash.com/photo-1499636136210-6f4ee915583e?auto=format&fit=crop&w=800&q=85', 1, 10),
  ('scone', 'Scone', 'pastries', 300, 'Perfect with tea', 'Vanilla Bean · Tender Crumb', 'House Recipe', 'assets/scone.jpg', 1, 11),
  ('danish-pastry', 'Danish Pastry', 'pastries', 350, 'Fruity and sweet', 'Seasonal Compote · Flaky Layers', 'Fresh Bake', 'https://images.unsplash.com/photo-1682263167429-0dbcf2c1e127?auto=format&fit=crop&w=800&q=85', 1, 12)
ON DUPLICATE KEY UPDATE
  name = VALUES(name),
  category = VALUES(category),
  price_cents = VALUES(price_cents),
  description = VALUES(description),
  tasting_notes = VALUES(tasting_notes),
  serving_option = VALUES(serving_option),
  image_url = VALUES(image_url),
  sort_order = VALUES(sort_order);
