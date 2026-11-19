// models/like.model.js
const db = require("../config/database");

class Like {
  /**
   * Toggle a reader's like on a post (supports both logged-in users and guest readers).
   * Returns { liked, likeCount }.
   */
  static async toggle(postId, readerKey, userId = null) {
    const pId = Number(postId);

    const [existing] = await db.query(
      "SELECT id FROM post_likes WHERE post_id = ? AND reader_key = ?",
      [pId, readerKey],
    );

    let liked = false;
    if (existing && existing.length > 0) {
      await db.query(
        "DELETE FROM post_likes WHERE post_id = ? AND reader_key = ?",
        [pId, readerKey],
      );
      liked = false;
    } else {
      await db.query(
        "INSERT IGNORE INTO post_likes (post_id, user_id, reader_key, create_time) VALUES (?, ?, ?, ?)",
        [pId, userId ? Number(userId) : null, readerKey, new Date()],
      );
      liked = true;
    }

    const likeCount = await Like.countByPostId(pId);
    return { liked, likeCount };
  }

  static async countByPostId(postId) {
    const [rows] = await db.query(
      "SELECT COUNT(*) AS count FROM post_likes WHERE post_id = ?",
      [Number(postId)],
    );
    return rows[0] ? Number(rows[0].count) : 0;
  }

  static async hasReaderLiked(postId, readerKey) {
    if (!readerKey) return false;
    const [rows] = await db.query(
      "SELECT 1 FROM post_likes WHERE post_id = ? AND reader_key = ? LIMIT 1",
      [Number(postId), readerKey],
    );
    return rows.length > 0;
  }

  /**
   * Return a Set of post IDs liked by the given readerKey.
   */
  static async getLikedPostIdsByReader(readerKey) {
    if (!readerKey) return new Set();
    try {
      const [rows] = await db.query(
        "SELECT post_id FROM post_likes WHERE reader_key = ?",
        [readerKey],
      );
      return new Set(rows.map((r) => Number(r.post_id)));
    } catch (error) {
      console.error("Error fetching reader liked posts:", error);
      return new Set();
    }
  }

  /**
   * Attach like_count to an array of posts in one query.
   */
  static async attachLikeCountsToPosts(posts) {
    if (!posts || posts.length === 0) return posts;
    const postIds = posts.map((p) => p.id);
    try {
      const [rows] = await db.query(
        "SELECT post_id, COUNT(*) AS count FROM post_likes WHERE post_id IN (?) GROUP BY post_id",
        [postIds],
      );
      const countMap = {};
      for (const row of rows) {
        countMap[row.post_id] = Number(row.count);
      }
      posts.forEach((post) => {
        post.like_count = countMap[post.id] || 0;
      });
    } catch (error) {
      console.error("Error attaching like counts:", error);
      posts.forEach((post) => {
        post.like_count = post.like_count || 0;
      });
    }
    return posts;
  }
}

module.exports = Like;
