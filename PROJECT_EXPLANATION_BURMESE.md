# HK Blog (Express & MySQL) Project - ဆရာတစ်ယောက်လို ကုဒ်လိုင်းတစ်ခုချင်းစီ အသေးစိတ်ရှင်းလင်းချက်

ဤ Project သည် **Node.js, Express.js, MySQL2, EJS** တို့ကို အသုံးပြုပြီး **MVC (Model-View-Controller)** Architecture ဖြင့် စနစ်တကျ တည်ဆောက်ထားသော Full-Stack Blog Platform (**HK Blog**) ဖြစ်ပါသည်။ Authentication, MySQL-backed Session Store, Cover & Profile Avatar Image Upload, QuillJS Rich Text Editor, Reader Likes & Comments (Signed-in + Guest Readers), Dark/Light Theme Toggle, Responsive Medium-Style Sidebar/Drawer, Library & Stats Views, နှင့် TailPanel-Style Admin Dashboard တို့ အပြည့်အစုံ ပါဝင်ပါသည်။

---

## မာတိကာ (Table of Contents)
1. [Project Overview & Architecture](#၁-project-overview--architecture)
2. [Database Schema & Tables Structure (MySQL Design - 8 Tables)](#၂-database-schema--tables-structure-mysql-design---8-tables)
3. [Environment Variables (.env)](#၃-environment-variables-env)
4. [package.json & Dependencies](#၄-packagejson--dependencies)
5. [config/database.js (Database Connection Pool)](#၅-configdatabasejs-database-connection-pool)
6. [app.js (Main Entry Point, Auto Schema & Middleware Pipeline - Line by Line)](#၆-appjs-main-entry-point-auto-schema--middleware-pipeline---line-by-line)
7. [middleware/auth.middleware.js (Authentication & Admin Guards - Line by Line)](#၇-middlewareauthmiddlewarejs-authentication--admin-guards---line-by-line)
8. [helpers/functions.js & helpers/mysql-session-store.js (Line by Line)](#၈-helpersfunctionsjs--helpersmysql-session-storejs-line-by-line)
9. [models/user.model.js (User & Avatar Model - Line by Line)](#၉-modelsusermodeljs-user--avatar-model---line-by-line)
10. [models/category.model.js (Category Database Model - Line by Line)](#၁၀-modelscategorymodeljs-category-database-model---line-by-line)
11. [models/tag.model.js (Tag Model & N+1 Prevention - Line by Line)](#၁၁-modelstagmodeljs-tag-model--n1-prevention---line-by-line)
12. [models/like.model.js & models/comment.model.js (Reader Likes & Comments - Line by Line)](#၁၂-modelslikemodeljs--modelscommentmodeljs-reader-likes--comments---line-by-line)
13. [models/post.model.js (Post Model & Batch Hydration - Line by Line)](#၁၃-modelspostmodeljs-post-model--batch-hydration---line-by-line)
14. [routes/user.routes.js, post.routes.js & admin.routes.js (Line by Line)](#၁၄-routesuserroutesjs-postroutesjs--adminroutesjs-line-by-line)
15. [controllers/user.controller.js (Auth, Avatar Upload & Prefetch-Safe Logout - Line by Line)](#၁၅-controllersusercontrollerjs-auth-avatar-upload--prefetch-safe-logout---line-by-line)
16. [controllers/post.controller.js (Post CRUD, Base64 Extractor, Reader Likes & Comments - Line by Line)](#၁၆-controllerspostcontrollerjs-post-crud-base64-extractor-reader-likes--comments---line-by-line)
17. [controllers/admin.controller.js (TailPanel Analytics, Roles & Taxonomy - Line by Line)](#၁၇-controllersadmincontrollerjs-tailpanel-analytics-roles--taxonomy---line-by-line)
18. [Admin Seeder & Migrations: create-admin.js & init_roles_categories_tags.js](#၁၈-admin-seeder--migrations-create-adminjs--init_roles_categories_tagsjs)
19. [EJS Syntax & Complete Guide (Attribute Escaping Pitfalls ပါဝင်)](#၁၉-ejs-syntax--complete-guide-attribute-escaping-pitfalls-ပါဝင်)
20. [Views, Styles & 60-30-10 Blue Design System (Medium & TailPanel UI)](#၂၀-views-styles--60-30-10-blue-design-system-medium--tailpanel-ui)
21. [Client-Side JavaScript (public/js/theme.js, medium.js & admin.js - Line by Line)](#၂၁-client-side-javascript-publicjsthemejs-mediumjs--adminjs---line-by-line)
22. [Data Flow & Request-Response Cycles](#၂၂-data-flow--request-response-cycles)
23. [Security Best Practices (လုံခြုံရေးဆိုင်ရာ ထည့်သွင်းစဉ်းစားချက်များ)](#၂၃-security-best-practices-လုံခြုံရေးဆိုင်ရာ-ထည့်သွင်းစဉ်းစားချက်များ)
24. [Common Errors & Troubleshooting (အဖြစ်များသော အမှားများနှင့် ဖြေရှင်းနည်းများ)](#၂၄-common-errors--troubleshooting-အဖြစ်များသော-အမှားများနှင့်-ဖြေရှင်းနည်းများ)
25. [အကျဉ်းချုပ် (Summary)](#၂၅-အကျဉ်းချုပ်-summary)

---

## ၁. Project Overview & Architecture

Project ၏ အဓိက Folder Structure မှာ အောက်ပါအတိုင်း ဖြစ်ပါသည်-

```text
sqlexpress_project/
├── .env                                 # Environment variables (DB credentials, Session secret, Port)
├── app.js                               # Express server, auto schema check, session store, globals, /library, /stats, /
├── package.json                         # Project dependencies & scripts (npm run dev)
├── create-admin.js                      # Admin account seeder script
├── migrations/
│   └── init_roles_categories_tags.js    # Initial DB schema migration & category/tag seeding
├── config/
│   └── database.js                      # MySQL2 Promise Connection Pool (limit 10)
├── middleware/
│   └── auth.middleware.js               # protect (Login Guard) & isAdmin (Admin Guard)
├── helpers/
│   ├── functions.js                     # Flash helper, access control, stripHtml, getExcerpt, calcReadTime, formatMediumDate
│   └── mysql-session-store.js           # Custom MySQL-backed express-session Store (restarts/navigation persistent)
├── models/
│   ├── user.model.js                    # Users CRUD, bcrypt hashing, avatar & role updates
│   ├── category.model.js                # Categories CRUD & post count aggregation
│   ├── tag.model.js                     # Tags CRUD, post_tags sync & batch N+1 prevention
│   ├── like.model.js                    # Reader like toggle (user:ID / guest:UUID), counts & reader liked Set
│   ├── comment.model.js                 # Reader responses CRUD, author joins & batch comment counts
│   └── post.model.js                    # Posts CRUD, category/tag filters, search & hydratePosts()
├── routes/
│   ├── user.routes.js                   # /users/* endpoints (Auth, Profile, Avatar upload, GET/POST Logout)
│   ├── post.routes.js                   # /posts/* endpoints (CRUD, Quill upload, /:id/like, /:id/comments)
│   └── admin.routes.js                  # /admin/* endpoints (Dashboard, Role switch, Category/Tag CRUD)
├── controllers/
│   ├── user.controller.js               # Register, Login, Session save, Multer avatar upload, Logout
│   ├── post.controller.js               # Post CRUD, Base64 image extractor, Reader likes & comments JSON/SSR
│   └── admin.controller.js              # TailPanel stats, 6-month chart series, User/Post/Taxonomy moderation
├── public/
│   ├── css/
│   │   ├── theme.css                    # color-scheme light/dark mapping & theme toggle button styles
│   │   ├── medium.css                   # 60-30-10 Blue theme (#E3F2FD/#90CAF9/#2196F3/#0D47A1) + DM Serif/DM Sans + Drawer
│   │   └── admin.css                    # TailPanel light-sidebar & Bento card/chart/table admin styles
│   ├── js/
│   │   ├── theme.js                     # 2-state Dark/Light mode toggle + cross-tab storage sync
│   │   ├── medium.js                    # Popovers, <dialog>, delegated Feed/Story Like, Comments, Avatar preview, Drawer
│   │   └── admin.js                     # Sidebar collapse, tab routing, confirm modal, Cmd+K global search & filters
│   ├── images/
│   │   └── hk-logo.svg                  # Custom blue-accent HK Blog brand SVG icon
│   └── uploads/                         # Uploaded cover photos, avatars & Quill inline images
└── views/
    ├── index.ejs                        # Home feed + hero banner + category/tag filter view + pagination
    ├── partials/
    │   ├── header.ejs                   # Sticky topbar, sidebar toggle, HK Blog logo, search, popover menu
    │   ├── sidebar.ejs                  # Medium-style left sidebar (desktop) & scroll-snap drawer (mobile < 1080px)
    │   ├── footer.ejs                   # Footer links, native delete <dialog>, live toast, client scripts
    │   ├── post_stats.ejs               # Interactive home/feed heart Like form + comment count link
    │   ├── theme_toggle.ejs             # Sun/Moon theme toggle button
    │   └── avatar.ejs                   # Reusable user avatar image or initial-letter circle
    ├── posts/
    │   ├── list.ejs                     # Author's "My Stories" management list + pagination
    │   ├── details.ejs                  # Single story view, like/bookmark/share bar, reader responses section
    │   ├── create.ejs / edit.ejs        # Distraction-free QuillJS editor forms
    │   ├── library.ejs                  # Client-side localStorage "Saved reading list" page
    │   └── stats.ejs                    # Author/platform likes & responses analytics summary page
    ├── user2/
    │   ├── register.ejs / login.ejs     # Distraction-free auth cards with password toggle & flash restore
    │   ├── profile.ejs / edit.ejs       # User profile, avatar upload/preview & story list
    │   └── user.ejs                     # Public Writers & Members directory
    └── admin/
        ├── dashboard.ejs                # TailPanel Bento overview, 6-month chart, distribution bars, tabbed workspace
        ├── layout/ (header, sidebar, topbar, footer)
        └── partials/ (alerts, stat_cards, posts_table, users_table, categories_manager, tags_manager, confirm_modal)
```

### MVC Architecture Diagram
```mermaid
flowchart LR
    Browser["Client Browser<br/>(EJS HTML + CSS + medium.js/admin.js)"] -->|"HTTP Request"| Routes["Routes (/users, /posts, /admin)"]
    Routes -->|"Middleware Check<br/>(session, protect, isAdmin)"| Controllers["Controllers (Business Logic)"]
    Controllers -->|"Prepared SQL / Promise.all"| Models["Models (MySQL2 Pool)"]
    Models -->|"Rows & Hydrated Counts"| Controllers
    Controllers -->|"res.render / res.json"| Views["Views (EJS Templates)"]
    Views -->|"Compiled HTML or JSON"| Browser
```

---

## ၂. Database Schema & Tables Structure (MySQL Design - 8 Tables)

ဤစနစ်တွင် MySQL Database (`express_db`) ထဲ၌ အောက်ပါ Table (၈) ခုကို စနစ်တကျ ချိတ်ဆက်ထားပါသည် (`app.js` စတင်တိုင်း `schemaReady` မှ လိုအပ်သော Table/Column များကို အလိုအလျောက် စစ်ဆေးဖန်တီးပေးပါသည်):

### ၁။ `users` Table
```sql
CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  avatar VARCHAR(255) NULL,              -- Profile ဓာတ်ပုံ filename (e.g. avatar_36_179500.jpeg)
  password VARCHAR(255) NOT NULL,        -- bcrypt hash ($2b$10$...)
  role VARCHAR(50) NOT NULL DEFAULT 'user',
  create_time DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

### ၂။ `categories` Table
```sql
CREATE TABLE categories (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE,
  description TEXT NULL,
  create_time DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

### ၃။ `tags` Table
```sql
CREATE TABLE tags (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE,
  create_time DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

### ၄။ `posts` Table
```sql
CREATE TABLE posts (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  title VARCHAR(255) NOT NULL,
  content LONGTEXT NOT NULL,             -- app.js မှ TEXT မှ LONGTEXT သို့ auto-upgrade လုပ်ထားသည်
  photo VARCHAR(255) NULL,
  category_id INT NULL,
  create_time DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
);
```

### ၅။ `post_tags` Junction Table (Many-to-Many)
```sql
CREATE TABLE post_tags (
  post_id INT NOT NULL,
  tag_id INT NOT NULL,
  PRIMARY KEY (post_id, tag_id),
  FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
  FOREIGN KEY (tag_id) REFERENCES tags(id) ON DELETE CASCADE
);
```

### ၆။ `post_likes` Table (Signed-in Users + Guest Readers)
```sql
CREATE TABLE post_likes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  post_id INT NOT NULL,
  user_id INT NULL,                                  -- Guest reader ဖြစ်ပါက NULL
  reader_key VARCHAR(100) NOT NULL,                  -- 'user:5' သို့မဟုတ် 'guest:uuid'
  create_time DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY unique_post_reader_like (post_id, reader_key),
  FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
```
> **ဆရာ့မှတ်ချက်**: အစောပိုင်းက `user_id NOT NULL` ဖြစ်ခဲ့သော်လည်း Account မဖွင့်ရသေးသော စာဖတ်သူ (Guest Reader) များပါ Like ပေးနိုင်စေရန် `user_id` ကို `NULL` ခွင့်ပြုပြီး `reader_key` (`user:ID` သို့မဟုတ် `guest:UUID`) ပေါ်တွင် `UNIQUE KEY` တည်ဆောက်ထားပါသည်။

### ၇။ `post_comments` Table (Reader Responses)
```sql
CREATE TABLE post_comments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  post_id INT NOT NULL,
  user_id INT NULL,
  guest_name VARCHAR(100) NULL,
  reader_key VARCHAR(100) NULL,
  content TEXT NOT NULL,
  create_time DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
```

### ၈။ `sessions` Table (`MySQLSessionStore`)
```sql
CREATE TABLE IF NOT EXISTS sessions (
  session_id VARCHAR(128) NOT NULL PRIMARY KEY,
  expires BIGINT UNSIGNED NOT NULL,
  data MEDIUMTEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```
> **ဆရာ့မှတ်ချက်**: `express-session` ၏ Default MemoryStore ကိုသုံးပါက `nodemon` restart တက်တိုင်း Login Session များ ပျောက်သွားတတ်သည်။ `sessions` table ထဲသို့ JSON အဖြစ် သိမ်းဆည်းခြင်းဖြင့် Server restart လုပ်သော်လည်း Login မပြုတ်တော့ပါ။

---

## ၃. Environment Variables (.env)

```ini
PORT = 3070
HOST = localhost
END_POINT = http://localhost:3070/

DB_HOST = localhost
DB_USER = root
DB_PASS = your_db_password
DB_NAME = express_db

SESSION_SECRET = secret_session_key_123
```

---

## ၄. package.json & Dependencies

```json
{
  "name": "sql-express",
  "version": "1.0.0",
  "main": "app.js",
  "scripts": {
    "dev": "nodemon app.js",
    "test": "echo \"Error: no test specified\" && exit 1"
  },
  "dependencies": {
    "bcrypt": "^5.1.1",
    "body-parser": "^1.20.2",
    "dotenv": "^16.4.5",
    "ejs": "^3.1.10",
    "express": "^4.19.2",
    "express-session": "^1.19.0",
    "helmet": "^8.1.0",
    "multer": "^1.4.5-lts.1",
    "mysql2": "^3.11.0"
  }
}
```

---

## ၅. config/database.js (Database Connection Pool)

```javascript
const mysql = require("mysql2");

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASS,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

module.exports = pool.promise();
```
- **Connection Pool**: Request တိုင်း connection အသစ်ဖွင့်/ပိတ်မလုပ်ဘဲ connection ၁၀ ခုကို ကြိုတင်ဖွင့်ကာ အလှည့်ကျ Reuse လုပ်သဖြင့် မြန်ဆန်သည်။
- **`pool.promise()`**: `async/await` ဖြင့် `const [rows] = await db.query(...)` ဟု တိုက်ရိုက်သုံးနိုင်စေသည်။

---

## ၆. app.js (Main Entry Point, Auto Schema & Middleware Pipeline - Line by Line)

`app.js` သည် Server တစ်ခုလုံး၏ Core Pipeline ဖြစ်ပြီး Database Schema Auto-Check, MySQL Session Store, Global View Data Hydration နှင့် Public Routes များ ပါဝင်ပါသည်။

```javascript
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
    // (post_likes, post_comments, users.avatar column checks & migrations...)
    console.log("Database schema check: posts.content, users.avatar, post_likes, and post_comments ready");
  } catch (err) {
    console.warn("Database schema notice:", err.message);
  }
})();

const Post = require("./models/post.model");
const Category = require("./models/category.model");
const Tag = require("./models/tag.model");
const Like = require("./models/like.model");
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
  res.locals.userId = sess.userId;
  res.locals.userName = sess.userName;
  res.locals.userAvatar = sess.userAvatar || null;
  res.locals.isLoggedIn = Boolean(sess.isLoggedIn);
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

  if (req.method === "GET" && !req.path.startsWith("/admin")) {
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
    } catch (_err) {}
  }
  next();
});

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

app.use("/users", require("./routes/user.routes"));
app.use("/posts", require("./routes/post.routes"));
app.use("/admin", require("./routes/admin.routes"));

app.get("/library", async (req, res) => { ... });
app.get("/stats", async (req, res) => { ... });
app.get("/", async (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = 6;
  const offset = (page - 1) * limit;
  const posts = await Post.getAll(limit, offset);
  const totalPosts = await Post.countAll();
  const totalPages = Math.ceil(totalPosts / limit);
  res.render("index", { title: "Home", posts, currentPage: page, totalPages, baseUrl: "/" });
});
```

### ဆရာ့ရှင်းလင်းချက်: လိုင်းတစ်ခုချင်းစီအလိုက် အသေးစိတ် (Teacher's Line-by-Line Breakdown)

1. **`express.json({ limit: "50mb" })` & `express.urlencoded({ extended: true, limit: "50mb" })`**:
   - Quill Editor ထဲတွင် စာများ/ပုံများ ရေးသားပေးပို့ရာ၌ Default Limit (100kb) ကျော်သွားပြီး `PayloadTooLargeError` မတက်စေရန် 50MB အထိ ခွင့်ပြုထားခြင်း ဖြစ်သည်။
2. **`const schemaReady = (async () => { ... })()` (Auto-Migration IIFE)**:
   - Server စတင်တိုင်း Column များ (`posts.content` -> `LONGTEXT`, `users.avatar`, `post_likes.reader_key`, `post_comments.guest_name`) ရှိ/မရှိ `SHOW COLUMNS` / `SHOW INDEX` ဖြင့် စစ်ဆေးပြီး မရှိသေးလျှင် `ALTER TABLE` / `CREATE TABLE IF NOT EXISTS` ဖြင့် အလိုအလျောက် ပြင်ဆင်ပေးသည်။
   - Middleware ထဲတွင် `await schemaReady;` ဟု ခေါ်ထားသောကြောင့် Schema ပြင်ဆင်မှု မပြီးမချင်း မည်သည့် Route query မျှ စောပြီး error မတက်စေရန် အာမခံပေးသည်။
3. **`MySQLSessionStore` နှင့် `cookie.maxAge = 7 days`, `sameSite: "lax"`**:
   - **7 days**: User သည် ၇ ရက်အတွင်း Browser ပြန်ဖွင့်တိုင်း Login ပြန်ဝင်စရာမလိုစေရန်။
   - **`sameSite: "lax"`**: ပြင်ပ Website မှ Form POST လုပ်တိုက်ခိုက်သည့် CSRF Attack များကို ကာကွယ်ပေးပြီး သာမန် Link နှိပ်ဝင်ခြင်းများတွင် Cookie ကို ပုံမှန်အတိုင်း ပို့ပေးသည်။
4. **Session Avatar Lazy Hydration (`if (sess.isLoggedIn && sess.userAvatar === undefined)`)**:
   - Avatar Feature မတိုင်ခင်က Login ဝင်ထားပြီးသား Session အဟောင်းများအတွက် User ကို Logout ထွက်ခိုင်းစရာမလိုဘဲ DB မှ `avatar` တန်ဖိုးကို ၁ ကြိမ်တည်း ဆွဲယူပြီး Session ထဲ ဖြည့်ပေးသည်။
5. **`res.locals.readerKey` နှင့် `res.locals.likedPostIdSet`**:
   - Login ဝင်ထားသူဖြစ်ပါက `user:<id>`၊ Guest Reader ဖြစ်ပါက `guest:<uuid>` ဟု ခွဲခြားသတ်မှတ်သည်။
   - `GET` request တိုင်း (Admin မှလွဲ၍) `Promise.all` ဖြင့် `navCategories`, `navTags`, `staffPicks`, `navWriters` (Sidebar Following စာရင်း), နှင့် `likedPostIdSet` (လက်ရှိစာဖတ်သူ Like နှိပ်ထားပြီးသော Post ID Set) ကို တစ်ပြိုင်နက် ဆွဲယူပေးသဖြင့် Home Page နှင့် Feed Page တိုင်းတွင် Heart Icon များ အနီရောင် (`aria-pressed="true"`) ပြသနိုင်သည်။
6. **`res.locals.hideSidebar`**:
   - Login, Register နှင့် Story Create/Edit စာမျက်နှာများတွင် စာရေး/Login ဝင်ခြင်းကိုသာ အာရုံစိုက်နိုင်စေရန် (Distraction-Free Mode) Left Sidebar ကို ဖျောက်ထားပေးသည်။
7. **`GET /library` & `GET /stats` Routes**:
   - `/library`: Saved reading list UI (`views/posts/library.ejs`) အတွက် Post များကို render ပေးသည်။
   - `/stats`: Login ဝင်ထားသူဖြစ်ပါက မိမိ၏ Post များ (`Post.getAuthorPosts`), ဧည့်သည်ဖြစ်ပါက Platform Post များ၏ `totalLikes` နှင့် `totalComments` ကို `.reduce()` ဖြင့် ပေါင်းတွက်ပြီး `views/posts/stats.ejs` သို့ ပို့ပေးသည်။

---

## ၇. middleware/auth.middleware.js (Authentication & Admin Guards - Line by Line)

Middleware ဆိုသည်မှာ HTTP Request သည် Controller ဆီသို့ မရောက်မီ ကြားဖြတ်စစ်ဆေးပေးသည့် **"လုံခြုံရေးတံခါးစောင့် (Security Guard)"** ဖြစ်ပါသည်။

```javascript
// middleware/auth.middleware.js
const protect = (req, res, next) => {
  if (req.session.isLoggedIn) {
    next();
  } else {
    res.redirect("/users/login");
  }
};

const isAdmin = (req, res, next) => {
  if (!req.session.isLoggedIn) {
    return res.redirect("/users/login");
  }
  if (req.session.role === "admin") {
    return next();
  }
  return res.status(403).render("index", {
    title: "Access Denied",
    posts: [],
    currentPage: 1,
    totalPages: 0,
    baseUrl: "/",
    error: "Access Denied: Administrator permissions required.",
  });
};

module.exports = { protect, isAdmin };
```

- **`protect`**: `req.session.isLoggedIn` စစ်ပြီး Login မဝင်ထားပါက `/users/login` သို့ redirect လုပ်သည်။
- **`isAdmin`**: Login ဝင်ထားပြီး `req.session.role === "admin"` ဖြစ်မှသာ `next()` ဖြင့် ခွင့်ပြုပြီး၊ သာမန် user ဖြစ်ပါက HTTP `403 Forbidden` ဖြင့် Access Denied ပြသည်။

---

## ၈. helpers/functions.js & helpers/mysql-session-store.js (Line by Line)

### ၁။ `helpers/functions.js` (Flash, Access Guard & Editorial Formatting Helpers)

```javascript
const getSessionFlash = (req) => {
  const old = req.session ? req.session.old || {} : {};
  const message = req.session ? req.session.message || null : null;
  if (req.session) {
    delete req.session.old;
    delete req.session.message;
  }
  return { old, message };
};

const checkUserAccess = (req, res, user, viewPath, title) => {
  if (user === undefined || user.length === 0) {
    res.render(viewPath, { title, message: "User not found", old: null, user: null });
    return false;
  }
  if (req.session.userId !== user.id) {
    res.render(viewPath, { title, message: "You are not authorized to view this profile", old: null, user: null });
    return false;
  }
  return true;
};

const stripHtml = (html) => {
  if (!html || typeof html !== "string") return "";
  return html
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
};

const getExcerpt = (html, maxLength = 145) => {
  const text = stripHtml(html);
  if (text.length <= maxLength) return text;
  const sliced = text.slice(0, maxLength);
  const lastSpace = sliced.lastIndexOf(" ");
  return (lastSpace > 40 ? sliced.slice(0, lastSpace) : sliced).trim() + "…";
};

const calcReadTime = (html) => {
  const text = stripHtml(html);
  if (!text) return 1;
  const words = text.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
};

const formatMediumDate = (dateInput) => {
  if (!dateInput) return "";
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return String(dateInput);
  const now = new Date();
  const options =
    d.getFullYear() === now.getFullYear()
      ? { month: "short", day: "numeric" }
      : { month: "short", day: "numeric", year: "numeric" };
  return d.toLocaleDateString("en-US", options);
};
```

#### ဆရာ့ရှင်းလင်းချက်:
- **`getSessionFlash(req)`**: Validation error ဖြစ်ပြီး redirect လုပ်သည့်အခါ Old Input နှင့် Error Message ကို Session ထဲ ယာယီသိမ်းပြီး နောက် Page တွင် ၁ ကြိမ်သာ ပြကာ `delete` ဖြင့် ချက်ချင်း ရှင်းပစ်သည့် **Flash Pattern** ဖြစ်သည်။
- **`stripHtml(html)`**: QuillJS မှ ထွက်လာသော HTML Tags (`<p>`, `<img>`, `<script>`) များနှင့် HTML Entities (`&nbsp;`, `&amp;`) များကို ဖယ်ရှားပြီး စာသားသန့်သန့် ထုတ်ပေးသည်။
- **`getExcerpt(html, maxLength)`**: စာလုံးအလယ်တည့်တည့်မှ မပြတ်သွားစေရန် `sliced.lastIndexOf(" ")` ဖြင့် နောက်ဆုံး Space နေရာတွင် ဖြတ်ပြီး `…` ထည့်ပေးသည်။
- **`calcReadTime(html)`**: ပျမ်းမျှ လူတစ်ဦး တစ်မိနစ် စကားလုံး ၂၀၀ (200 WPM) နှုန်းဖြင့် တွက်ချက်ကာ အနည်းဆုံး `1 min read` ဟု ပြပေးသည်။
- **`formatMediumDate(dateInput)`**: ယခုနှစ်အတွင်း Post ဖြစ်ပါက `"Nov 19"` ဟု တိုတိုပြပြီး၊ ယခင်နှစ်များဖြစ်ပါက `"Nov 19, 2025"` ဟု နှစ်ပါ တွဲပြပေးသည်။

### ၂။ `helpers/mysql-session-store.js` (Custom MySQL Session Store)

```javascript
const session = require("express-session");

class MySQLSessionStore extends session.Store {
  constructor(pool, options = {}) {
    super();
    this.pool = pool;
    this.ttlMs = options.ttlMs || 7 * 24 * 60 * 60 * 1000;
    this.ready = this.ensureTable();
  }

  async ensureTable() { ... } // CREATE TABLE IF NOT EXISTS sessions ...

  computeExpires(sess) {
    if (sess && sess.cookie && sess.cookie.expires) {
      return new Date(sess.cookie.expires).getTime();
    }
    if (sess && sess.cookie && typeof sess.cookie.maxAge === "number") {
      return Date.now() + sess.cookie.maxAge;
    }
    return Date.now() + this.ttlMs;
  }

  async get(sid, cb) {
    try {
      await this.ready;
      const [rows] = await this.pool.query(
        "SELECT data, expires FROM sessions WHERE session_id = ? LIMIT 1",
        [sid]
      );
      if (!rows || rows.length === 0) return cb(null, null);

      const row = rows[0];
      if (Number(row.expires) < Date.now()) {
        await this.pool.query("DELETE FROM sessions WHERE session_id = ?", [sid]);
        return cb(null, null);
      }
      return cb(null, JSON.parse(row.data));
    } catch (err) {
      return cb(err);
    }
  }

  async set(sid, sess, cb) {
    try {
      await this.ready;
      const expires = this.computeExpires(sess);
      const data = JSON.stringify(sess);
      await this.pool.query(
        `INSERT INTO sessions (session_id, expires, data)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE expires = VALUES(expires), data = VALUES(data)`,
        [sid, expires, data]
      );
      return cb && cb(null);
    } catch (err) {
      return cb && cb(err);
    }
  }

  async destroy(sid, cb) { ... } // DELETE FROM sessions WHERE session_id = ?
  async touch(sid, sess, cb) { ... }   // UPDATE sessions SET expires = ? WHERE session_id = ?
}
```

#### ဆရာ့ရှင်းလင်းချက်:
- **`extends session.Store`**: `express-session` ၏ Store Interface ဖြစ်သော `get`, `set`, `destroy`, `touch` (Callback-style `(err, result)`) ကို လိုက်နာတည်ဆောက်ထားခြင်း ဖြစ်သည်။
- **`await this.ready`**: Table မဖန်တီးရသေးမီ query မ run မိစေရန် Constructor ထဲမှ Promise ကို စောင့်ဆိုင်းသည်။
- **`ON DUPLICATE KEY UPDATE`**: Session ID အသစ်ဖြစ်လျှင် Insert လုပ်ပြီး ရှိပြီးသား Session Update ဖြစ်ပါက `expires` နှင့် `data` ကိုသာ Update လုပ်ပေးသဖြင့် Race condition ကင်းဝေးသည်။
- **သက်တမ်းစစ်ဆေးခြင်း (`Number(row.expires) < Date.now()`)**: သက်တမ်းကုန်ပြီးသား Session ဖြစ်ပါက Database မှ ဖျက်ပစ်ပြီး `cb(null, null)` ပြန်ပေးသဖြင့် Guest/Logged-out အခြေအနေသို့ မှန်ကန်စွာ ပြောင်းလဲစေသည်။

---

## ၉. models/user.model.js (User & Avatar Model - Line by Line)

```javascript
const db = require("../config/database");
const bcrypt = require("bcrypt");

class User {
  static async getAll() {
    const [users] = await db.query("SELECT * FROM users");
    return users;
  }

  static async create(name, email, password, role = "user") {
    let oldUser = await User.findByEmail(email);
    if (oldUser) throw new Error("User already exists");
    const hashedPassword = await bcrypt.hash(password, 10);
    const [result] = await db.query(
      "INSERT INTO users (name, email, password, role, create_time) VALUES (?, ?, ?, ?, ?)",
      [name, email, hashedPassword, role, new Date()]
    );
    return result.insertId;
  }

  static async findByEmail(email) {
    const [user] = await db.query("SELECT * FROM users WHERE email = ?", [email]);
    return user[0];
  }

  static async findById(id) {
    const [user] = await db.query("SELECT * FROM users WHERE id = ?", [id]);
    return user[0];
  }

  static async update(id, name, email, avatar = undefined) {
    if (avatar !== undefined) {
      await db.query("UPDATE users SET name = ?, email = ?, avatar = ? WHERE id = ?", [
        name,
        email,
        avatar,
        id,
      ]);
    } else {
      await db.query("UPDATE users SET name = ?, email = ? WHERE id = ?", [name, email, id]);
    }
  }

  static async updateAvatar(id, avatar) {
    await db.query("UPDATE users SET avatar = ? WHERE id = ?", [avatar, id]);
  }

  static async updateRole(id, role) {
    await db.query("UPDATE users SET role = ? WHERE id = ?", [role, id]);
  }

  static async delete(id) {
    await db.query("DELETE FROM users WHERE id = ?", [id]);
  }

  static async countAll() {
    const [rows] = await db.query("SELECT COUNT(*) as count FROM users");
    return rows[0].count;
  }
}
```
- **`avatar = undefined` Parameter Check**: `User.update(id, name, email, nextAvatar)` တွင် Avatar မပြောင်းဘဲ Name/Email သီးသန့် ပြင်ဆင်ချိန်၌ ရှိပြီးသား `avatar` တန်ဖိုးကို မဖျက်မိစေရန် `undefined` နှင့် စစ်ဆေးခွဲထုတ်ထားပြီး၊ တိုက်ရိုက် Profile မှ ပုံတင်သည့်အခါ `User.updateAvatar(id, nextAvatar)` ကို သုံးထားသည်။

---

## ၁၀. models/category.model.js (Category Database Model - Line by Line)

```javascript
const db = require("../config/database");

class Category {
  static async getAll() {
    const [rows] = await db.query("SELECT * FROM categories ORDER BY name ASC");
    return rows;
  }

  static async getWithPostCount() {
    const [rows] = await db.query(`
      SELECT c.*, COUNT(p.id) AS post_count
      FROM categories c
      LEFT JOIN posts p ON c.id = p.category_id
      GROUP BY c.id
      ORDER BY c.name ASC
    `);
    return rows;
  }

  static async findById(id) {
    const [rows] = await db.query("SELECT * FROM categories WHERE id = ?", [id]);
    return rows[0];
  }

  static async create(name, description = null) {
    const [result] = await db.query(
      "INSERT INTO categories (name, description) VALUES (?, ?)",
      [name.trim(), description]
    );
    return result.insertId;
  }

  static async delete(id) {
    await db.query("DELETE FROM categories WHERE id = ?", [id]);
  }

  static async countAll() {
    const [rows] = await db.query("SELECT COUNT(*) AS count FROM categories");
    return rows[0].count;
  }
}
```
- **`LEFT JOIN posts p ON c.id = p.category_id` + `COUNT(p.id)`**: `INNER JOIN` သို့မဟုတ် `COUNT(*)` သုံးပါက Post ၀ ခုသာ ရှိသေးသော Category များ ပျောက်သွားခြင်း သို့မဟုတ် 1 ဟု မှားရေတွက်ခြင်း ဖြစ်တတ်သဖြင့် `LEFT JOIN` + `COUNT(p.id)` ကို သုံးထားသည်။

---

## ၁၁. models/tag.model.js (Tag Model & N+1 Prevention - Line by Line)

`Tag` Model တွင် အရေးကြီးဆုံး Methods (၂) ခုမှာ:
1. **`setPostTags(postId, tagInput)`**:
   - `DELETE FROM post_tags WHERE post_id = ?` ဖြင့် tag အဟောင်းများကို ရှင်းထုတ်သည်။
   - Array သို့မဟုတ် ကော်မာခံ String (`"JS, NodeJS"`) ကို `.split(",").map(...).filter(Boolean)` ဖြင့် ခွဲထုတ်သည်။
   - Tag ရှိပြီးသားဖြစ်ပါက `id` ကို ယူပြီး မရှိသေးပါက `tags` table ထဲ အသစ်ထည့်ကာ `INSERT IGNORE INTO post_tags (post_id, tag_id)` ဖြင့် ချိတ်ဆက်သည်။
2. **`attachTagsToPosts(posts)` (N+1 Query Problem ကာကွယ်ခြင်း)**:
   - Post ၁၀ ခုအတွက် Loop ပတ်ပြီး Query ၁၀ ကြိမ် မ run ဘဲ `WHERE pt.post_id IN (?)` ဖြင့် **Query ၁ ကြိမ်တည်း** run ကာ JavaScript Map (`tagMap[row.post_id]`) ဖြင့် Post တစ်ခုချင်းစီသို့ `post.tags` ထည့်ပေးသည်။

---

## ၁၂. models/like.model.js & models/comment.model.js (Reader Likes & Comments - Line by Line)

### ၁။ `models/like.model.js` (Toggle Likes & Reader Liked State)

```javascript
// models/like.model.js
const db = require("../config/database");

class Like {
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
      posts.forEach((post) => {
        post.like_count = post.like_count || 0;
      });
    }
    return posts;
  }
}
```

#### ဆရာ့ရှင်းလင်းချက်:
- **`toggle(postId, readerKey, userId)`**:
  - အရင်ဆုံး `SELECT id FROM post_likes WHERE post_id = ? AND reader_key = ?` ဖြင့် Like နှိပ်ထားပြီးသားလား စစ်သည်။
  - ရှိပြီးသားဆိုလျှင် `DELETE` လုပ်ပြီး `liked = false` (Unlike)၊ မရှိသေးပါက `INSERT IGNORE` ဖြင့် ထည့်ကာ `liked = true` (Like) ပြုလုပ်သည်။
  - `INSERT IGNORE` သုံးထားသဖြင့် Double-click မိပြီး Request ၂ ခု ပြိုင်ဝင်လျှင်ပင် `UNIQUE KEY` Duplicate Error မတက်စေရန် ကာကွယ်ထားသည်။
- **`getLikedPostIdsByReader(readerKey)`**:
  - `new Set(...)` အဖြစ် return ပြန်ပေးသဖြင့် Home Page ရှိ Post တိုင်းတွင် `locals.likedPostIdSet.has(Number(post.id))` ဟု **O(1)** အမြန်နှုန်းဖြင့် Like ပေးထားခြင်း ရှိ/မရှိ ချက်ချင်း စစ်ဆေးနိုင်သည်။
- **`attachLikeCountsToPosts(posts)`**:
  - `GROUP BY post_id` ဖြင့် Home/Feed စာမျက်နှာရှိ Post အားလုံး၏ Like အရေအတွက်ကို SQL Query ၁ ကြိမ်တည်းဖြင့် စုစည်းတွဲစပ်ပေးသည်။

### ၂။ `models/comment.model.js` (Reader Responses)

```javascript
// models/comment.model.js
const db = require("../config/database");

class Comment {
  static async getByPostId(postId) {
    const [rows] = await db.query(
      `SELECT c.*, COALESCE(u.name, c.guest_name, 'Reader') AS author, u.avatar AS author_avatar, u.role AS author_role
       FROM post_comments c
       LEFT JOIN users u ON c.user_id = u.id
       WHERE c.post_id = ?
       ORDER BY c.id DESC`,
      [Number(postId)],
    );
    return rows;
  }

  static async create(postId, { userId = null, guestName = null, readerKey = null, content }) {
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
  }

  static async attachCommentCountsToPosts(posts) {
    if (!posts || posts.length === 0) return posts;
    const postIds = posts.map((p) => p.id);
    const [rows] = await db.query(
      "SELECT post_id, COUNT(*) AS count FROM post_comments WHERE post_id IN (?) GROUP BY post_id",
      [postIds],
    );
    const countMap = {};
    for (const row of rows) countMap[row.post_id] = Number(row.count);
    posts.forEach((post) => { post.comment_count = countMap[post.id] || 0; });
    return posts;
  }
}
```
- **`COALESCE(u.name, c.guest_name, 'Reader') AS author`**: Signed-in user ဖြစ်ပါက `users.name`၊ Guest reader ဖြစ်ပါက `guest_name`၊ နှစ်ခုလုံး `NULL` ဖြစ်ပါက `'Reader'` ဟု SQL ထဲတွင် အစဉ်အတိုင်း Fallback ယူပေးသည့် အလွန်သန့်ရှင်းသော SQL Function ဖြစ်သည်။

---

## ၁၃. models/post.model.js (Post Model & Batch Hydration - Line by Line)

`Post` Model ၏ အရေးကြီးသော အဆင့်မြှင့်တင်မှုမှာ **`Post.hydratePosts(rows)`** ဖြစ်ပါသည်:

```javascript
// models/post.model.js
const db = require("../config/database");
const Tag = require("./tag.model");
const Like = require("./like.model");
const Comment = require("./comment.model");

class Post {
  static async hydratePosts(rows) {
    if (!rows || rows.length === 0) return rows;
    await Promise.all([
      Tag.attachTagsToPosts(rows),
      Like.attachLikeCountsToPosts(rows),
      Comment.attachCommentCountsToPosts(rows),
    ]);
    return rows;
  }

  static async getAll(limit = 10, offset = 0) {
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
  }
  // getAuthorPosts, search, getByCategory, getByTag တို့အားလုံး Post.hydratePosts(rows) ကို ခေါ်သုံးကြသည်
}
```
- **Parallel Batch Hydration (`Promise.all`)**: `getAll`, `getAuthorPosts`, `search`, `getByCategory`, `getByTag` တို့မှ ရလာသော Post list တိုင်းအတွက် **Tags + Like Counts + Comment Counts** ၃ မျိုးလုံးကို တစ်ပြိုင်နက် Batch Query ၃ ခုတည်းဖြင့် တွဲစပ်ပေးသဖြင့် Home Feed နှင့် Admin Dashboard နှစ်ခုလုံးတွင် Real-time Counts ရရှိသည်။
- **`users.avatar AS author_avatar`**: Author တစ်ဦးချင်းစီ၏ Profile ဓာတ်ပုံကိုပါ Post card ထဲတွင် ပြသနိုင်စေသည်။

---

## ၁၄. routes/user.routes.js, post.routes.js & admin.routes.js (Line by Line)

### ၁။ `routes/user.routes.js`
```javascript
router.get("/", userController.allUsers);
router.get("/register", userController.showRegisterForm);
router.post("/register", userController.register);
router.get("/login", userController.showLoginForm);
router.post("/login", userController.login);
router.get("/logout", userController.logout);
router.post("/logout", userController.logout);
router.get("/profile/:id", protect, userController.showProfile);
router.get("/edit/:id", protect, userController.showEditForm);
router.post("/update/:id", protect, userController.update);
router.post("/avatar/:id", protect, userController.uploadAvatar);
router.post("/delete/:id", protect, userController.delete);
```
- **`POST /logout` + `protect` on `/update`, `/avatar`, `/delete`**: Logout ကို `<form method="POST">` ဖြင့်သုံးထားသဖြင့် Browser ၏ Speculative Prefetch ကြောင့် မတော်တဆ Sign out ဖြစ်သွားခြင်းမှ ကာကွယ်ပေးပြီး၊ Profile Avatar Upload အတွက် `/avatar/:id` route သီးသန့် ထည့်သွင်းထားသည်။

### ၂။ `routes/post.routes.js`
```javascript
router.get("/", protect, postController.index);
router.get("/create", protect, postController.showCreateForm);
router.post("/create", protect, postController.create);
router.get("/edit/:id", protect, postController.showEditForm);
router.post("/update/:id", protect, postController.update);
router.post("/delete/:id", protect, postController.delete);
router.get("/search", postController.search);
router.get("/category/:id", postController.byCategory);
router.get("/tag/:id", postController.byTag);
router.post("/upload-image", protect, postController.uploadImage);

// Reader Like & Comment endpoints (Signed-in & Guest readers နှစ်မျိုးလုံးသုံးနိုင်သည်)
router.post("/comments/:commentId/delete", postController.deleteComment);
router.post("/:id/like", postController.toggleLike);
router.post("/:id/comments", postController.createComment);

router.get("/:id", postController.details); // Specific routes များ၏ အောက်ဆုံးတွင်သာ ထားရမည်
```

### ၃။ `routes/admin.routes.js`
```javascript
router.get("/", isAdmin, adminController.dashboard);
router.post("/posts/delete/:id", isAdmin, adminController.deletePost);
router.post("/users/delete/:id", isAdmin, adminController.deleteUser);
router.post("/users/role/:id", isAdmin, adminController.updateUserRole);
router.post("/categories/create", isAdmin, adminController.createCategory);
router.post("/categories/delete/:id", isAdmin, adminController.deleteCategory);
router.post("/tags/create", isAdmin, adminController.createTag);
router.post("/tags/delete/:id", isAdmin, adminController.deleteTag);
```

---

## ၁၅. controllers/user.controller.js (Auth, Avatar Upload & Prefetch-Safe Logout - Line by Line)

`controllers/user.controller.js` တွင် အဓိက ထည့်သွင်းထားသော Production နည်းပညာများ:

1. **Avatar Multer Storage + File Validation & Size Limit**:
   ```javascript
   const uploadAvatarMiddleware = multer({
     storage: avatarStorage,
     limits: { fileSize: 5 * 1024 * 1024 }, // 5MB Limit
     fileFilter: (_req, file, cb) => {
       const allowed = ["image/jpeg", "image/png", "image/webp", "image/gif"];
       cb(null, allowed.includes(file.mimetype)); // (မဟုတ်ပါက Error)
     },
   }).single("avatar");
   ```
   - Filename ကို `avatar_${req.params.id}_${Date.now()}${ext}` ဟု သတ်မှတ်ပြီး၊ ပုံအသစ်တင်လိုက်တိုင်း `removeAvatarFile(existing.avatar)` ဖြင့် Disk ပေါ်ရှိ ပုံအဟောင်းကို ရှင်းထုတ်ပေးသဖြင့် Server Storage မပြည့်စေပါ။
2. **`req.session.save(() => res.redirect("/"))` (Session Persistence Timing Fix)**:
   - Login အောင်မြင်ချိန် (`exports.login`)၊ Profile/Avatar Update ချိန် နှင့် Logout ချိန်တို့တွင် `req.session.save(...)` ၏ Callback ထဲ၌ `res.redirect(...)` ခေါ်ထားသည်။
   - **အဘယ်ကြောင့်နည်း**: Express သည် Redirect response ကို အရင်ပို့လိုက်ပြီးမှ MySQL Store ထဲ Session မသိမ်းရသေးခင် Browser က Home Route (`/`) ကို ချက်ချင်း ထပ်ခေါ်ပါက Session မတွေ့ဘဲ Sign out ဖြစ်သွားတတ်သည့် Race Condition ကို အပြည့်အဝ ဖြေရှင်းပေးသည်။
3. **Prefetch-Safe Logout (`exports.logout`)**:
   ```javascript
   const secPurpose = String(req.headers["sec-purpose"] || "").toLowerCase();
   const purpose = String(req.headers.purpose || "").toLowerCase();
   if (req.method === "GET" && (secPurpose.includes("prefetch") || secPurpose.includes("prerender") || purpose === "prefetch")) {
     return res.status(204).end();
   }
   ```
   - ခေတ်မီ Browser များ (Chrome/Safari) သည် Link များကို ကြိုတင် Preload/Prefetch လုပ်တတ်သဖြင့် `GET /users/logout` ကို Browser က နောက်ကွယ်မှ ကြိုခေါ်မိပြီး User မနှိပ်ဘဲ Logout ဖြစ်သွားသည့် Bug ကို ကာကွယ်ထားသည်။

---

## ၁၆. controllers/post.controller.js (Post CRUD, Base64 Extractor, Reader Likes & Comments - Line by Line)

`controllers/post.controller.js` ရှိ အဓိက Logic များ:

1. **`processBase64Images(content)`**:
   - QuillJS ထဲသို့ Paste/Drag လုပ်ထည့်လိုက်သော Base64 Data URI ပုံကြီးများ (`data:image/png;base64,...`) ကို Regex ဖြင့် ရှာဖွေကာ `./public/uploads/editor_...` ဖိုင်အဖြစ် Disk ပေါ်သို့ ရေးထုတ်ပြီး HTML ထဲတွင် `<img src="/uploads/editor_...">` ဟု အစားထိုးပေးသည်။ Database ထဲတွင် Megabytes ချီသော Base64 စာသားများ မသိမ်းရတော့ပေ။
2. **`getExistingReaderKey(req)` vs `resolveReader(req)`**:
   - `getExistingReaderKey(req)`: `GET` request များတွင် Empty Guest Session မဖန်တီးဘဲ ရှိပြီးသား `user:ID` သို့မဟုတ် `guest:UUID` ကိုသာ ဖတ်ယူသည်။
   - `resolveReader(req)`: User က Like နှိပ်ခြင်း သို့မဟုတ် Comment ရေးခြင်း (`POST`) လုပ်မှသာ Login မဝင်ထားသေးသော Guest အတွက် `req.session.readerId = crypto.randomUUID()` ထုတ်ပေးပြီး DB ထဲ မှတ်သားသည်။
3. **`toggleLike(req, res)` (AJAX JSON + Safe Referrer Redirect)**:
   ```javascript
   const wantsJson =
     (req.headers.accept && req.headers.accept.includes("application/json")) || req.xhr;
   ...
   const { userId, readerKey } = resolveReader(req);
   const result = await Like.toggle(post.id, readerKey, userId);
   if (wantsJson) return res.status(200).json(result);
   ```
   - JavaScript မှ `fetch(..., { headers: { Accept: 'application/json' } })` ဖြင့် လာပါက `{ liked, likeCount }` JSON ပြန်ပေးပြီး Refresh မဖြစ်ဘဲ UI ချက်ချင်းပြောင်းစေသည်။ JS မပါဘဲ Form submit ဖြစ်ပါက Same-host `Referrer` URL စစ်ဆေးပြီး မူလ Feed စာမျက်နှာသို့ ဘေးကင်းစွာ ပြန်ပို့ပေးသည်။
4. **`createComment` & `deleteComment`**:
   - **Validation**: စာသားမပါလျှင် `400`၊ စာလုံး ၂၀၀၀ ကျော်လျှင် `400` ပြန်ပေးသည်။
   - **Delete Authorization**: Comment ရေးသားသူ Account (`comment.user_id === req.session.userId`)၊ Guest Session တူညီသူ (`comment.reader_key === readerKey`)၊ သို့မဟုတ် Admin (`req.session.role === 'admin'`) ဖြစ်မှသာ ဖျက်ခွင့်ပြုသည်။

---

## ၁၇. controllers/admin.controller.js (TailPanel Analytics, Roles & Taxonomy - Line by Line)

TailPanel-Style Admin Dashboard UI အတွက် Real-time Analytics တွက်ချက်ပေးပုံ:

```javascript
exports.dashboard = async (req, res) => {
  const [totalUsers, totalPosts, totalCategories, totalTags, users, posts, categories, tags] =
    await Promise.all([
      User.countAll(), Post.countAll(), Category.countAll(), Tag.countAll(),
      User.getAll(), Post.getAll(100, 0), Category.getWithPostCount(), Tag.getWithUsageCount(),
    ]);

  const adminCount = (users || []).filter((u) => u.role === "admin").length;
  const regularUserCount = (users || []).length - adminCount;
  const totalLikes = (posts || []).reduce((acc, p) => acc + (Number(p.like_count) || 0), 0);
  const totalComments = (posts || []).reduce((acc, p) => acc + (Number(p.comment_count) || 0), 0);
  const mediaPostsCount = (posts || []).filter((p) => Boolean(p.photo)).length;

  // Build last 6 months publishing & engagement series
  const now = new Date();
  const monthBuckets = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    monthBuckets.push({
      key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
      label: d.toLocaleDateString("en-US", { month: "short" }),
      posts: 0,
      engagement: 0,
    });
  }
  const bucketMap = Object.fromEntries(monthBuckets.map((b) => [b.key, b]));
  for (const p of posts || []) {
    const rawDate = p.create_time || p.created_at;
    if (!rawDate) continue;
    const dt = new Date(rawDate);
    if (Number.isNaN(dt.getTime())) continue;
    const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
    if (bucketMap[key]) {
      bucketMap[key].posts += 1;
      bucketMap[key].engagement += (Number(p.like_count) || 0) + (Number(p.comment_count) || 0);
    }
  }
  ...
};
```
- **`Promise.all([...])`**: Database Query ၈ ခုကို အပြိုင် run ပြီး `Post.getAll(100, 0)` ထဲမှ Hydrated `like_count` & `comment_count` များကို `.reduce()` ဖြင့် စုစည်းတွက်ထုတ်သည်။
- **6-Month Bucket Aggregator**: `YYYY-MM` Hash Map ဖြင့် လွန်ခဲ့သော ၆ လအတွင်း Post အသစ်အရေအတွက်နှင့် Engagement (Likes + Comments) ကို တွက်ချက်ကာ Overview Bar Chart သို့ ပို့ပေးသည်။
- **Self-Deletion & Self-Demotion Guards**: Admin သည် မိမိအကောင့်ကိုယ်တိုင် ဖျက်ခြင်း (`cannot_delete_self`) သို့မဟုတ် User role သို့ ချခြင်း (`cannot_demote_self`) မပြုလုပ်နိုင်အောင် Redirect Alert များဖြင့် တားဆီးထားသည်။

---

## ၁၈. Admin Seeder & Migrations: create-admin.js & init_roles_categories_tags.js

- **`node create-admin.js`**: `admin@gmail.com` / `password123` ဖြင့် Default Admin အကောင့် မရှိသေးလျှင် `bcrypt.hash(password, 10)` လုပ်ပြီး `role = 'admin'` ဖြင့် Insert လုပ်ပေးသည်။
- **`node migrations/init_roles_categories_tags.js`**: `users.role`, `categories`, `tags`, `posts.category_id`, `post_tags` table များနှင့် မူလ Categories/Tags (`Technology`, `Lifestyle`, `Education`, `Business`, `JavaScript`, `NodeJS`, etc.) ကို `INSERT IGNORE` ဖြင့် Seed လုပ်ပေးသည်။

---

## ၁၉. EJS Syntax & Complete Guide (Attribute Escaping Pitfalls ပါဝင်)

EJS တွင် `<%` နှင့် `%>` အကြား Tag (၄) မျိုးကို အဓိက သုံးသည်:

| Tag Syntax | နာမည် | လုပ်ဆောင်ချက် | ဥပမာ |
| :--- | :--- | :--- | :--- |
| `<%= ... %>` | **Escaped Output** | HTML characters (`<`, `>`, `"`) ကို Escape လုပ်ပြီး ထုတ်ပြသည် (XSS Safe) | `<%= post.title %>` |
| `<%- ... %>` | **Unescaped Output** | Raw HTML အတိုင်း ထုတ်ပြသည် (Includes / Quill HTML အတွက်သာ) | `<%- include('partials/header') %>` |
| `<% ... %>` | **Scriptlet Tag** | JS Logic (`if`, `for`, `forEach`) run သည် (Output မထွက်ပါ) | `<% if (isLoggedIn) { %>` |
| `<%# ... %>` | **Comment Tag** | EJS မှတ်ချက် (HTML Output ထဲ မပါပါ) | `<%# comment %>` |

> [!WARNING]
> **အလွန်အရေးကြီးသော EJS Attribute Escaping Pitfall (Pagination Bug မှ သင်ခန်းစာ):**
> HTML Tag Attribute ထဲတွင် `<%= isActive ? 'aria-current="page"' : '' %>` ဟု ရေးမိပါက EJS သည် `"` ကို `&#34;` အဖြစ် Escape လုပ်ပစ်သဖြင့် HTML DOM တွင် `aria-current=&#34;page&#34;` ထွက်လာကာ CSS Selector `[aria-current="page"]` အလုပ်မလုပ်တော့ပါ။
> - **မမှန်**: `<a class="m-page-link" <%= isActive ? 'aria-current="page"' : '' %>>`
> - **အမှန်**: `<a class="m-page-link" <% if (isActive) { %>aria-current="page"<% } %>>`

- **Safe Variable Checking**: Variable မသေချာပါက `typeof totalPages !== 'undefined'` သို့မဟုတ် `locals.old` ကို သုံးခြင်းဖြင့် `ReferenceError` မှ ကာကွယ်နိုင်သည်။

---

## ၂၀. Views, Styles & 60-30-10 Blue Design System (Medium & TailPanel UI)

### ၁။ 60-30-10 Blue Color System & Typography (`public/css/medium.css`, `theme.css`, `admin.css`)
- **Color Hierarchy**:
  - **60% Dominant**: Light mode တွင် `#ffffff` Canvas + `#333333` Body Ink (Dark mode တွင် `#0d1520` + `#e6eff8`)။
  - **30% Secondary**: `#E3F2FD` Soft Sky Blue Surfaces (`--m-bg-subtle`, Hero banner, Pills, Cards) နှင့် `#90CAF9` (`--m-border-strong`, Pill hover)။
  - **10% Primary Accent**: `#2196F3` Main Buttons, Focus Outlines, Active Pagination Buttons, Online Dot နှင့် `#0D47A1` Hover/High-contrast Text Links။
- **Typography Pairing**:
  - **Titles (`DM Serif Display`, `font-weight: 400`, `text-wrap: balance`)**: Headings (`h1`–`h3`), Brand Wordmark, Hero Title, Article Card Titles (`.m-article-title`), Story Title, Modal & Admin Titles။
  - **Body (`DM Sans`, `text-wrap: pretty`, `65ch` prose width)**: Body Copy, Feed Excerpts (`.m-article-excerpt`), `.m-prose` Article Content, Sidebar/Navbar, Forms။

### ၂။ အဓိက Views & Partials များ
- **`views/partials/header.ejs`**: Head ထဲတွင် LocalStorage မှ `color-scheme` ကို Flash မဖြစ်စေရန် ချက်ချင်း Load လုပ်ပေးသော Inline Script၊ DM Fonts Link၊ `#m-sidebar-toggle` (≡) ခလုတ်၊ HK Blog Wordmark၊ Search Box၊ `theme_toggle` နှင့် Native Popover Account Menu ပါဝင်သည်။
- **`views/partials/sidebar.ejs` (`#m-drawer`)**: Desktop (`>= 1080px`) တွင် Persistent Collapsible Sidebar (240px) အဖြစ် ပြပြီး Mobile/Tablet (`< 1080px`) တွင် Swipe-to-dismiss `popover="manual"` Modal Drawer အဖြစ် ပြောင်းလဲအလုပ်လုပ်သည်။ (`Home`, `Library`, `Profile`, `Stories`, `Stats`, `Following` Writers စာရင်း)။
- **`views/partials/post_stats.ejs`**: Home/Feed Card တိုင်းရှိ Heart Icon ကို Static `<span>` အစား `<form action="/posts/<%= post.id %>/like" method="POST" data-like-form data-post-id="<%= post.id %>">` နှင့် `<button type="submit">` အဖြစ် တည်ဆောက်ထားသဖြင့် Home Page မှ မည်သည့် Post ကိုမဆို တိုက်ရိုက် Like/Unlike လုပ်နိုင်သည်။
- **`views/posts/library.ejs` & `stats.ejs`**: Saved reading list (`localStorage` `m_saved_<id>`) နှင့် Personal/Platform Likes & Responses Stats View များ ဖြစ်သည်။
- **`views/admin/dashboard.ejs` (TailPanel Admin UI)**: Light Minimal Collapsible Sidebar (`layout/sidebar.ejs`), Global `⌘K` Command Search Topbar (`layout/topbar.ejs`), 4 Bento KPI Cards (`stat_cards.ejs`), 6-Month Publishing & Engagement Bar Chart, Category Distribution Progress Bars, Recent Articles Table, Contributors Feed, နှင့် Segmented Moderation Tabs များ ပါဝင်သည်။

---

## ၂၁. Client-Side JavaScript (public/js/theme.js, medium.js & admin.js - Line by Line)

### ၁။ `public/js/theme.js` (2-State Dark / Light Theme Controller)
- Browser ၏ System Preference (`window.matchMedia('(prefers-color-scheme: dark)')`) နှင့် `localStorage.getItem('color-scheme')` တို့ကို ချိန်ကိုက်ပြီး `<meta name="color-scheme">` ကို `"light"`, `"dark"`, သို့မဟုတ် `"light dark"` အဖြစ် ပြောင်းလဲပေးသည်။
- `window.addEventListener('storage', ...)` ဖြင့် Tab တစ်ခုတွင် Theme ပြောင်းလိုက်ပါက ဖွင့်ထားသော အခြား Tab များပါ တစ်ပြိုင်နက် Sync ဖြစ်စေသည်။

### ၂။ `public/js/medium.js` (Reader Engagement, Modals, Avatars & Drawer)
1. **Popover Polyfill & Anchor Fallback**: `HTMLElement.prototype.popover` မရှိသေးသော Browser များတွင် Polyfill Load လုပ်ပြီး `CSS.supports('position-area', 'block-end')` မရပါက JS ဖြင့် Coordinates တွက်ချက်ပေးသည်။
2. **Native `<dialog>` Confirm Delete (`initConfirmDeleteDialog`)**: Delete ခလုတ်နှိပ်တိုင်း Native Modal `dialog.showModal()` ဖွင့်ပြပြီး `returnValue === 'delete'` ဖြစ်မှသာ Form ကို Submit လုပ်သည်။
3. **Delegated Multi-Post Like AJAX (`initStoryEngagement`)**:
   - `document.addEventListener('submit', ...)` ဖြင့် `form[data-like-form]` အားလုံးကို ဖမ်းယူပြီး Home Page ရှိ Post များနှင့် Details Page ရှိ Like ခလုတ်များကို `fetch(..., { credentials: 'same-origin' })` ဖြင့် Page Refresh မဖြစ်ဘဲ Update လုပ်ပေးသည်။
   - `data-post-id` တူသော Form အားလုံး၏ Count (`[data-like-count]`) နှင့် `aria-pressed` (အနီရောင် Heart) ကို တစ်ပြိုင်နက် Sync လုပ်ပေးသည်။
4. **AJAX Comments & XSS-Safe DOM Builder (`buildResponseElement`)**:
   - Comment အသစ်ပို့လိုက်ပါက `innerHTML` အစား `document.createElement` + `textContent` သုံးပြီး Response Item အသစ်ကို List ထိပ်သို့ ချက်ချင်း Prepend လုပ်ပေးသည်။
5. **Live Avatar Preview (`initAvatarPreview`)**: `URL.createObjectURL(file)` ဖြင့် ပုံရွေးလိုက်သည်နှင့် ချက်ချင်း Preview ပြပေးပြီး `[data-avatar-auto-submit]` ပါလျှင် Form ကို Auto-submit လုပ်သည်။
6. **Responsive Sidebar / Navigation Drawer (`initSidebarDrawer`)**:
   - Desktop တွင် `body.sidebar-collapsed` နှင့် `localStorage('hk_sidebar_collapsed')` ကို ထိန်းချုပ်သည်။
   - Mobile (`<= 1079px`) တွင် `popover="manual"` + `role="dialog"` တပ်ဆင်ကာ `pageFrame.inert = true` နှင့် `siteHeader.inert = true` ဖြင့် နောက်ခံ Focus ကို Lock လုပ်ပြီး `IntersectionObserver` ဖြင့် Swipe ပိတ်သွားချိန်ကို Detect လုပ်သည်။

### ၃။ `public/js/admin.js` (TailPanel Admin Interactivity)
- **`initSidebarToggle`**: Desktop တွင် `admin-sidebar-collapsed` ကို `localStorage('hk_admin_sidebar_collapsed')` ဖြင့် မှတ်သားပြီး Mobile တွင် Offcanvas Drawer ဖွင့်/ပိတ်ပေးသည်။
- **`initGlobalCommandSearch`**: `Cmd+K` / `Ctrl+K` နှိပ်ပါက Topbar Search Bar သို့ Focus ရောက်စေပြီး စာရိုက်လိုက်သည်နှင့် Articles/Users Table ကို Live Filter လုပ်ပေးသည်။
- **`initTabRouting` & `initConfirmModal`**: URL Query/Hash (`?tab=posts`, `#users`) အလိုက် Tab များကို ပြောင်းလဲပေးပြီး Delete Actions များအတွက် Bootstrap Confirm Modal ဖွင့်ပြသည်။

---

## ၂၂. Data Flow & Request-Response Cycles

### ၁။ User Login & MySQL Session Store Flow
```mermaid
sequenceDiagram
    autonumber
    actor User as Browser
    participant Server as Express (user.controller)
    participant Store as MySQLSessionStore (sessions)
    participant DB as MySQL (users)

    User->>Server: POST /users/login (email, password)
    Server->>DB: SELECT * FROM users WHERE email = ?
    DB-->>Server: User row (hashed password, avatar, role)
    Server->>Server: bcrypt.compare(password, user.password)
    alt မှန်ကန်ပါက
        Server->>Store: req.session.save() -> INSERT/UPDATE sessions
        Store-->>Server: Saved
        Server-->>User: 302 Redirect "/" + connect.sid Cookie (sameSite: lax)
    else မှားယွင်းပါက
        Server-->>User: 302 Redirect "/users/login" (Flash message)
    end
```

### ၂။ Home Page Post Like Toggle Flow (AJAX)
```mermaid
sequenceDiagram
    autonumber
    actor Reader as Browser (Home /)
    participant JS as medium.js
    participant Ctrl as post.controller (toggleLike)
    participant Model as Like Model (post_likes)

    Reader->>JS: Click Heart Button (form[data-like-form])
    JS->>Ctrl: fetch POST /posts/:id/like (Accept: application/json)
    Ctrl->>Ctrl: resolveReader(req) -> 'user:ID' or 'guest:UUID'
    Ctrl->>Model: Like.toggle(postId, readerKey, userId)
    Model-->>Ctrl: { liked: true/false, likeCount: N }
    Ctrl-->>JS: 200 JSON { liked, likeCount }
    JS->>Reader: Update [data-like-count], aria-pressed & Show Toast
```

---

## ၂၃. Security Best Practices (လုံခြုံရေးဆိုင်ရာ ထည့်သွင်းစဉ်စားချက်များ)

1. **SQL Injection ကာကွယ်ခြင်း**: Database Query တိုင်းတွင် Prepared Statement (`?`) များကိုသာ အသုံးပြုထားသည်။
2. **Password Hashing**: `bcrypt` (Salt rounds: 10) ဖြင့် Hash ပြုလုပ်ထားသည်။
3. **XSS ကာကွယ်ခြင်း**: EJS Output တိုင်းတွင် `<%= %>` သုံးပြီး Client JS DOM Builder တွင် `textContent` ကိုသာ သုံးထားသည်။ Session Cookie တွင် `httpOnly: true` နှင့် `sameSite: "lax"` ထားရှိသည်။
4. **Prefetch Logout & Self-Harm Guards**: `GET /users/logout` တွင် Browser Prefetch Headers များကို `204` ဖြင့် လျစ်လျူရှုထားပြီး Admin Panel တွင် `cannot_delete_self` နှင့် `cannot_demote_self` Guard များ ပါဝင်သည်။
5. **Helmet Security Headers**: Clickjacking နှင့် MIME Sniffing ကာကွယ်မှုများ တပ်ဆင်ထားသည်။

---

## ၂၄. Common Errors & Troubleshooting (အဖြစ်များသော အမှားများနှင့် ဖြေရှင်းနည်းများ)

1. **`aria-current="page"` CSS Active State အလုပ်မလုပ်ခြင်း**:
   - **အကြောင်းအရင်း**: `<%= cond ? 'aria-current="page"' : '' %>` ဟု ရေးသဖြင့် EJS က `&#34;` အဖြစ် Escape လုပ်မိခြင်း။
   - **ဖြေရှင်းနည်း**: `<% if (cond) { %>aria-current="page"<% } %>` ဟု Scriptlet Tag ဖြင့်သာ ရေးပါ။
2. **`ER_DATA_TOO_LONG` (Quill Rich Content သိမ်းမရခြင်း)**:
   - **ဖြေရှင်းနည်း**: `app.js` ရှိ `schemaReady` မှ `posts.content` ကို `LONGTEXT` ပြောင်းပေးပြီး `processBase64Images` မှ Base64 ပုံများကို `/public/uploads/` ဖိုင်များအဖြစ် ထုတ်သိမ်းပေးထားပါသည်။
3. **Home Route သွားလိုက်တိုင်း Sign out ဖြစ်သွားခြင်း**:
   - **ဖြေရှင်းနည်း**: `MySQLSessionStore` ဖြင့် Session ကို Database ထဲ သိမ်းဆည်းခြင်းနှင့် Login/Update ပြီးတိုင်း `req.session.save()` ခေါ်ခြင်းဖြင့် ဖြေရှင်းပြီး ဖြစ်ပါသည်။
4. **`ReferenceError: ... is not defined` in EJS**:
   - **ဖြေရှင်းနည်း**: Variable မပို့ဖြစ်သည့်အခြေအနေများအတွက် `typeof varName !== 'undefined'` သို့မဟုတ် `locals.varName` ဖြင့် အမြဲစစ်ဆေးပါ။

---

## ၂၅. အကျဉ်းချုပ် (Summary)

ဤ **HK Blog** Project သည် Node.js, Express, MySQL2 နှင့် EJS တို့ကို အသုံးပြုပြီး **MVC Architecture** ဖြင့် စနစ်တကျ တည်ဆောက်ထားသော Production-Ready Web Application ဖြစ်ပါသည်:
- **Persistence & Auth**: `MySQLSessionStore`, `bcrypt`, `protect`/`isAdmin` Guards, Multer Avatar & Media Upload။
- **Reader Engagement**: Signed-in + Guest Readers နှစ်မျိုးလုံးအတွက် Home Feed နှင့် Details Page တို့မှ Real-time Like နှင့် Comments စနစ်။
- **Modern Editorial & Admin UI**: 60-30-10 Blue Color Palette (`#E3F2FD`, `#90CAF9`, `#2196F3`, `#0D47A1`), `#333333` ink, **DM Serif Display + DM Sans** Typography, Responsive Left Sidebar/Drawer, Dark/Light Mode Toggle, နှင့် **TailPanel-Style** Analytics Admin Console တို့ အပြည့်အစုံ ပါဝင်ပါသည်။
