ALTER TABLE orders
  ADD COLUMN stock_released_at DATETIME NULL AFTER placed_at;
