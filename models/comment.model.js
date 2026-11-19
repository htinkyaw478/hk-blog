// models/comment.model.js
const db = require("../config/database");

class Comment {
  /**
   * Fetch all comments for a post with author details (newest first).
   */
  static async getByPostId(postId) {
    try {
      const [rows] = await db.query(
        `SELECT c.*, COALESCE(u.name, c.guest_name, 'Reader') AS author, u.avatar AS author_avatar, u.role AS author_role
         FROM post_comments c
         LEFT JOIN users u ON c.user_id = u.id
         WHERE c.post_id = ?
         ORDER BY c.id DESC`,
        [Number(postId)],
      );
      return rows;
    } catch (error) {
      console.error("Error fetching comments:", error);
      throw error;
    }
  }

  static async findById(id) {
    try {
      const [rows] = await db.query(
        `SELECT c.*, COALESCE(u.name, c.guest_name, 'Reader') AS author, u.avatar AS author_avatar, u.role AS author_role
         FROM post_comments c
         LEFT JOIN users u ON c.user_id = u.id
         WHERE c.id = ?`,
        [Number(id)],
      );
      return rows[0] || null;
    } catch (error) {
      console.error("Error finding comment by ID:", error);
      throw error;
    }
  }

  static async create(
    postId,
    { userId = null, guestName = null, readerKey = null, content },
  ) {
    try {
      const currentTime = new Date();
      const [result] = await db.query(
        "INSERT INTO post_comments (post_id, user_id, guest_name, reader_key, content, create_time) VALUES (?, ?, ?, ?, ?, ?)",
        [
          Number(postId),
          userId ? Number(userId) : null,
          guestName ? guestName.trim().slice(0, 80) : null,
          readerKey,
          content.trim(),
          currentTime,
        ],
      );
      return await Comment.findById(result.insertId);
    } catch (error) {
      console.error("Error creating comment:", error);
      throw error;
    }
  }

  static async delete(id) {
    try {
      await db.query("DELETE FROM post_comments WHERE id = ?", [Number(id)]);
    } catch (error) {
      console.error("Error deleting comment:", error);
      throw error;
    }
  }

  static async countByPostId(postId) {
    const [rows] = await db.query(
      "SELECT COUNT(*) AS count FROM post_comments WHERE post_id = ?",
      [Number(postId)],
    );
    return rows[0] ? Number(rows[0].count) : 0;
  }

  /**
   * Attach comment_count to an array of posts in one query.
   */
  static async attachCommentCountsToPosts(posts) {
    if (!posts || posts.length === 0) return posts;
    const postIds = posts.map((p) => p.id);
    try {
      const [rows] = await db.query(
        "SELECT post_id, COUNT(*) AS count FROM post_comments WHERE post_id IN (?) GROUP BY post_id",
        [postIds],
      );
      const countMap = {};
      for (const row of rows) {
        countMap[row.post_id] = Number(row.count);
      }
      posts.forEach((post) => {
        post.comment_count = countMap[post.id] || 0;
      });
    } catch (error) {
      console.error("Error attaching comment counts:", error);
      posts.forEach((post) => {
        post.comment_count = post.comment_count || 0;
      });
    }
    return posts;
  }
}

module.exports = Comment;
