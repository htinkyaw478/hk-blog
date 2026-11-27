// controllers/post.controller.js
const Post = require("../models/post.model");
const User = require("../models/user.model");
const Category = require("../models/category.model");
const Tag = require("../models/tag.model");
const Like = require("../models/like.model");
const Comment = require("../models/comment.model");
const Save = require("../models/save.model");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const {
  getExcerpt,
  calcReadTime,
  formatMediumDate,
} = require("../helpers/functions");

const storage = multer.diskStorage({
  destination: "./public/uploads/",
  filename: (_req, file, cb) => {
    cb(
      null,
      file.fieldname + "_" + Date.now() + path.extname(file.originalname)
    );
  },
});

const upload = multer({
  storage: storage,
  limits: {
    fieldSize: 50 * 1024 * 1024, // 50MB for rich content with embedded images
    fileSize: 25 * 1024 * 1024,  // 25MB for cover photos
  },
}).single("photo");

/**
 * Extracts base64 inline images from Quill rich text HTML,
 * writes them to disk as static files in /public/uploads/,
 * and replaces the base64 src with clean static URLs (/uploads/...).
 * This shrinks HTML payloads from megabytes down to bytes,
 * preventing ER_DATA_TOO_LONG errors in database TEXT columns.
 */
function processBase64Images(content) {
  if (!content || typeof content !== "string") return content;

  const uploadsDir = path.join(__dirname, "../public/uploads");
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }

  return content.replace(
    /src=["\x27]data:image\/([a-zA-Z0-9+]+);base64,([^"\x27]+)["\x27]/gi,
    (match, ext, base64Data) => {
      try {
        const cleanExt = (ext.toLowerCase() === "jpeg" || ext.toLowerCase() === "jpg") ? "jpg" : ext.toLowerCase();
        const filename = `editor_${Date.now()}_${Math.random().toString(36).substring(2, 8)}.${cleanExt}`;
        const filePath = path.join(uploadsDir, filename);
        const buffer = Buffer.from(base64Data, "base64");
        fs.writeFileSync(filePath, buffer);
        console.log(`Saved base64 image to ${filename} (${buffer.length} bytes)`);
        return `src="/uploads/${filename}"`;
      } catch (err) {
        console.error("Error saving base64 image:", err);
        return match;
      }
    }
  );
}

// Author's post list with pagination
exports.index = async (req, res) => {
  try {
    const userId = req.session.userId;
    const page = parseInt(req.query.page) || 1;
    const limit = 5;
    const offset = (page - 1) * limit;

    // Admin can choose to see their own posts or all posts; here we show the author posts
    const posts = await Post.getAuthorPosts(userId, limit, offset);
    const totalPosts = await Post.countAuthorPosts(userId);
    const totalPages = Math.ceil(totalPosts / limit);

    res.render("posts/list", {
      posts: posts || [],
      title: "My Posts",
      currentPage: page,
      totalPages,
      baseUrl: "/posts",
    });
  } catch (error) {
    console.error("Error fetching author posts:", error);
    res.status(500).send("Server Error");
  }
};

// Show create post form with categories and tags
exports.showCreateForm = async (_req, res) => {
  try {
    const categories = await Category.getAll();
    const allTags = await Tag.getAll();
    res.render("posts/create", {
      title: "Create New Post",
      categories: categories || [],
      allTags: allTags || [],
    });
  } catch (error) {
    console.error("Error loading create post form:", error);
    res.status(500).send("Server Error");
  }
};

// Create new post
exports.create = async (req, res) => {
  upload(req, res, async (err) => {
    if (err) {
      console.error("Error uploading photo or parsing multipart body:", err);
      return res.status(500).send("Error uploading photo: " + (err.message || "Upload error"));
    }

    const { user_id, title, content, category_id, tags } = req.body;
    const authorId = req.session.userId || (user_id && !isNaN(user_id) ? Number(user_id) : null);
    const photo = req.file ? req.file.filename : null;

    if (!authorId) {
      return res.redirect("/users/login");
    }

    try {
      // Process and extract any base64 images to static files so HTML remains lightweight
      const cleanContent = processBase64Images(content || "");
      const postId = await Post.create(authorId, title, cleanContent, photo, category_id);
      if (tags) {
        await Tag.setPostTags(postId, tags);
      }
      res.redirect("/posts");
    } catch (error) {
      console.error("Error creating post:", error);
      res.status(500).send("Server Error: " + (error.message || "Failed to create post"));
    }
  });
};

