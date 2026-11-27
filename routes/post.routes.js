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
router.get("/feed", postController.feed);

// Filter by Category and Tag
router.get("/category/:id", postController.byCategory);
router.get("/tag/:id", postController.byTag);

// QuillJS Rich Text Editor image upload endpoint
router.post("/upload-image", protect, postController.uploadImage);

// Reader Like & Comment endpoints (comment create/reply/delete require signed-in user)
router.post("/comments/:commentId/like", postController.toggleCommentLike);
router.post("/comments/:commentId/reply", protect, postController.replyComment);
router.post("/comments/:commentId/delete", protect, postController.deleteComment);
router.post("/:id/like", postController.toggleLike);
router.post("/:id/save", protect, postController.toggleSave);
router.post("/:id/comments", protect, postController.createComment);

// Post details view
router.get("/:id", postController.details);

module.exports = router;
