const router = require("express").Router();
const DashboardController = require("../controllers/dashboard.controller");
const { authenticate, authorize } = require("../middleware/auth.middleware");
const { validate, dashboardQuerySchema } = require("../validators/schemas");

router.use(authenticate);
router.use(authorize("dashboard:read"));

const qv = validate(dashboardQuerySchema, "query");

router.get("/overview", qv, DashboardController.overview);
router.get("/summary", qv, DashboardController.summary);
router.get("/categories", qv, DashboardController.categories);
router.get("/trends/monthly", qv, DashboardController.monthlyTrends);
router.get("/trends/weekly", DashboardController.weeklyTrends);
router.get("/recent", DashboardController.recentActivity);

module.exports = router;
