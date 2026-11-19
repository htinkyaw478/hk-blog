// routes/post.routes.js
const express = require("express");
const postController = require("../controllers/post.controller");
const { protect } = require("../middleware/auth.middleware");

const router = express.Router();

// Prefix: /posts
router.get("/", protect, postController.index);
router.get("/create", protect, postController.showCreateForm);
router.post("/create", protect, postController.create);
router.get("/edit/:id", protect, postController.showEditForm);
router.post("/update/:id", protect, postController.update);
router.post("/delete/:id", protect, postController.delete);
router.get("/search", postController.search);

// Filter by Category and Tag
router.get("/category/:id", postController.byCategory);
router.get("/tag/:id", postController.byTag);

// QuillJS Rich Text Editor image upload endpoint
router.post("/upload-image", protect, postController.uploadImage);

// Reader Like & Comment endpoints (available to signed-in & public readers)
router.post("/comments/:commentId/delete", postController.deleteComment);
router.post("/:id/like", postController.toggleLike);
router.post("/:id/comments", postController.createComment);

// Post details view
router.get("/:id", postController.details);

module.exports = router;
