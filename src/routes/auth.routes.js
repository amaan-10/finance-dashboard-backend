const router = require("express").Router();
const AuthController = require("../controllers/auth.controller");
const { authenticate } = require("../middleware/auth.middleware");
const {
  validate,
  registerSchema,
  loginSchema,
  refreshSchema,
} = require("../validators/schemas");

// Public routes
router.post("/register", validate(registerSchema), AuthController.register);
router.post("/login", validate(loginSchema), AuthController.login);
router.post("/refresh", validate(refreshSchema), AuthController.refresh);

// Protected routes
router.post("/logout", authenticate, AuthController.logout);
router.get("/me", authenticate, AuthController.me);

module.exports = router;
