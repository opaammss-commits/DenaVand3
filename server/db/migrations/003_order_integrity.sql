ALTER TABLE orders
  ADD COLUMN stock_reserved_at DATETIME NULL AFTER placed_at,
  ADD COLUMN stock_released_at DATETIME NULL AFTER stock_reserved_at;
