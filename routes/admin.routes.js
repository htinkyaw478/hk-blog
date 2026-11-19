// routes/admin.routes.js
const express = require("express");
const router = express.Router();
const adminController = require("../controllers/admin.controller");
const { isAdmin } = require("../middleware/auth.middleware");

// Prefix: /admin (All routes protected by isAdmin middleware)
router.get("/", isAdmin, adminController.dashboard);
router.post("/posts/delete/:id", isAdmin, adminController.deletePost);
router.post("/users/delete/:id", isAdmin, adminController.deleteUser);
router.post("/users/role/:id", isAdmin, adminController.updateUserRole);

// Category management
router.post("/categories/create", isAdmin, adminController.createCategory);
router.post("/categories/delete/:id", isAdmin, adminController.deleteCategory);

// Tag management
router.post("/tags/create", isAdmin, adminController.createTag);
router.post("/tags/delete/:id", isAdmin, adminController.deleteTag);

module.exports = router;
