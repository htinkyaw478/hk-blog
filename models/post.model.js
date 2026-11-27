// models/post.model.js
const db = require("../config/database");
const Tag = require("./tag.model");
const Like = require("./like.model");
const Comment = require("./comment.model");

class Post {
  /**
   * Attach tags, like counts, and comment counts to a list of posts.
   */
  static async hydratePosts(rows) {
    if (!rows || rows.length === 0) return rows;
    await Promise.all([
      Tag.attachTagsToPosts(rows),
      Like.attachLikeCountsToPosts(rows),
      Comment.attachCommentCountsToPosts(rows),
    ]);
    return rows;
  }
  // Find all posts with category and author (ordered newest first)
  static async getAll(limit = 10, offset = 0) {
    try {
      const [rows] = await db.query(
        `SELECT posts.*, users.name AS author, users.avatar AS author_avatar, c.name AS category_name
         FROM posts
         LEFT JOIN users ON posts.user_id = users.id
         LEFT JOIN categories c ON posts.category_id = c.id
         ORDER BY posts.id DESC
         LIMIT ? OFFSET ?`,
        [Number(limit), Number(offset)]
      );
      await Post.hydratePosts(rows);
      return rows;
    } catch (error) {
      console.error("Error fetching posts:", error);
      throw error;
    }
  }

  // Keyset cursor-paginated feed ordered newest first by posts.id DESC
  static async getCursorFeed({ cursor = null, limit = 6 } = {}) {
    try {
      const parsedLimit = Number.parseInt(limit, 10);
      const safeLimit = Number.isInteger(parsedLimit)
        ? Math.min(Math.max(parsedLimit, 1), 24)
        : 6;

      const hasCursor =
        cursor !== null && cursor !== undefined && String(cursor).trim() !== "";
      const numericCursor = hasCursor ? Number(String(cursor).trim()) : null;
      if (hasCursor && (!Number.isInteger(numericCursor) || numericCursor <= 0)) {
        throw new Error("Invalid cursor parameter");
      }

      const params = [];
      let whereClause = "";
      if (numericCursor !== null) {
        whereClause = "WHERE posts.id < ?";
        params.push(numericCursor);
      }
      params.push(safeLimit + 1);

      const [rows] = await db.query(
        `SELECT posts.*, users.name AS author, users.avatar AS author_avatar, c.name AS category_name
         FROM posts
         LEFT JOIN users ON posts.user_id = users.id
         LEFT JOIN categories c ON posts.category_id = c.id
         ${whereClause}
         ORDER BY posts.id DESC
         LIMIT ?`,
        params
      );

      const hasMore = rows.length > safeLimit;
      const posts = hasMore ? rows.slice(0, safeLimit) : rows;
      await Post.hydratePosts(posts);
      const nextCursor = hasMore && posts.length > 0 ? posts[posts.length - 1].id : null;

      return { posts, nextCursor, hasMore };
    } catch (error) {
      console.error("Error fetching cursor feed:", error);
      throw error;
    }
  }

  // Find posts by a specific author with pagination
  static async getAuthorPosts(userId, limit = 5, offset = 0) {
    try {
      const [rows] = await db.query(
        `SELECT posts.*, users.name AS author, users.avatar AS author_avatar, c.name AS category_name
         FROM posts
         INNER JOIN users ON posts.user_id = users.id
         LEFT JOIN categories c ON posts.category_id = c.id
         WHERE posts.user_id = ?
         ORDER BY posts.id DESC
         LIMIT ? OFFSET ?`,
        [userId, Number(limit), Number(offset)]
      );
      await Post.hydratePosts(rows);
      return rows;
    } catch (error) {
      console.error("Error fetching author posts:", error);
      throw error;
    }
  }

  // Create new post (with optional category and photo)
  static async create(userId, title, content, photo = null, categoryId = null) {
    const currentTime = new Date();
    try {
      const parsedCatId = categoryId && !isNaN(categoryId) && Number(categoryId) > 0 ? Number(categoryId) : null;
      const [result] = await db.query(
        "INSERT INTO posts (user_id, title, content, photo, category_id, create_time) VALUES (?, ?, ?, ?, ?, ?)",
        [Number(userId), title, content, photo, parsedCatId, currentTime]
      );
      console.log("Post created with ID:", result.insertId);
      return result.insertId;
    } catch (error) {
      console.error("Error creating post in model:", error);
      throw error;
    }
  }

  // Find single post by id with category and tags
  static async findById(id) {
    try {
      const [rows] = await db.query(
        `SELECT posts.*, users.name AS author, users.avatar AS author_avatar, c.name AS category_name
         FROM posts
         LEFT JOIN users ON posts.user_id = users.id
         LEFT JOIN categories c ON posts.category_id = c.id
         WHERE posts.id = ?`,
        [id]
      );
      if (!rows || rows.length === 0) return null;
      const post = rows[0];
      post.tags = await Tag.getTagsByPostId(id);
      return post;
    } catch (error) {
      console.error("Error finding post by ID:", error);
      throw error;
    }
  }