// Show edit post form (with permission check)
exports.showEditForm = async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).send("Post not found");
    }

    // Permission check: only author or admin can edit
    const isOwner = Number(post.user_id) === Number(req.session.userId);
    const isAdmin = req.session.role === "admin";
    if (!isOwner && !isAdmin) {
      return res.status(403).send("Forbidden: You do not have permission to edit this post.");
    }

    const categories = await Category.getAll();
    const allTags = await Tag.getAll();
    const users = isAdmin ? await User.getAll() : [];

    res.render("posts/edit", {
      post,
      categories: categories || [],
      allTags: allTags || [],
      users,
      title: "Edit Post",
    });
  } catch (error) {
    console.error("Error fetching post for edit:", error);
    res.status(500).send("Server Error");
  }
};

// Update post
exports.update = async (req, res) => {
  upload(req, res, async (err) => {
    if (err) {
      console.error("Error uploading photo or parsing multipart body:", err);
      return res.status(500).send("Error uploading photo: " + (err.message || "Upload error"));
    }

    const { title, content, category_id, tags, oldPhoto } = req.body;
    const photo = req.file ? req.file.filename : oldPhoto;

    try {
      const existing = await Post.findById(req.params.id);
      if (!existing) {
        return res.status(404).send("Post not found");
      }

      // Permission check: only author or admin can update
      const isOwner = Number(existing.user_id) === Number(req.session.userId);
      const isAdmin = req.session.role === "admin";
      if (!isOwner && !isAdmin) {
        return res.status(403).send("Forbidden: You do not have permission to update this post.");
      }

      // Process and extract any base64 images to static files so HTML remains lightweight
      const cleanContent = processBase64Images(content || "");
      await Post.update(req.params.id, title, cleanContent, photo, category_id);
      if (tags !== undefined) {
        await Tag.setPostTags(req.params.id, tags);
      }

      // Redirect admin edits from admin panel back to /admin; regular edits back to user profile
      const profileUrl = req.session.userId ? `/users/profile/${req.session.userId}` : "/";
      const redirectUrl = req.session.role === "admin" && req.headers.referer?.includes("/admin")
        ? "/admin"
        : profileUrl;
      res.redirect(redirectUrl);
    } catch (error) {
      console.error("Error updating post:", error);
      res.status(500).send("Server Error: " + (error.message || "Failed to update post"));
    }
  });
};

// Delete post
exports.delete = async (req, res) => {
  try {
    const existing = await Post.findById(req.params.id);
    if (!existing) {
      return res.status(404).send("Post not found");
    }

    // Permission check: only author or admin can delete
    const isOwner = Number(existing.user_id) === Number(req.session.userId);
    const isAdmin = req.session.role === "admin";
    if (!isOwner && !isAdmin) {
      return res.status(403).send("Forbidden: You do not have permission to delete this post.");
    }

    await Post.delete(req.params.id);
    const profileUrl = req.session.userId ? `/users/profile/${req.session.userId}` : "/";
    res.redirect(profileUrl);
  } catch (error) {
    console.error("Error deleting post:", error);
    res.status(500).send("Server Error");
  }
};

