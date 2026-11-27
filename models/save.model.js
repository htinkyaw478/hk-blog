// models/save.model.js
const db = require("../config/database");
const Post = require("./post.model");

class Save {
  /**
   * Toggle a logged-in user's saved (bookmarked) post.
   * Returns { saved }.
   */
  static async toggle(postId, userId) {
    const pId = Number(postId);
    const uId = Number(userId);

    const [existing] = await db.query(
      "SELECT id FROM post_saves WHERE post_id = ? AND user_id = ?",
      [pId, uId],
    );

    if (existing && existing.length > 0) {
      await db.query(
        "DELETE FROM post_saves WHERE post_id = ? AND user_id = ?",
        [pId, uId],
      );
      return { saved: false };
    }

    await db.query(
      "INSERT IGNORE INTO post_saves (post_id, user_id, create_time) VALUES (?, ?, ?)",
      [pId, uId, new Date()],
    );
    return { saved: true };
  }

  /**
   * Explicitly remove a saved post for the logged-in user.
   */
  static async remove(postId, userId) {
    await db.query(
      "DELETE FROM post_saves WHERE post_id = ? AND user_id = ?",
      [Number(postId), Number(userId)],
    );
    return { saved: false };
  }

  /**
   * Check whether a specific logged-in user has saved a post.
   */
  static async hasUserSaved(postId, userId) {
    if (!userId) return false;
    const [rows] = await db.query(
      "SELECT 1 FROM post_saves WHERE post_id = ? AND user_id = ? LIMIT 1",
      [Number(postId), Number(userId)],
    );
    return rows.length > 0;
  }

  /**
   * Fetch posts saved ONLY by the given logged-in user (most recently saved first).
   */
  static async getSavedPostsByUser(userId, limit = 50, offset = 0) {
    if (!userId) return [];
    try {
      const [rows] = await db.query(
        `SELECT posts.*, users.name AS author, users.avatar AS author_avatar, c.name AS category_name,
                ps.create_time AS saved_at
         FROM post_saves ps
         INNER JOIN posts ON ps.post_id = posts.id
         LEFT JOIN users ON posts.user_id = users.id
         LEFT JOIN categories c ON posts.category_id = c.id
         WHERE ps.user_id = ?
         ORDER BY ps.id DESC
         LIMIT ? OFFSET ?`,
        [Number(userId), Number(limit), Number(offset)],
      );
      await Post.hydratePosts(rows);
      return rows;
    } catch (error) {
      console.error("Error fetching user saved posts:", error);
      throw error;
    }
  }
}

module.exports = Save;
