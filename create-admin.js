// create-admin.js
require("dotenv").config();
const db = require("./config/database");
const bcrypt = require("bcrypt");

async function createAdmin() {
  const name = "Admin";
  const email = "admin@gmail.com";
  const password = "password123";

  try {
    const [existing] = await db.query("SELECT * FROM users WHERE email = ?", [email]);
    if (existing.length > 0) {
      console.log(`Admin account (${email}) already exists with ID: ${existing[0].id}`);
      process.exit(0);
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const [result] = await db.query(
      "INSERT INTO users (name, email, password, create_time) VALUES (?, ?, ?, ?)",
      [name, email, hashedPassword, new Date()]
    );

    console.log("✅ Admin account created successfully!");
    console.log("-------------------------------------");
    console.log(`Name:     ${name}`);
    console.log(`Email:    ${email}`);
    console.log(`Password: ${password}`);
    console.log(`User ID:  ${result.insertId}`);
    console.log("-------------------------------------");
    process.exit(0);
  } catch (error) {
    console.error("❌ Error creating admin account:", error);
    process.exit(1);
  }
}

createAdmin();