// Cursor-paginated JSON feed for home page infinite scroll
exports.feed = async (req, res) => {
  try {
    const rawCursor = req.query.cursor;
    let cursor = null;
    if (rawCursor !== undefined && String(rawCursor).trim() !== "") {
      const trimmed = String(rawCursor).trim();
      if (!/^\d+$/.test(trimmed) || Number(trimmed) <= 0) {
        return res.status(400).json({ error: "Invalid cursor parameter." });
      }
      cursor = Number(trimmed);
    }

    const rawLimit = req.query.limit;
    let limit = 6;
    if (rawLimit !== undefined && String(rawLimit).trim() !== "") {
      const trimmedLimit = String(rawLimit).trim();
      if (!/^\d+$/.test(trimmedLimit)) {
        return res.status(400).json({ error: "Invalid limit parameter." });
      }
      const parsedLimit = Number(trimmedLimit);
      if (!Number.isInteger(parsedLimit) || parsedLimit < 1) {
        return res.status(400).json({ error: "Invalid limit parameter." });
      }
      limit = Math.min(parsedLimit, 24);
    }

    const readerKey = getExistingReaderKey(req);
    const [{ posts, nextCursor, hasMore }, likedPostIds] = await Promise.all([
      Post.getCursorFeed({ cursor, limit }),
      Like.getLikedPostIdsByReader(readerKey),
    ]);

    const serializedPosts = (posts || []).map((post) => {
      const primaryTag =
        post.tags && post.tags.length > 0
          ? {
              id: post.tags[0].id || post.tags[0].tag_id,
              name: post.tags[0].name || post.tags[0].tag_name,
            }
          : null;

      const rawDate = post.create_time || post.created_at || "";
      const isoDate =
        rawDate instanceof Date ? rawDate.toISOString() : String(rawDate);

      return {
        id: post.id,
        title: post.title,
        excerpt: getExcerpt(post.content, 160),
        photo: post.photo || null,
        author: post.author || `Member #${post.user_id}`,
        author_initial: (post.author || "U").charAt(0).toUpperCase(),
        author_avatar: post.author_avatar || null,
        user_id: post.user_id,
        category_id: post.category_id || null,
        category_name: post.category_name || null,
        primary_tag: primaryTag,
        read_time: calcReadTime(post.content),
        formatted_date: formatMediumDate(rawDate),
        iso_date: isoDate,
        like_count: Number(post.like_count) || 0,
        comment_count: Number(post.comment_count) || 0,
        has_liked: likedPostIds.has(Number(post.id)),
      };
    });

    return res.status(200).json({
      posts: serializedPosts,
      nextCursor,
      hasMore,
    });
  } catch (error) {
    console.error("Error fetching cursor feed:", error);
    return res.status(500).json({ error: "Unable to load more stories right now." });
  }
};

// Post Search
exports.search = async (req, res) => {
  try {
    const q = req.query.q || "";
    const page = parseInt(req.query.page) || 1;
    const limit = 6;
    const offset = (page - 1) * limit;
    const posts = await Post.search(q, limit, offset);
    const totalPosts = await Post.countSearch(q);
    const totalPages = Math.ceil(totalPosts / limit);
    res.render("index", {
      posts,
      title: q ? `Results for "${q}"` : "Search Stories",
      currentPage: page,
      totalPages,
      baseUrl: `/posts/search?q=${encodeURIComponent(q)}`,
      searchQuery: q,
      activeTopicName: q ? `Results for "${q}"` : "All Stories",
      isSearchPage: true,
    });
  } catch (error) {
    console.error("Error searching posts:", error);
    res.status(500).send("Server Error");
  }
};

// Filter posts by Category
exports.byCategory = async (req, res) => {
  try {
    const categoryId = req.params.id;
    const category = await Category.findById(categoryId);
    if (!category) return res.status(404).send("Category not found");

    const page = parseInt(req.query.page) || 1;
    const limit = 6;
    const offset = (page - 1) * limit;

    const posts = await Post.getByCategory(categoryId, limit, offset);
    const totalPosts = await Post.countByCategory(categoryId);
    const totalPages = Math.ceil(totalPosts / limit);

    res.render("index", {
      title: category.name,
      posts,
      currentPage: page,
      totalPages,
      baseUrl: `/posts/category/${categoryId}`,
      activeCategoryId: Number(categoryId),
      activeTopicName: category.name,
      activeTopicDescription: category.description || "",
    });
  } catch (error) {
    console.error("Error fetching posts by category:", error);
    res.status(500).send("Server Error");
  }
};

// Filter posts by Tag
exports.byTag = async (req, res) => {
  try {
    const tagId = req.params.id;
    const tag = await Tag.findById(tagId);
    if (!tag) return res.status(404).send("Tag not found");

    const page = parseInt(req.query.page) || 1;
    const limit = 6;
    const offset = (page - 1) * limit;

    const posts = await Post.getByTag(tagId, limit, offset);
    const totalPosts = await Post.countByTag(tagId);
    const totalPages = Math.ceil(totalPosts / limit);

    res.render("index", {
      title: `#${tag.name}`,
      posts,
      currentPage: page,
      totalPages,
      baseUrl: `/posts/tag/${tagId}`,
      activeTagId: Number(tagId),
      activeTopicName: tag.name,
    });
  } catch (error) {
    console.error("Error fetching posts by tag:", error);
    res.status(500).send("Server Error");
  }
};

