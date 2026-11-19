// models/tag.model.js
const db = require("../config/database");

class Tag {
  // Get all tags
  static async getAll() {
    try {
      const [rows] = await db.query("SELECT * FROM tags ORDER BY name ASC");
      return rows;
    } catch (error) {
      console.error("Error fetching tags:", error);
      throw error;
    }
  }

  // Get tags with usage count
  static async getWithUsageCount() {
    try {
      const [rows] = await db.query(`
        SELECT t.*, COUNT(pt.post_id) AS post_count
        FROM tags t
        LEFT JOIN post_tags pt ON t.id = pt.tag_id
        GROUP BY t.id
        ORDER BY t.name ASC
      `);
      return rows;
    } catch (error) {
      console.error("Error fetching tags with count:", error);
      throw error;
    }
  }

  // Find tag by ID
  static async findById(id) {
    try {
      const [rows] = await db.query("SELECT * FROM tags WHERE id = ?", [id]);
      return rows[0];
    } catch (error) {
      console.error("Error finding tag by ID:", error);
      throw error;
    }
  }

  // Find tag by name
  static async findByName(name) {
    try {
      const [rows] = await db.query("SELECT * FROM tags WHERE name = ?", [name.trim()]);
      return rows[0];
    } catch (error) {
      console.error("Error finding tag by name:", error);
      throw error;
    }
  }

  // Create single tag
  static async create(name) {
    try {
      const trimmed = name.trim();
      const existing = await Tag.findByName(trimmed);
      if (existing) return existing.id;

      const [result] = await db.query("INSERT INTO tags (name) VALUES (?)", [trimmed]);
      return result.insertId;
    } catch (error) {
      console.error("Error creating tag:", error);
      throw error;
    }
  }

  // Delete tag
  static async delete(id) {
    try {
      await db.query("DELETE FROM tags WHERE id = ?", [id]);
    } catch (error) {
      console.error("Error deleting tag:", error);
      throw error;
    }
  }

  // Count all tags
  static async countAll() {
    try {
      const [rows] = await db.query("SELECT COUNT(*) AS count FROM tags");
      return rows[0].count;
    } catch (error) {
      console.error("Error counting tags:", error);
      throw error;
    }
  }

  // Get tags for a specific post
  static async getTagsByPostId(postId) {
    try {
      const [rows] = await db.query(
        `SELECT t.* FROM tags t
         INNER JOIN post_tags pt ON t.id = pt.tag_id
         WHERE pt.post_id = ?
         ORDER BY t.name ASC`,
        [postId]
      );
      return rows;
    } catch (error) {
      console.error("Error fetching tags for post:", error);
      throw error;
    }
  }

  // Sync / Set tags for a post (supports array or comma-separated string)
  static async setPostTags(postId, tagInput) {
    try {
      // 1. Remove existing post_tags for this post
      await db.query("DELETE FROM post_tags WHERE post_id = ?", [postId]);

      if (!tagInput) return;

      // Parse tags
      let tagNames = [];
      if (Array.isArray(tagInput)) {
        tagNames = tagInput.map((t) => String(t).trim()).filter(Boolean);
      } else if (typeof tagInput === "string") {
        tagNames = tagInput
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean);
      }

      if (tagNames.length === 0) return;

      // 2. Find or create each tag and attach to post
      for (const name of tagNames) {
        let tagId;
        const existing = await Tag.findByName(name);
        if (existing) {
          tagId = existing.id;
        } else {
          try {
            const [result] = await db.query("INSERT INTO tags (name) VALUES (?)", [name]);
            tagId = result.insertId;
          } catch (insertErr) {
            // Handle duplicate key error if tag was created concurrently or case-insensitively
            const fallback = await Tag.findByName(name);
            if (fallback) {
              tagId = fallback.id;
            } else {
              throw insertErr;
            }
          }
        }

        await db.query(
          "INSERT IGNORE INTO post_tags (post_id, tag_id) VALUES (?, ?)",
          [postId, tagId]
        );
      }
    } catch (error) {
      console.error("Error setting post tags:", error);
      throw error;
    }
  }

  // Helper: Attach tags to a list of posts
  static async attachTagsToPosts(posts) {
    if (!posts || posts.length === 0) return posts;
    const postIds = posts.map((p) => p.id);
    try {
      const [tagRows] = await db.query(
        `SELECT pt.post_id, t.id AS tag_id, t.name AS tag_name
         FROM post_tags pt
         INNER JOIN tags t ON pt.tag_id = t.id
         WHERE pt.post_id IN (?)
         ORDER BY t.name ASC`,
        [postIds]
      );

      const tagMap = {};
      for (const row of tagRows) {
        if (!tagMap[row.post_id]) tagMap[row.post_id] = [];
        tagMap[row.post_id].push({ id: row.tag_id, name: row.tag_name });
      }

      posts.forEach((post) => {
        post.tags = tagMap[post.id] || [];
      });

      return posts;
    } catch (error) {
      console.error("Error attaching tags to posts:", error);
      posts.forEach((post) => {
        post.tags = post.tags || [];
      });
      return posts;
    }
  }
}

module.exports = Tag;

