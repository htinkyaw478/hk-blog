// models/category.model.js
const db = require("../config/database");

class Category {
  // Get all categories
  static async getAll() {
    try {
      const [rows] = await db.query(
        "SELECT * FROM categories ORDER BY name ASC"
      );
      return rows;
    } catch (error) {
      console.error("Error fetching categories:", error);
      throw error;
    }
  }

  // Get categories with post count
  static async getWithPostCount() {
    try {
      const [rows] = await db.query(`
        SELECT c.*, COUNT(p.id) AS post_count
        FROM categories c
        LEFT JOIN posts p ON c.id = p.category_id
        GROUP BY c.id
        ORDER BY c.name ASC
      `);
      return rows;
    } catch (error) {
      console.error("Error fetching categories with count:", error);
      throw error;
    }
  }

  // Find category by ID
  static async findById(id) {
    try {
      const [rows] = await db.query(
        "SELECT * FROM categories WHERE id = ?",
        [id]
      );
      return rows[0];
    } catch (error) {
      console.error("Error finding category by ID:", error);
      throw error;
    }
  }

  // Create new category
  static async create(name, description = null) {
    try {
      const [result] = await db.query(
        "INSERT INTO categories (name, description) VALUES (?, ?)",
        [name.trim(), description ? description.trim() : null]
      );
      return result.insertId;
    } catch (error) {
      console.error("Error creating category:", error);
      throw error;
    }
  }

  // Update category
  static async update(id, name, description = null) {
    try {
      await db.query(
        "UPDATE categories SET name = ?, description = ? WHERE id = ?",
        [name.trim(), description ? description.trim() : null, id]
      );
    } catch (error) {
      console.error("Error updating category:", error);
      throw error;
    }
  }

  // Delete category
  static async delete(id) {
    try {
      await db.query("DELETE FROM categories WHERE id = ?", [id]);
    } catch (error) {
      console.error("Error deleting category:", error);
      throw error;
    }
  }

  // Count all categories
  static async countAll() {
    try {
      const [rows] = await db.query("SELECT COUNT(*) AS count FROM categories");
      return rows[0].count;
    } catch (error) {
      console.error("Error counting categories:", error);
      throw error;
    }
  }
}

module.exports = Category;