// Helper: Identify existing reader without mutating session on GET
function getExistingReaderKey(req) {
  if (req.session && req.session.isLoggedIn && req.session.userId) {
    return `user:${req.session.userId}`;
  }
  if (req.session && req.session.readerId) {
    return `guest:${req.session.readerId}`;
  }
  return null;
}

// Helper: Resolve or initialize reader identity for like/comment actions
function resolveReader(req) {
  if (req.session && req.session.isLoggedIn && req.session.userId) {
    return {
      userId: req.session.userId,
      readerKey: `user:${req.session.userId}`,
    };
  }
  if (!req.session.readerId) {
    req.session.readerId = crypto.randomUUID();
  }
  return {
    userId: null,
    readerKey: `guest:${req.session.readerId}`,
  };
}

// Post single details view
exports.details = async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).send("Post not found");

    const readerKey = getExistingReaderKey(req);
    const loggedInUserId =
      req.session && req.session.isLoggedIn && req.session.userId
        ? Number(req.session.userId)
        : null;
    const [{ threads, totalCount }, likeCount, hasLiked, hasSaved] = await Promise.all([
      Comment.getThreadsByPostId(post.id, readerKey),
      Like.countByPostId(post.id),
      Like.hasReaderLiked(post.id, readerKey),
      Save.hasUserSaved(post.id, loggedInUserId),
    ]);

    const isPostOwner = Boolean(
      loggedInUserId && Number(loggedInUserId) === Number(post.user_id)
    );

    res.render("posts/details", {
      post,
      title: post.title,
      comments: threads || [],
      commentCount: totalCount || 0,
      isPostOwner,
      likeCount: likeCount || 0,
      hasLiked: Boolean(hasLiked),
      hasSaved: Boolean(hasSaved),
      readerKey,
    });
  } catch (error) {
    console.error("Error fetching post details:", error);
    res.status(500).send("Server Error");
  }
};

// Toggle or remove a saved (bookmarked) post for the logged-in user
exports.toggleSave = async (req, res) => {
  const wantsJson =
    (req.headers.accept && req.headers.accept.includes("application/json")) ||
    req.xhr;

  if (!req.session || !req.session.isLoggedIn || !req.session.userId) {
    if (wantsJson) {
      return res.status(401).json({ error: "Please sign in to save stories.", redirect: "/users/login" });
    }
    return res.redirect("/users/login");
  }

  try {
    const post = await Post.findById(req.params.id);
    if (!post) {
      if (wantsJson) return res.status(404).json({ error: "Story not found." });
      return res.status(404).send("Post not found");
    }

    const userId = Number(req.session.userId);
    const result =
      req.body && req.body.action === "remove"
        ? await Save.remove(post.id, userId)
        : await Save.toggle(post.id, userId);

    if (wantsJson) {
      return res.status(200).json({ postId: post.id, saved: result.saved });
    }
    const referer = req.get("Referrer");
    let backUrl = `/posts/${post.id}`;
    if (referer) {
      try {
        const parsed = new URL(referer, `${req.protocol}://${req.get("host")}`);
        if (parsed.host === req.get("host")) {
          backUrl = parsed.pathname + parsed.search;
        }
      } catch (_e) {}
    }
    return res.redirect(backUrl);
  } catch (error) {
    console.error("Error updating saved post:", error);
    if (wantsJson) {
      return res.status(500).json({ error: "Unable to update saved list right now." });
    }
    return res.status(500).send("Server Error");
  }
};

