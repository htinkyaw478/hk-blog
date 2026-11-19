// controllers/admin.controller.js
const User = require("../models/user.model");
const Post = require("../models/post.model");
const Category = require("../models/category.model");
const Tag = require("../models/tag.model");

// Admin Dashboard - Overview of Users, Posts, Categories & Tags
exports.dashboard = async (req, res) => {
  try {
    const [totalUsers, totalPosts, totalCategories, totalTags, users, posts, categories, tags] =
      await Promise.all([
        User.countAll(),
        Post.countAll(),
        Category.countAll(),
        Tag.countAll(),
        User.getAll(),
        Post.getAll(100, 0),
        Category.getWithPostCount(),
        Tag.getWithUsageCount(),
      ]);

    // Calculate admin / standard user counts and engagement metrics
    const adminCount = (users || []).filter((u) => u.role === "admin").length;
    const regularUserCount = (users || []).length - adminCount;
    const totalLikes = (posts || []).reduce((acc, p) => acc + (Number(p.like_count) || 0), 0);
    const totalComments = (posts || []).reduce((acc, p) => acc + (Number(p.comment_count) || 0), 0);
    const mediaPostsCount = (posts || []).filter((p) => Boolean(p.photo)).length;

    // Build last 6 months publishing & engagement series for overview chart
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

    res.render("admin/dashboard", {
      title: "Admin Dashboard | HK Blog",
      totalUsers: totalUsers || 0,
      totalPosts: totalPosts || 0,
      totalCategories: totalCategories || 0,
      totalTags: totalTags || 0,
      adminCount,
      regularUserCount,
      totalLikes,
      totalComments,
      mediaPostsCount,
      monthlySeries: monthBuckets,
      users: users || [],
      posts: posts || [],
      categories: categories || [],
      tags: tags || [],
      query: req.query || {},
    });
  } catch (error) {
    console.error("Error loading admin dashboard:", error);
    res.status(500).send("Server Error loading dashboard");
  }
};

// Admin delete any post
exports.deletePost = async (req, res) => {
  try {
    const postId = req.params.id;
    await Post.delete(postId);
    res.redirect("/admin?tab=posts&msg=post_deleted");
  } catch (error) {
    console.error("Error deleting post by admin:", error);
    res.redirect("/admin?tab=posts&error=post_delete_failed");
  }
};

// Admin delete any user
exports.deleteUser = async (req, res) => {
  try {
    const userId = req.params.id;
    // Prevent admin from deleting themselves
    if (Number(userId) === req.session.userId) {
      return res.redirect("/admin?tab=users&error=cannot_delete_self");
    }
    await User.delete(userId);
    res.redirect("/admin?tab=users&msg=user_deleted");
  } catch (error) {
    console.error("Error deleting user by admin:", error);
    res.redirect("/admin?tab=users&error=user_delete_failed");
  }
};

// Admin update user role (admin <-> user)
exports.updateUserRole = async (req, res) => {
  try {
    const userId = req.params.id;
    const { role } = req.body;
    if (!["admin", "user"].includes(role)) {
      return res.redirect("/admin?tab=users&error=invalid_role");
    }
    // Prevent self-demotion to avoid locking out the system
    if (Number(userId) === req.session.userId && role !== "admin") {
      return res.redirect("/admin?tab=users&error=cannot_demote_self");
    }
    await User.updateRole(userId, role);
    res.redirect("/admin?tab=users&msg=role_updated");
  } catch (error) {
    console.error("Error updating user role:", error);
    res.redirect("/admin?tab=users&error=role_update_failed");
  }
};

// Admin create category
exports.createCategory = async (req, res) => {
  try {
    const { name, description } = req.body;
    if (!name || name.trim().length === 0) {
      return res.redirect("/admin?tab=taxonomy&error=category_name_required");
    }
    await Category.create(name, description);
    res.redirect("/admin?tab=taxonomy&msg=category_created");
  } catch (error) {
    console.error("Error creating category:", error);
    res.redirect("/admin?tab=taxonomy&error=category_create_failed");
  }
};

// Admin delete category
exports.deleteCategory = async (req, res) => {
  try {
    const categoryId = req.params.id;
    await Category.delete(categoryId);
    res.redirect("/admin?tab=taxonomy&msg=category_deleted");
  } catch (error) {
    console.error("Error deleting category:", error);
    res.redirect("/admin?tab=taxonomy&error=category_delete_failed");
  }
};

// Admin create tag
exports.createTag = async (req, res) => {
  try {
    const { name } = req.body;
    if (!name || name.trim().length === 0) {
      return res.redirect("/admin?tab=taxonomy&error=tag_name_required");
    }
    await Tag.create(name);
    res.redirect("/admin?tab=taxonomy&msg=tag_created");
  } catch (error) {
    console.error("Error creating tag:", error);
    res.redirect("/admin?tab=taxonomy&error=tag_create_failed");
  }
};

// Admin delete tag
exports.deleteTag = async (req, res) => {
  try {
    const tagId = req.params.id;
    await Tag.delete(tagId);
    res.redirect("/admin?tab=taxonomy&msg=tag_deleted");
  } catch (error) {
    console.error("Error deleting tag:", error);
    res.redirect("/admin?tab=taxonomy&error=tag_delete_failed");
  }
};
