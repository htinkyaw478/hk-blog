// middleware/auth.middleware.js
const protect = (req, res, next) => {
  if (req.session && req.session.isLoggedIn && req.session.userId) {
    return next();
  }

  const wantsJson =
    (req.headers.accept && req.headers.accept.includes("application/json")) ||
    req.xhr;

  if (wantsJson) {
    return res.status(401).json({
      error: "Please sign in to continue.",
      redirect: "/users/login",
    });
  }

  return res.redirect("/users/login");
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