// Toggle reader like on a post (logged-in or guest reader)
exports.toggleLike = async (req, res) => {
  const wantsJson =
    (req.headers.accept && req.headers.accept.includes("application/json")) ||
    req.xhr;

  try {
    const post = await Post.findById(req.params.id);
    if (!post) {
      if (wantsJson) return res.status(404).json({ error: "Story not found." });
      return res.status(404).send("Post not found");
    }

    const { userId, readerKey } = resolveReader(req);
    const result = await Like.toggle(post.id, readerKey, userId);

    if (wantsJson) {
      return res.status(200).json(result);
    }
    const referer = req.get("Referrer");
    let backUrl = `/posts/${post.id}`;
    if (referer) {
      try {
        const parsed = new URL(referer, `${req.protocol}://${req.get("host")}`);
        if (parsed.host === req.get("host")) {
          backUrl = parsed.pathname + parsed.search;
        }
      } catch (_e) {}
    }
    return res.redirect(backUrl);
  } catch (error) {
    console.error("Error toggling post like:", error);
    if (wantsJson) {
      return res.status(500).json({ error: "Unable to update like right now." });
    }
    return res.status(500).send("Server Error");
  }
};

// Add a signed-in user comment (response) to a post
exports.createComment = async (req, res) => {
  const wantsJson =
    (req.headers.accept && req.headers.accept.includes("application/json")) ||
    req.xhr;

  if (!req.session || !req.session.isLoggedIn || !req.session.userId) {
    if (wantsJson) {
      return res.status(401).json({ error: "Please sign in to post a response.", redirect: "/users/login" });
    }
    return res.redirect("/users/login");
  }

  try {
    const post = await Post.findById(req.params.id);
    if (!post) {
      if (wantsJson) return res.status(404).json({ error: "Story not found." });
      return res.status(404).send("Post not found");
    }

    const content = typeof req.body.content === "string" ? req.body.content.trim() : "";
    if (!content) {
      if (wantsJson) {
        return res.status(400).json({ error: "Please write a response before posting." });
      }
      return res.redirect(`/posts/${post.id}#responses`);
    }

    if (content.length > 2000) {
      if (wantsJson) {
        return res.status(400).json({ error: "Response must be 2,000 characters or fewer." });
      }
      return res.status(400).send("Response is too long (max 2,000 characters).");
    }

    const userId = Number(req.session.userId);
    const readerKey = `user:${userId}`;

    const comment = await Comment.create(post.id, {
      userId,
      guestName: null,
      readerKey,
      content,
    });
    const commentCount = await Comment.countByPostId(post.id);

    if (wantsJson) {
      return res.status(201).json({
        comment,
        commentCount,
        canDelete: true,
        isPostAuthor: Number(userId) === Number(post.user_id),
      });
    }
    return res.redirect(`/posts/${post.id}#responses`);
  } catch (error) {
    console.error("Error creating comment:", error);
    if (wantsJson) {
      return res.status(500).json({ error: "Unable to post response right now." });
    }
    return res.status(500).send("Server Error");
  }
};

// Reply to an existing comment (signed-in users only; 1-level nested thread)
exports.replyComment = async (req, res) => {
  const wantsJson =
    (req.headers.accept && req.headers.accept.includes("application/json")) ||
    req.xhr;

  if (!req.session || !req.session.isLoggedIn || !req.session.userId) {
    if (wantsJson) {
      return res.status(401).json({ error: "Please sign in to post a reply.", redirect: "/users/login" });
    }
    return res.redirect("/users/login");
  }

  try {
    const targetComment = await Comment.findById(req.params.commentId);
    if (!targetComment) {
      if (wantsJson) return res.status(404).json({ error: "Response not found." });
      return res.status(404).send("Comment not found");
    }

    const post = await Post.findById(targetComment.post_id);
    if (!post) {
      if (wantsJson) return res.status(404).json({ error: "Story not found." });
      return res.status(404).send("Post not found");
    }

    const content = typeof req.body.content === "string" ? req.body.content.trim() : "";
    if (!content) {
      if (wantsJson) {
        return res.status(400).json({ error: "Please write a reply before posting." });
      }
      return res.redirect(`/posts/${post.id}#comment-${targetComment.parent_id || targetComment.id}`);
    }

    if (content.length > 2000) {
      if (wantsJson) {
        return res.status(400).json({ error: "Reply must be 2,000 characters or fewer." });
      }
      return res.status(400).send("Reply is too long (max 2,000 characters).");
    }

    const rootParentId = Number(targetComment.parent_id || targetComment.id);
    const userId = Number(req.session.userId);
    const readerKey = `user:${userId}`;

    const reply = await Comment.create(post.id, {
      userId,
      guestName: null,
      readerKey,
      content,
      parentId: rootParentId,
    });
    const commentCount = await Comment.countByPostId(post.id);

    if (wantsJson) {
      return res.status(201).json({
        reply,
        parentId: rootParentId,
        commentCount,
        canDelete: true,
        isPostAuthor: Number(userId) === Number(post.user_id),
      });
    }
    return res.redirect(`/posts/${post.id}#comment-${rootParentId}`);
  } catch (error) {
    console.error("Error replying to comment:", error);
    if (wantsJson) {
      return res.status(500).json({ error: "Unable to post reply right now." });
    }
    return res.status(500).send("Server Error");
  }
};

