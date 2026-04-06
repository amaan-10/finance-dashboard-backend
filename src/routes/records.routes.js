const router = require("express").Router();
const RecordsController = require("../controllers/records.controller");
const { authenticate, authorize } = require("../middleware/auth.middleware");
const {
  validate,
  createRecordSchema,
  updateRecordSchema,
  recordListQuerySchema,
} = require("../validators/schemas");

router.use(authenticate);

// Analysts and admins can read records
router.get(
  "/",
  authorize("records:read"),
  validate(recordListQuerySchema, "query"),
  RecordsController.list,
);

router.get("/:id", authorize("records:read"), RecordsController.getOne);

// Only admins can create, update, delete
router.post(
  "/",
  authorize("records:create"),
  validate(createRecordSchema),
  RecordsController.create,
);

router.patch(
  "/:id",
  authorize("records:update"),
  validate(updateRecordSchema),
  RecordsController.update,
);

router.delete("/:id", authorize("records:delete"), RecordsController.delete);

module.exports = router;
