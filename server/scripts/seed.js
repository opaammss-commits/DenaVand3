import 'dotenv/config';
import mysql from 'mysql2/promise';
import { INITIAL_PRODUCTS } from '../../data/products.js';
import { INITIAL_CATEGORIES } from '../../data/categories.js';

const required = ['DB_HOST', 'DB_NAME', 'DB_USER', 'DB_PASSWORD'];
const missing = required.filter((key) => !process.env[key]);
if (missing.length) {
  throw new Error(`Missing required database environment variables: ${missing.join(', ')}`);
}

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number.parseInt(process.env.DB_PORT || '3306', 10),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  charset: 'utf8mb4',
  connectionLimit: 2
});

const connection = await pool.getConnection();

try {
  await connection.beginTransaction();

  for (const category of INITIAL_CATEGORIES) {
    await connection.execute(
      `INSERT INTO categories (id, slug, name, parent_id, sort_order, is_active, payload)
       VALUES (?, ?, ?, ?, ?, 1, ?)
       ON DUPLICATE KEY UPDATE slug = VALUES(slug), name = VALUES(name),
       parent_id = VALUES(parent_id), sort_order = VALUES(sort_order),
       is_active = 1, payload = VALUES(payload)`,
      [
        category.id,
        category.slug,
        category.name,
        category.parentId || null,
        Number(category.order || 0),
        JSON.stringify(category)
      ]
    );
  }

  for (const product of INITIAL_PRODUCTS) {
    await connection.execute(
      `INSERT INTO products (id, sku, slug, title, category_id, price, stock, is_active, payload)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE sku = VALUES(sku), slug = VALUES(slug),
       title = VALUES(title), category_id = VALUES(category_id),
       price = VALUES(price), stock = VALUES(stock),
       is_active = VALUES(is_active), payload = VALUES(payload)`,
      [
        product.id,
        product.code || null,
        product.slug,
        product.title,
        product.category || null,
        Math.max(0, Math.trunc(Number(product.price) || 0)),
        Math.max(0, Math.trunc(Number(product.stock) || 0)),
        product.available === false ? 0 : 1,
        JSON.stringify(product)
      ]
    );
  }

  await connection.commit();
  console.log(`Seeded ${INITIAL_CATEGORIES.length} categories and ${INITIAL_PRODUCTS.length} products.`);
} catch (error) {
  await connection.rollback();
  throw error;
} finally {
  connection.release();
  await pool.end();
}
