const express = require("express");
const app = express();
const path = require("path");
const dotenv = require("dotenv");
dotenv.config();
const helmet = require("helmet");
const session = require("express-session");
app.use(
  helmet({
    contentSecurityPolicy: false,
  }),
);
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true, limit: "50mb" }));

app.use(express.static("./public"));
const pool = require("./config/database");

// Ensure posts.content is LONGTEXT and reader like/comment tables/columns exist
const schemaReady = (async () => {
  try {
    await pool.query("ALTER TABLE posts MODIFY content LONGTEXT");
    await pool.query(`
      CREATE TABLE IF NOT EXISTS post_likes (
        id INT AUTO_INCREMENT PRIMARY KEY,
        post_id INT NOT NULL,
        user_id INT NULL,
        reader_key VARCHAR(100) NOT NULL,
        create_time DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY unique_post_reader_like (post_id, reader_key),
        FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )
    `);

    const [likeCols] = await pool.query("SHOW COLUMNS FROM post_likes");
    const likeColMap = Object.fromEntries(likeCols.map((c) => [c.Field, c]));
    if (likeColMap.user_id && likeColMap.user_id.Null === "NO") {
      await pool.query("ALTER TABLE post_likes MODIFY user_id INT NULL");
    }
    if (!likeColMap.reader_key) {
      await pool.query("ALTER TABLE post_likes ADD COLUMN reader_key VARCHAR(100) NULL AFTER user_id");
      await pool.query("UPDATE post_likes SET reader_key = CONCAT('user:', user_id) WHERE reader_key IS NULL AND user_id IS NOT NULL");
      await pool.query("ALTER TABLE post_likes MODIFY reader_key VARCHAR(100) NOT NULL");
    }
    const [likeIdx] = await pool.query("SHOW INDEX FROM post_likes");
    const likeIdxNames = new Set(likeIdx.map((i) => i.Key_name));
    if (!likeIdxNames.has("unique_post_reader_like")) {
      await pool.query("ALTER TABLE post_likes ADD UNIQUE KEY unique_post_reader_like (post_id, reader_key)");
    }
    if (likeIdxNames.has("unique_post_user_like")) {
      await pool.query("ALTER TABLE post_likes DROP INDEX unique_post_user_like");
    }

    await pool.query(`
      CREATE TABLE IF NOT EXISTS post_comments (
        id INT AUTO_INCREMENT PRIMARY KEY,
        post_id INT NOT NULL,
        parent_id INT NULL,
        user_id INT NULL,
        guest_name VARCHAR(100) NULL,
        reader_key VARCHAR(100) NULL,
        content TEXT NOT NULL,
        create_time DATETIME DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_post_comments_parent (post_id, parent_id),
        FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
        FOREIGN KEY (parent_id) REFERENCES post_comments(id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )
    `);

    const [commentCols] = await pool.query("SHOW COLUMNS FROM post_comments");
    const commentColMap = Object.fromEntries(commentCols.map((c) => [c.Field, c]));
    if (!commentColMap.parent_id) {
      await pool.query("ALTER TABLE post_comments ADD COLUMN parent_id INT NULL AFTER post_id");
    }
    if (commentColMap.user_id && commentColMap.user_id.Null === "NO") {
      await pool.query("ALTER TABLE post_comments MODIFY user_id INT NULL");
    }
    if (!commentColMap.guest_name) {
      await pool.query("ALTER TABLE post_comments ADD COLUMN guest_name VARCHAR(100) NULL AFTER user_id");
    }
    if (!commentColMap.reader_key) {
      await pool.query("ALTER TABLE post_comments ADD COLUMN reader_key VARCHAR(100) NULL AFTER guest_name");
      await pool.query("UPDATE post_comments SET reader_key = CONCAT('user:', user_id) WHERE reader_key IS NULL AND user_id IS NOT NULL");
    }

    const [commentIdx] = await pool.query("SHOW INDEX FROM post_comments");
    const commentIdxNames = new Set(commentIdx.map((i) => i.Key_name));
    if (!commentIdxNames.has("idx_post_comments_parent")) {
      await pool.query("ALTER TABLE post_comments ADD INDEX idx_post_comments_parent (post_id, parent_id)");
    }
    const [parentFks] = await pool.query(
      `SELECT CONSTRAINT_NAME FROM information_schema.KEY_COLUMN_USAGE
       WHERE TABLE_SCHEMA = DATABASE()
         AND TABLE_NAME = 'post_comments'
         AND COLUMN_NAME = 'parent_id'
         AND REFERENCED_TABLE_NAME = 'post_comments'`
    );
    if (!parentFks || parentFks.length === 0) {
      try {
        await pool.query(
          "ALTER TABLE post_comments ADD CONSTRAINT fk_post_comments_parent FOREIGN KEY (parent_id) REFERENCES post_comments(id) ON DELETE CASCADE"
        );
      } catch (_fkErr) {
        // Ignore if constraint already exists under another name
      }
    }

    await pool.query(`
      CREATE TABLE IF NOT EXISTS post_comment_likes (
        id INT AUTO_INCREMENT PRIMARY KEY,
        comment_id INT NOT NULL,
        user_id INT NULL,
        reader_key VARCHAR(100) NOT NULL,
        create_time DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY unique_comment_reader_like (comment_id, reader_key),
        FOREIGN KEY (comment_id) REFERENCES post_comments(id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS post_saves (
        id INT AUTO_INCREMENT PRIMARY KEY,
        post_id INT NOT NULL,
        user_id INT NOT NULL,
        create_time DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY unique_post_user_save (post_id, user_id),
        INDEX idx_post_saves_user (user_id, id),
        FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )
    `);

    const [userCols] = await pool.query("SHOW COLUMNS FROM users");
    const userColMap = Object.fromEntries(userCols.map((c) => [c.Field, c]));
    if (!userColMap.avatar) {
      await pool.query("ALTER TABLE users ADD COLUMN avatar VARCHAR(255) NULL AFTER email");
    }

    console.log("Database schema check: posts.content, users.avatar, post_likes, post_comments, and post_saves ready");
  } catch (err) {
    console.warn("Database schema notice:", err.message);
  }
})();

