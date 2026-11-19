// controllers/userController.js
const User = require("../models/user.model");
const Post = require("../models/post.model");
const bcrypt = require("bcrypt");
const multer = require("multer");
const path = require("path");
const fs = require("fs");

const { getSessionFlash, checkUserAccess } = require("../helpers/functions");

const avatarStorage = multer.diskStorage({
  destination: "./public/uploads/",
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || "").toLowerCase() || ".png";
    cb(null, `avatar_${req.params.id}_${Date.now()}${ext}`);
  },
});

const uploadAvatarMiddleware = multer({
  storage: avatarStorage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ["image/jpeg", "image/png", "image/webp", "image/gif"];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Please upload a valid image file (JPEG, PNG, WebP, or GIF)."));
    }
  },
}).single("avatar");

function removeAvatarFile(filename) {
  if (!filename || !filename.startsWith("avatar_")) return;
  const fullPath = path.join(__dirname, "../public/uploads", path.basename(filename));
  if (fs.existsSync(fullPath)) {
    fs.unlink(fullPath, () => {});
  }
}

exports.allUsers = async (_, res) => {
  // local declears(In-Memory Database(Mock Database))
  // get all users from database
  const users = await User.getAll(); // get all users from database
  // console.log(users);
  res.render("user2/user", { users: users ?? [], title: "User Lists" }); // render to view(index.ejs)
};

exports.showRegisterForm = (req, res) => {
  const { old, message } = getSessionFlash(req);
  res.render("user2/register", { title: "Register", message, old });
};

// post
exports.register = async (req, res) => {
  const { name, email, password } = req.body;

  if (!name || name.trim().length === 0) {
    if (req.session) {
      req.session.old = { name, email, password };
      req.session.message = "Name Required";
      return res.redirect("/users/register");
    }
    return res.render("user2/register", {
      title: "Register",
      message: "Name Required",
      old: { name, email, password },
    });
  }

  if (!email || email.trim().length === 0) {
    if (req.session) {
      req.session.old = { name, email, password };
      req.session.message = "Email Required";
      return res.redirect("/users/register");
    }
    return res.render("user2/register", {
      title: "Register",
      message: "Email Required",
      old: { name, email, password },
    });
  }

  if (!password || password.length < 6) {
    if (req.session) {
      req.session.old = { name, email, password };
      req.session.message = "Password must be at least 6 characters";
      return res.redirect("/users/register");
    }
    return res.render("user2/register", {
      title: "Register",
      message: "Password must be at least 6 characters",
      old: { name, email, password },
    });
  }

  let user = await User.findByEmail(email);
  if (user) {
    if (req.session) {
      req.session.old = { name, email, password };
      req.session.message = "User already exists";
      return res.redirect("/users/register");
    }
    return res.render("user2/register", {
      title: "Register",
      message: "User already exists",
      old: { name, email, password },
    });
  }

  let result = await User.create(name, email, password);
  if (result) {
    if (req.session) {
      delete req.session.old;
      delete req.session.message;
    }
    res.redirect("/users/login");
  }
};

//* go to create page(users->create2.ejs)
exports.showLoginForm = (req, res) => {
  const { old, message } = getSessionFlash(req);
  res.render("user2/login", { title: "Login", message, old });
};

// login process
exports.login = async (req, res) => {
  const { email, password } = req.body;
  if (!email || email.trim().length === 0) {
    if (req.session) {
      req.session.old = { email, password };
      req.session.message = "Email Required";
      return res.redirect("/users/login");
    }
    return res.render("user2/login", {
      title: "Login",
      message: "Email Required",
      old: { email, password },
    });
  }

  if (!password || password.length < 6) {
    if (req.session) {
      req.session.old = { email, password };
      req.session.message = "Password must be at least 6 characters";
      return res.redirect("/users/login");
    }
    return res.render("user2/login", {
      title: "Login",
      message: "Password must be at least 6 characters",
      old: { email, password },
    });
  }
  let user = await User.findByEmail(email);
  if (!user) {
    if (req.session) {
      req.session.old = { email, password };
      req.session.message = "Email Not Registered";
      return res.redirect("/users/login");
    }
    return res.render("user2/login", {
      title: "Login",
      message: "Email Not Registered",
      old: { email, password },
    });
  }
  if (user) {
    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      if (req.session) {
        req.session.old = { email, password };
        req.session.message = "Invalid password";
        return res.redirect("/users/login");
      }
      return res.render("user2/login", {
        title: "Login",
        message: "Invalid password",
        old: { email, password },
      });
    }
    if (req.session) {
      delete req.session.old;
      delete req.session.message;
      req.session.userId = user.id;
      req.session.userName = user.name;
      req.session.userAvatar = user.avatar || null;
      req.session.role = user.role || "user";
      req.session.isLoggedIn = true;
      return req.session.save(() => res.redirect("/"));
    }
    return res.redirect("/");
  }
};