// Toggle heart reaction on a comment or reply (post author, logged-in, or guest reader)
exports.toggleCommentLike = async (req, res) => {
  const wantsJson =
    (req.headers.accept && req.headers.accept.includes("application/json")) ||
    req.xhr;

  try {
    const comment = await Comment.findById(req.params.commentId);
    if (!comment) {
      if (wantsJson) return res.status(404).json({ error: "Response not found." });
      return res.status(404).send("Comment not found");
    }

    const { userId, readerKey } = resolveReader(req);
    const result = await Comment.toggleLike(comment.id, readerKey, userId);

    if (wantsJson) {
      return res.status(200).json({
        commentId: comment.id,
        liked: result.liked,
        likeCount: result.likeCount,
      });
    }
    return res.redirect(`/posts/${comment.post_id}#comment-${comment.id}`);
  } catch (error) {
    console.error("Error toggling comment reaction:", error);
    if (wantsJson) {
      return res.status(500).json({ error: "Unable to update reaction right now." });
    }
    return res.status(500).send("Server Error");
  }
};

// Delete a comment or reply (allowed for signed-in post owner, comment owner, or admin)
exports.deleteComment = async (req, res) => {
  const wantsJson =
    (req.headers.accept && req.headers.accept.includes("application/json")) ||
    req.xhr;

  if (!req.session || !req.session.isLoggedIn || !req.session.userId) {
    if (wantsJson) {
      return res.status(401).json({ error: "Please sign in to delete responses.", redirect: "/users/login" });
    }
    return res.redirect("/users/login");
  }

  try {
    const comment = await Comment.findById(req.params.commentId);
    if (!comment) {
      if (wantsJson) return res.status(404).json({ error: "Response not found." });
      return res.status(404).send("Comment not found");
    }

    const post = await Post.findById(comment.post_id);
    const isAdmin = req.session.role === "admin";
    const isPostOwner = Boolean(
      post && Number(post.user_id) === Number(req.session.userId)
    );
    const isOwnerByUser = Boolean(
      comment.user_id && Number(comment.user_id) === Number(req.session.userId)
    );

    if (!isAdmin && !isPostOwner && !isOwnerByUser) {
      if (wantsJson) {
        return res.status(403).json({ error: "You do not have permission to delete this response." });
      }
      return res.status(403).send("Forbidden: You do not have permission to delete this response.");
    }

    await Comment.delete(comment.id);
    const commentCount = await Comment.countByPostId(comment.post_id);

    if (wantsJson) {
      return res.status(200).json({
        deleted: true,
        commentId: comment.id,
        parentId: comment.parent_id ? Number(comment.parent_id) : null,
        commentCount,
      });
    }
    return res.redirect(`/posts/${comment.post_id}#responses`);
  } catch (error) {
    console.error("Error deleting comment:", error);
    if (wantsJson) {
      return res.status(500).json({ error: "Unable to delete response right now." });
    }
    return res.status(500).send("Server Error");
  }
};

// Upload image endpoint for QuillJS Rich Text Editor
exports.uploadImage = (req, res) => {
  const imageUpload = multer({
    storage: storage,
  }).single("image");

  imageUpload(req, res, function (err) {
    if (err) {
      console.error("Quill image upload error:", err);
      return res.status(500).json({ error: "Image upload failed" });
    }
    if (!req.file) {
      return res.status(400).json({ error: "No file uploaded" });
    }
    const imageUrl = `/uploads/${req.file.filename}`;
    res.status(200).json({ url: imageUrl });
  });
};
