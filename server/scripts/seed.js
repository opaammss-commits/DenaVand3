import 'dotenv/config';
import mysql from 'mysql2/promise';
import { INITIAL_PRODUCTS } from '../../data/products.js';
import { INITIAL_CATEGORIES } from '../../data/categories.js';
import { INITIAL_JOURNAL } from '../../data/journal.js';
import { getDatabaseConfig } from '../db/config.js';

const pool = mysql.createPool(getDatabaseConfig({ connectionLimit: 2 }));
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

  for (const article of INITIAL_JOURNAL) {
    await connection.execute(
      `INSERT INTO journal_items (id, slug, title, status, published_at, payload)
       VALUES (?, ?, ?, 'published', NOW(), ?)
       ON DUPLICATE KEY UPDATE slug=VALUES(slug), title=VALUES(title), status='published',
       published_at=VALUES(published_at), payload=VALUES(payload)`,
      [article.id, article.slug, article.title, JSON.stringify(article)]
    );
  }

  await connection.commit();
  console.log(`Seeded ${INITIAL_CATEGORIES.length} categories, ${INITIAL_PRODUCTS.length} products and ${INITIAL_JOURNAL.length} journal articles.`);
} catch (error) {
  await connection.rollback();
  throw error;
} finally {
  connection.release();
  await pool.end();
}
