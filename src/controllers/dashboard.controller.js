const RecordModel = require("../models/record.model");
const { success } = require("../utils/response");

const round = (val) => Math.round((val || 0) * 100) / 100;

const DashboardController = {
  async summary(req, res) {
    const { startDate, endDate } = req.query;
    const data = await RecordModel.getSummary({ startDate, endDate });
    return success(res, {
      totalIncome: round(data.total_income),
      totalExpenses: round(data.total_expenses),
      netBalance: round(data.net_balance),
      totalRecords: data.total_records,
      filters: { startDate, endDate },
    });
  },

  async categories(req, res) {
    const { type, startDate, endDate } = req.query;
    const rows = await RecordModel.getCategoryTotals({
      type,
      startDate,
      endDate,
    });
    return success(res, {
      categories: rows.map((r) => ({
        category: r.category,
        type: r.type,
        total: round(r.total),
        count: r.count,
      })),
      filters: { type, startDate, endDate },
    });
  },

  async monthlyTrends(req, res) {
    const { year } = req.query;
    const rows = await RecordModel.getMonthlyTrends({ year });
    return success(res, {
      trends: rows.map((r) => ({
        month: r.month,
        income: round(r.income),
        expenses: round(r.expenses),
        net: round(r.net),
      })),
      year: year || new Date().getFullYear(),
    });
  },

  async weeklyTrends(req, res) {
    const rows = await RecordModel.getWeeklyTrends();
    return success(res, {
      trends: rows.map((r) => ({
        week: r.week,
        income: round(r.income),
        expenses: round(r.expenses),
      })),
    });
  },

  async recentActivity(req, res) {
    const limit = Math.min(parseInt(req.query.limit) || 10, 50);
    const records = await RecordModel.getRecentActivity(limit);
    return success(res, { records });
  },

  async overview(req, res) {
    const { startDate, endDate } = req.query;
    const [summary, categories, recentActivity, monthlyTrends] =
      await Promise.all([
        RecordModel.getSummary({ startDate, endDate }),
        RecordModel.getCategoryTotals({ startDate, endDate }),
        RecordModel.getRecentActivity(5),
        RecordModel.getMonthlyTrends({}),
      ]);

    return success(res, {
      summary: {
        totalIncome: round(summary.total_income),
        totalExpenses: round(summary.total_expenses),
        netBalance: round(summary.net_balance),
        totalRecords: summary.total_records,
      },
      topCategories: categories.slice(0, 5).map((r) => ({
        category: r.category,
        type: r.type,
        total: round(r.total),
        count: r.count,
      })),
      recentActivity,
      monthlyTrends: monthlyTrends.map((r) => ({
        month: r.month,
        income: round(r.income),
        expenses: round(r.expenses),
        net: round(r.net),
      })),
    });
  },
};

module.exports = DashboardController;
