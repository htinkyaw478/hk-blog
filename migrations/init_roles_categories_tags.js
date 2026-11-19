// migrations/init_roles_categories_tags.js
require("dotenv").config();
const db = require("../config/database");

async function migrate() {
  console.log("🚀 Starting database migration...");

  try {
    // 1. Add role column to users if not exists
    const [userCols] = await db.query("SHOW COLUMNS FROM users LIKE 'role'");
    if (userCols.length === 0) {
      await db.query("ALTER TABLE users ADD COLUMN role VARCHAR(50) NOT NULL DEFAULT 'user'");
      console.log("✅ Added 'role' column to users table.");
    } else {
      console.log("ℹ️  'role' column already exists in users table.");
    }

    // Set existing admin user to admin role
    await db.query("UPDATE users SET role = 'admin' WHERE email = 'admin@gmail.com'");
    console.log("✅ Set role = 'admin' for admin@gmail.com");

    // 2. Create categories table
    await db.query(`
      CREATE TABLE IF NOT EXISTS categories (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(100) NOT NULL UNIQUE,
        description TEXT NULL,
        create_time DATETIME DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);
    console.log("✅ Checked/Created 'categories' table.");

    // 3. Create tags table
    await db.query(`
      CREATE TABLE IF NOT EXISTS tags (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(100) NOT NULL UNIQUE,
        create_time DATETIME DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);
    console.log("✅ Checked/Created 'tags' table.");

    // 4. Add category_id column to posts if not exists
    const [postCols] = await db.query("SHOW COLUMNS FROM posts LIKE 'category_id'");
    if (postCols.length === 0) {
      await db.query("ALTER TABLE posts ADD COLUMN category_id INT NULL");
      console.log("✅ Added 'category_id' column to posts table.");
      try {
        await db.query("ALTER TABLE posts ADD CONSTRAINT fk_posts_category FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL");
        console.log("✅ Added foreign key fk_posts_category.");
      } catch (fkErr) {
        console.log("ℹ️ Foreign key already exists or skipped:", fkErr.message);
      }
    } else {
      console.log("ℹ️  'category_id' column already exists in posts table.");
    }

    // 5. Create post_tags junction table
    await db.query(`
      CREATE TABLE IF NOT EXISTS post_tags (
        post_id INT NOT NULL,
        tag_id INT NOT NULL,
        PRIMARY KEY (post_id, tag_id),
        FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
        FOREIGN KEY (tag_id) REFERENCES tags(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);
    console.log("✅ Checked/Created 'post_tags' junction table.");

    // 6. Seed initial categories
    const initialCategories = [
      ["Technology", "Tech news, programming, software development, and gadgets"],
      ["Lifestyle", "Daily habits, productivity, work-life balance, and wellness"],
      ["Education", "Tutorials, learning resources, and programming guides"],
      ["Business", "Startups, freelance advice, entrepreneurship, and finance"]
    ];

    for (const [name, desc] of initialCategories) {
      await db.query(
        "INSERT IGNORE INTO categories (name, description) VALUES (?, ?)",
        [name, desc]
      );
    }
    console.log("✅ Seeded initial categories.");

    // 7. Seed initial tags
    const initialTags = ["JavaScript", "NodeJS", "Express", "MySQL", "WebDev", "Backend", "Frontend", "Tutorial"];
    for (const name of initialTags) {
      await db.query("INSERT IGNORE INTO tags (name) VALUES (?)", [name]);
    }
    console.log("✅ Seeded initial tags.");

    console.log("🎉 Migration completed successfully!");
    process.exit(0);
  } catch (error) {
    console.error("❌ Migration error:", error);
    process.exit(1);
  }
}

migrate();