exports.showProfile = async (req, res) => {
  const userId = req.params.id;
  const user = await User.findById(userId);

  if (!checkUserAccess(req, res, user, "user2/profile", "Profile")) {
    return;
  }

  const { old, message } = getSessionFlash(req);
  const posts = await Post.getAuthorPosts(userId, 20, 0).catch(() => []);
  res.render("user2/profile", { user, posts, title: user.name || "Profile", message, old });
};
exports.showEditForm = async (req, res) => {
  const userId = req.params.id;
  // console.log('userId',userId);
  const user = await User.findById(userId);

  if (!checkUserAccess(req, res, user, "user2/edit", "Edit User")) {
    return;
  }

  const { old, message } = getSessionFlash(req);
  res.render("user2/edit", { user, title: "Edit User", message, old });
};

exports.update = (req, res) => {
  uploadAvatarMiddleware(req, res, async (err) => {
    const userId = req.params.id;

    if (!req.session || (req.session.userId !== Number(userId) && req.session.role !== "admin")) {
      return res.status(403).send("Forbidden: You do not have permission to update this profile.");
    }

    if (err) {
      req.session.message = err.message || "Error uploading profile picture.";
      return req.session.save(() => res.redirect(`/users/edit/${userId}`));
    }

    try {
      const existing = await User.findById(userId);
      if (!existing) return res.status(404).send("User not found");

      const name = (req.body.name || existing.name || "").trim();
      const email = (req.body.email || existing.email || "").trim();
      if (!name || !email) {
        req.session.message = "Name and email are required.";
        return req.session.save(() => res.redirect(`/users/edit/${userId}`));
      }

      let nextAvatar = existing.avatar || null;
      if (req.file) {
        removeAvatarFile(existing.avatar);
        nextAvatar = req.file.filename;
      } else if (req.body.remove_avatar === "1") {
        removeAvatarFile(existing.avatar);
        nextAvatar = null;
      }

      await User.update(userId, name, email, nextAvatar);

      if (req.session && Number(userId) === req.session.userId) {
        req.session.userName = name;
        req.session.userAvatar = nextAvatar;
        return req.session.save(() => res.redirect(`/users/profile/${userId}`));
      }
      return res.redirect(`/users/profile/${userId}`);
    } catch (error) {
      console.error("Error updating user profile:", error);
      req.session.message = "Unable to save profile changes.";
      return req.session.save(() => res.redirect(`/users/edit/${userId}`));
    }
  });
};

exports.uploadAvatar = (req, res) => {
  uploadAvatarMiddleware(req, res, async (err) => {
    const userId = req.params.id;

    if (!req.session || (req.session.userId !== Number(userId) && req.session.role !== "admin")) {
      return res.status(403).send("Forbidden: You do not have permission to update this avatar.");
    }

    if (err) {
      req.session.message = err.message || "Error uploading profile picture.";
      return req.session.save(() => res.redirect(`/users/profile/${userId}`));
    }

    if (!req.file) {
      req.session.message = "Please choose an image file to upload.";
      return req.session.save(() => res.redirect(`/users/profile/${userId}`));
    }

    try {
      const existing = await User.findById(userId);
      if (!existing) return res.status(404).send("User not found");

      removeAvatarFile(existing.avatar);
      const nextAvatar = req.file.filename;
      await User.updateAvatar(userId, nextAvatar);

      if (req.session && Number(userId) === req.session.userId) {
        req.session.userAvatar = nextAvatar;
        return req.session.save(() => res.redirect(`/users/profile/${userId}`));
      }
      return res.redirect(`/users/profile/${userId}`);
    } catch (error) {
      console.error("Error updating avatar:", error);
      req.session.message = "Unable to upload profile picture.";
      return req.session.save(() => res.redirect(`/users/profile/${userId}`));
    }
  });
};

exports.delete = async (req, res) => {
  const userId = req.params.id;
  const existing = await User.findById(userId);
  if (existing && existing.avatar) {
    removeAvatarFile(existing.avatar);
  }
  await User.delete(userId);
  return exports.logout(req, res);
};
exports.logout = async (req, res) => {
  // Ignore speculative browser prefetch/prerender requests on GET
  const secPurpose = String(req.headers["sec-purpose"] || "").toLowerCase();
  const purpose = String(req.headers.purpose || "").toLowerCase();
  if (req.method === "GET" && (secPurpose.includes("prefetch") || secPurpose.includes("prerender") || purpose === "prefetch")) {
    return res.status(204).end();
  }

  if (req.session) {
    delete req.session.userId;
    delete req.session.userName;
    delete req.session.userAvatar;
    delete req.session.role;
    delete req.session.isLoggedIn;
    return req.session.save(() => res.redirect("/"));
  }
  res.redirect("/");
};