const Post = require("./models/post.model");
const Category = require("./models/category.model");
const Tag = require("./models/tag.model");
const Like = require("./models/like.model");
const Save = require("./models/save.model");
const { protect } = require("./middleware/auth.middleware");
const {
  getExcerpt,
  calcReadTime,
  formatMediumDate,
} = require("./helpers/functions");

const MySQLSessionStore = require("./helpers/mysql-session-store");
const sessionStore = new MySQLSessionStore(pool);

app.use(
  session({
    store: sessionStore,
    secret: process.env.SESSION_SECRET || "secret_key_123",
    resave: false,
    saveUninitialized: false,
    cookie: {
      maxAge: 7 * 24 * 60 * 60 * 1000,
      httpOnly: true,
      sameSite: "lax",
    },
  }),
);
app.use(async (req, res, next) => {
  await schemaReady;
  const sess = req.session || {};
  if (sess.isLoggedIn && sess.userId && sess.userAvatar === undefined) {
    try {
      const [uRows] = await pool.query("SELECT avatar FROM users WHERE id = ? LIMIT 1", [sess.userId]);
      sess.userAvatar = (uRows[0] && uRows[0].avatar) || null;
    } catch (_err) {
      sess.userAvatar = null;
    }
  }
  res.locals.userId = sess.userId; //important session key
  res.locals.userName = sess.userName; //important session key
  res.locals.userAvatar = sess.userAvatar || null;
  res.locals.isLoggedIn = Boolean(sess.isLoggedIn); //important session key
  res.locals.role = sess.role || "guest";
  res.locals.isAdmin = sess.role === "admin";
  res.locals.currentPath = req.path;
  res.locals.searchQuery = req.query.q || "";
  res.locals.activeCategoryId = null;
  res.locals.activeTagId = null;
  res.locals.getExcerpt = getExcerpt;
  res.locals.calcReadTime = calcReadTime;
  res.locals.formatMediumDate = formatMediumDate;
  res.locals.navCategories = [];
  res.locals.navTags = [];
  res.locals.staffPicks = [];
  res.locals.navWriters = [];
  res.locals.readerKey =
    sess.isLoggedIn && sess.userId
      ? `user:${sess.userId}`
      : sess.readerId
        ? `guest:${sess.readerId}`
        : null;
  res.locals.likedPostIdSet = new Set();
  res.locals.hideSidebar =
    ["/users/login", "/users/register", "/posts/create"].includes(req.path) ||
    req.path.startsWith("/posts/edit/");

  if (req.method === "GET" && !req.path.startsWith("/admin") && req.path !== "/posts/feed") {
    try {
      const [categories, tags, picks, [writers], likedPostIds] = await Promise.all([
        Category.getAll(),
        Tag.getWithUsageCount(),
        Post.getAll(3, 0),
        pool.query("SELECT id, name, avatar FROM users ORDER BY id DESC LIMIT 4"),
        Like.getLikedPostIdsByReader(res.locals.readerKey),
      ]);
      res.locals.navCategories = categories || [];
      res.locals.navTags = tags || [];
      res.locals.staffPicks = picks || [];
      res.locals.navWriters = writers || [];
      res.locals.likedPostIdSet = likedPostIds;
    } catch (_err) {
      // Fail safely with empty arrays
    }
  }
  next();
});
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

