const RecordModel = require("../models/record.model");
const { success, created, notFound, forbidden } = require("../utils/response");

const RecordsController = {
  async list(req, res) {
    const result = await RecordModel.findAll(req.query);
    return success(res, result.records, 200, {
      pagination: {
        total: result.total,
        page: result.page,
        limit: result.limit,
        totalPages: result.totalPages,
      },
    });
  },

  async getOne(req, res) {
    const record = await RecordModel.findById(req.params.id);
    if (!record) return notFound(res, "Record not found");
    return success(res, record);
  },

  async create(req, res) {
    const record = await RecordModel.create({
      ...req.body,
      userId: req.user.id,
    });
    return created(res, record);
  },

  async update(req, res) {
    const record = await RecordModel.findById(req.params.id);
    if (!record) return notFound(res, "Record not found");
    if (req.user.role !== "admin")
      return forbidden(res, "Only admins can modify records");

    const updated = await RecordModel.update(req.params.id, req.body);
    return success(res, updated);
  },

  async delete(req, res) {
    const record = await RecordModel.findById(req.params.id);
    if (!record) return notFound(res, "Record not found");
    if (req.user.role !== "admin")
      return forbidden(res, "Only admins can delete records");

    await RecordModel.softDelete(req.params.id);
    return success(res, { message: "Record deleted successfully" });
  },
};

module.exports = RecordsController;
