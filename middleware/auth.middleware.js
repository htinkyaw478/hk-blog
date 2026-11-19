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
