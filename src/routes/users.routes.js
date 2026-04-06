const router = require("express").Router();
const UsersController = require("../controllers/users.controller");
const { authenticate, authorize } = require("../middleware/auth.middleware");
const {
  validate,
  updateUserSchema,
  userListQuerySchema,
} = require("../validators/schemas");

// All user routes require authentication
router.use(authenticate);

// Admin-only: list all users
router.get(
  "/",
  authorize("users:read"),
  validate(userListQuerySchema, "query"),
  UsersController.list,
);

// Admin-only: get any user; others can access /me via /auth/me
router.get("/:id", authorize("users:read"), UsersController.getOne);

// Admin can update anyone; regular users can update themselves (controller enforces this)
router.patch("/:id", validate(updateUserSchema), UsersController.update);

// Admin-only: delete a user
router.delete("/:id", authorize("users:delete"), UsersController.delete);

module.exports = router;