  // Update post
  static async update(id, title, content, photo, categoryId = null) {
    try {
      const parsedCatId = categoryId && !isNaN(categoryId) && Number(categoryId) > 0 ? Number(categoryId) : null;
      await db.query(
        "UPDATE posts SET title = ?, content = ?, photo = ?, category_id = ? WHERE id = ?",
        [title, content, photo, parsedCatId, Number(id)]
      );
    } catch (error) {
      console.error("Error updating post in model:", error);
      throw error;
    }
  }

  // Delete post (post_tags will cascade delete)
  static async delete(id) {
    try {
      await db.query("DELETE FROM posts WHERE id = ?", [id]);
    } catch (error) {
      console.error("Error deleting post:", error);
      throw error;
    }
  }

  // Search posts by title, content, author, or category name
  static async search(query, limit = 5, offset = 0) {
    try {
      const searchPattern = "%" + query + "%";
      const [rows] = await db.query(
        `SELECT posts.*, users.name AS author, users.avatar AS author_avatar, c.name AS category_name
         FROM posts
         LEFT JOIN users ON posts.user_id = users.id
         LEFT JOIN categories c ON posts.category_id = c.id
         WHERE posts.title LIKE ? OR posts.content LIKE ? OR users.name LIKE ? OR c.name LIKE ?
         ORDER BY posts.id DESC
         LIMIT ? OFFSET ?`,
        [searchPattern, searchPattern, searchPattern, searchPattern, Number(limit), Number(offset)]
      );
      await Post.hydratePosts(rows);
      return rows;
    } catch (error) {
      console.error("Error searching posts:", error);
      throw error;
    }
  }

  // Count search results
  static async countSearch(query) {
    try {
      const searchPattern = "%" + query + "%";
      const [rows] = await db.query(
        `SELECT COUNT(*) AS count
         FROM posts
         LEFT JOIN users ON posts.user_id = users.id
         LEFT JOIN categories c ON posts.category_id = c.id
         WHERE posts.title LIKE ? OR posts.content LIKE ? OR users.name LIKE ? OR c.name LIKE ?`,
        [searchPattern, searchPattern, searchPattern, searchPattern]
      );
      return rows[0].count;
    } catch (error) {
      console.error("Error counting search posts:", error);
      throw error;
    }
  }

  // Filter posts by category
  static async getByCategory(categoryId, limit = 10, offset = 0) {
    try {
      const [rows] = await db.query(
        `SELECT posts.*, users.name AS author, users.avatar AS author_avatar, c.name AS category_name
         FROM posts
         LEFT JOIN users ON posts.user_id = users.id
         LEFT JOIN categories c ON posts.category_id = c.id
         WHERE posts.category_id = ?
         ORDER BY posts.id DESC
         LIMIT ? OFFSET ?`,
        [Number(categoryId), Number(limit), Number(offset)]
      );
      await Post.hydratePosts(rows);
      return rows;
    } catch (error) {
      console.error("Error fetching posts by category:", error);
      throw error;
    }
  }

  static async countByCategory(categoryId) {
    try {
      const [rows] = await db.query(
        "SELECT COUNT(*) AS count FROM posts WHERE category_id = ?",
        [Number(categoryId)]
      );
      return rows[0].count;
    } catch (error) {
      console.error("Error counting posts by category:", error);
      throw error;
    }
  }

  // Filter posts by tag
  static async getByTag(tagId, limit = 10, offset = 0) {
    try {
      const [rows] = await db.query(
        `SELECT posts.*, users.name AS author, users.avatar AS author_avatar, c.name AS category_name
         FROM posts
         INNER JOIN post_tags pt ON posts.id = pt.post_id
         LEFT JOIN users ON posts.user_id = users.id
         LEFT JOIN categories c ON posts.category_id = c.id
         WHERE pt.tag_id = ?
         ORDER BY posts.id DESC
         LIMIT ? OFFSET ?`,
        [Number(tagId), Number(limit), Number(offset)]
      );
      await Post.hydratePosts(rows);
      return rows;
    } catch (error) {
      console.error("Error fetching posts by tag:", error);
      throw error;
    }
  }

  static async countByTag(tagId) {
    try {
      const [rows] = await db.query(
        "SELECT COUNT(*) AS count FROM post_tags WHERE tag_id = ?",
        [Number(tagId)]
      );
      return rows[0].count;
    } catch (error) {
      console.error("Error counting posts by tag:", error);
      throw error;
    }
  }

  // Count all posts
  static async countAll() {
    try {
      const [rows] = await db.query("SELECT COUNT(*) AS count FROM posts");
      return rows[0].count;
    } catch (error) {
      console.error("Error counting posts:", error);
      throw error;
    }
  }

  // Count author posts
  static async countAuthorPosts(userId) {
    try {
      const [rows] = await db.query(
        "SELECT COUNT(*) AS count FROM posts WHERE user_id = ?",
        [userId]
      );
      return rows[0].count;
    } catch (error) {
      console.error("Error counting author posts:", error);
      throw error;
    }
  }
}

module.exports = Post;