// route middleware
// prefix all user routes with /users
const userRoutes = require("./routes/user.routes");
app.use("/users", userRoutes);

const postRoutes = require("./routes/post.routes");
app.use("/posts", postRoutes);

const adminRoutes = require("./routes/admin.routes");
app.use("/admin", adminRoutes);

app.get("/library", protect, async (req, res) => {
  try {
    const posts = await Save.getSavedPostsByUser(req.session.userId, 50, 0);
    res.render("posts/library", {
      title: "Your library",
      posts: posts || [],
    });
  } catch (error) {
    console.error("Error loading library:", error);
    res.status(500).send("Server Error");
  }
});

app.get("/stats", async (req, res) => {
  try {
    const isUser = Boolean(req.session && req.session.isLoggedIn && req.session.userId);
    const posts = isUser
      ? await Post.getAuthorPosts(req.session.userId, 50, 0)
      : await Post.getAll(20, 0);
    const totalLikes = (posts || []).reduce((acc, p) => acc + (Number(p.like_count) || 0), 0);
    const totalComments = (posts || []).reduce((acc, p) => acc + (Number(p.comment_count) || 0), 0);

    res.render("posts/stats", {
      title: "Stats",
      posts: posts || [],
      totalLikes,
      totalComments,
      isPersonalStats: isUser,
    });
  } catch (error) {
    console.error("Error loading stats:", error);
    res.status(500).send("Server Error");
  }
});

app.get("/", async (req, res) => {
  try {
    const limit = 6;
    const { posts, nextCursor, hasMore } = await Post.getCursorFeed({ limit });
    res.render("index", {
      title: "Home",
      posts,
      nextCursor,
      hasMore,
      useCursorPagination: true,
      feedEndpoint: "/posts/feed",
      feedLimit: limit,
    });
  } catch (error) {
    console.error("Error loading home page:", error);
    res.status(500).send("Server Error");
  }
});

const PORT = process.env.PORT || 3070;
const HOST = process.env.HOST || "localhost";
const END_POINT = process.env.END_POINT || `http://${HOST}:${PORT}`;

app.listen(PORT, () => {
  console.log(`Server is running on ${END_POINT}`);
});
// // user RESTApi
// const userApi = require("./api/UserApi");
// app.use("/api/v1/users", userApi)

// // // post RESTApi
// const postApi = require("./api/PostApi");
// app.use("/api/v1/posts", postApi)

// app.get("/", (req, res) => {
//   res.render("index2", { title: "Home", name:"John Doe" });// index.ejs
// });
// app.get("/about", (req, res) => {
//   res.render("about", { title: "About" });// about.ejs
// });
// Start the server
