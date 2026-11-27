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

  /**
   * Fetch threaded comments (top-level newest first, replies oldest first)
   * with batch-hydrated like_count and has_liked for readerKey.
   */
  static async getThreadsByPostId(postId, readerKey = null) {
    try {
      const [rows] = await db.query(
        `SELECT c.*, COALESCE(u.name, c.guest_name, 'Reader') AS author, u.avatar AS author_avatar, u.role AS author_role
         FROM post_comments c
         LEFT JOIN users u ON c.user_id = u.id
         WHERE c.post_id = ?
         ORDER BY c.id ASC`,
        [Number(postId)],
      );

      if (!rows || rows.length === 0) {
        return { threads: [], totalCount: 0 };
      }

      const commentIds = rows.map((r) => r.id);
      const countMap = {};
      const likedSet = new Set();

      const queries = [
        db.query(
          "SELECT comment_id, COUNT(*) AS count FROM post_comment_likes WHERE comment_id IN (?) GROUP BY comment_id",
          [commentIds],
        ),
      ];
      if (readerKey) {
        queries.push(
          db.query(
            "SELECT comment_id FROM post_comment_likes WHERE reader_key = ? AND comment_id IN (?)",
            [readerKey, commentIds],
          ),
        );
      }

      const results = await Promise.all(queries);
      const [likeCountRows] = results[0];
      for (const row of likeCountRows) {
        countMap[row.comment_id] = Number(row.count);
      }
      if (results[1]) {
        const [likedRows] = results[1];
        for (const row of likedRows) {
          likedSet.add(Number(row.comment_id));
        }
      }

      const topLevelMap = new Map();
      const topLevelList = [];
      const replyRows = [];

      for (const row of rows) {
        row.like_count = countMap[row.id] || 0;
        row.has_liked = likedSet.has(Number(row.id));
        if (row.parent_id) {
          replyRows.push(row);
        } else {
          row.replies = [];
          topLevelMap.set(Number(row.id), row);
          topLevelList.push(row);
        }
      }

      for (const reply of replyRows) {
        const parent = topLevelMap.get(Number(reply.parent_id));
        if (parent) {
          parent.replies.push(reply);
        }
      }

      // Top-level newest first; replies stay oldest first (natural reading order)
      topLevelList.sort((a, b) => Number(b.id) - Number(a.id));

      return { threads: topLevelList, totalCount: rows.length };
    } catch (error) {
      console.error("Error fetching threaded comments:", error);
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
    { userId = null, guestName = null, readerKey = null, content, parentId = null },
  ) {
    try {
      const currentTime = new Date();
      const [result] = await db.query(
        "INSERT INTO post_comments (post_id, parent_id, user_id, guest_name, reader_key, content, create_time) VALUES (?, ?, ?, ?, ?, ?, ?)",
        [
          Number(postId),
          parentId ? Number(parentId) : null,
          userId ? Number(userId) : null,
          guestName ? guestName.trim().slice(0, 80) : null,
          readerKey,
          content.trim(),
          currentTime,
        ],
      );
      const created = await Comment.findById(result.insertId);
      if (created) {
        created.like_count = 0;
        created.has_liked = false;
        created.replies = [];
      }
      return created;
    } catch (error) {
      console.error("Error creating comment:", error);
      throw error;
    }
  }

  static async delete(id) {
    try {
      const numericId = Number(id);
      await db.query("DELETE FROM post_comments WHERE parent_id = ?", [numericId]);
      await db.query("DELETE FROM post_comments WHERE id = ?", [numericId]);
    } catch (error) {
      console.error("Error deleting comment:", error);
      throw error;
    }
  }

  static async countLikesByCommentId(commentId) {
    const [rows] = await db.query(
      "SELECT COUNT(*) AS count FROM post_comment_likes WHERE comment_id = ?",
      [Number(commentId)],
    );
    return rows[0] ? Number(rows[0].count) : 0;
  }

  /**
   * Toggle a reader's heart reaction on a comment or reply.
   * Returns { liked, likeCount }.
   */
  static async toggleLike(commentId, readerKey, userId = null) {
    const cId = Number(commentId);
    const [existing] = await db.query(
      "SELECT id FROM post_comment_likes WHERE comment_id = ? AND reader_key = ?",
      [cId, readerKey],
    );

    let liked = false;
    if (existing && existing.length > 0) {
      await db.query(
        "DELETE FROM post_comment_likes WHERE comment_id = ? AND reader_key = ?",
        [cId, readerKey],
      );
      liked = false;
    } else {
      await db.query(
        "INSERT IGNORE INTO post_comment_likes (comment_id, user_id, reader_key, create_time) VALUES (?, ?, ?, ?)",
        [cId, userId ? Number(userId) : null, readerKey, new Date()],
      );
      liked = true;
    }

    const likeCount = await Comment.countLikesByCommentId(cId);
    return { liked, likeCount };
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
