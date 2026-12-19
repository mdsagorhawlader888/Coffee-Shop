-- Local Coffee Shop — Seed Data (12 Signature Drinks & Pastries)

INSERT INTO menu_items (slug, name, category, price_cents, description, tasting_notes, serving_option, image_url) VALUES
  ('espresso', 'Espresso', 'drinks', 350, 'Rich and bold', 'Dark Cocoa · Roasted Almond', 'Hot · Single/Double', 'https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?auto=format&fit=crop&w=800&q=80'),
  ('latte', 'Latte', 'drinks', 450, 'Smooth with steamed milk', 'Velvety Milk · Sweet Caramel', 'Hot / Iced', 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=800&q=80'),
  ('cappuccino', 'Cappuccino', 'drinks', 400, 'Perfect foam balance', 'Toasted Hazelnut · Microfoam', 'Hot · 8oz', 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=800&q=80'),
  ('hot-chocolate', 'Hot Chocolate', 'drinks', 400, 'Rich and creamy', 'Belgian Dark Cocoa · Vanilla', 'Caffeine-Free', 'https://images.unsplash.com/photo-1447933601403-0c6688de566e?auto=format&fit=crop&w=800&q=80'),
  ('iced-coffee', 'Iced Coffee', 'drinks', 350, 'Refreshing cold brew', 'Crisp Citrus · Brown Sugar', 'Iced · 12oz', 'https://images.unsplash.com/photo-1498804103079-a6351b050096?auto=format&fit=crop&w=800&q=80'),
  ('chai-latte', 'Chai Latte', 'drinks', 450, 'Spiced tea blend', 'Cardamom · Cinnamon · Honey', 'Hot / Iced', 'https://images.unsplash.com/photo-1571934811356-5cc061b6821f?auto=format&fit=crop&w=800&q=80'),
  ('croissant', 'Croissant', 'pastries', 300, 'Flaky and buttery', 'Cultured Butter · Golden Crust', 'Baked 6 AM', 'https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&w=800&q=80'),
  ('blueberry-muffin', 'Blueberry Muffin', 'pastries', 350, 'Bursting with berries', 'Wild Blueberries · Sugar Crumb', 'Fresh Bake', 'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=800&q=80'),
  ('cinnamon-roll', 'Cinnamon Roll', 'pastries', 400, 'Sweet and gooey', 'Ceylon Cinnamon · Cream Glaze', 'Served Warm', 'https://images.unsplash.com/photo-1509365465985-25d11c17e812?auto=format&fit=crop&w=800&q=80'),
  ('chocolate-chip-cookie', 'Chocolate Chip Cookie', 'pastries', 250, 'Classic favorite', 'Sea Salt · Semi-Sweet Chunks', 'Soft Center', 'https://images.unsplash.com/photo-1499636136210-6f4ee915583e?auto=format&fit=crop&w=800&q=80'),
  ('scone', 'Scone', 'pastries', 300, 'Perfect with tea', 'Vanilla Bean · Tender Crumb', 'House Recipe', 'https://images.unsplash.com/photo-1558961363-fa8fdf82db35?auto=format&fit=crop&w=800&q=80'),
  ('danish-pastry', 'Danish Pastry', 'pastries', 350, 'Fruity and sweet', 'Seasonal Compote · Flaky Layers', 'Fresh Bake', 'https://images.unsplash.com/photo-1587241321921-91a834d6d191?auto=format&fit=crop&w=800&q=80');
