const Material = require('../models/Material');
const Transaction = require('../models/Transaction');
const Project = require('../models/Project');
const ProjectMaterial = require('../models/ProjectMaterial');
const { generatePDF, generateExcel } = require('../utils/export');

exports.getCurrentStock = async (req, res, next) => {
  try {
    const materials = await Material.find({ isDeleted: false, status: 'active' }).sort({ name: 1 });
    res.status(200).json({ success: true, data: materials });
  } catch (error) {
    next(error);
  }
};

exports.getLowStock = async (req, res, next) => {
  try {
    const materials = await Material.find({
      isDeleted: false,
      status: 'active',
      $expr: { $lte: ['$availableQuantity', '$minimumStock'] },
    }).sort({ availableQuantity: 1 });
    res.status(200).json({ success: true, data: materials });
  } catch (error) {
    next(error);
  }
};

exports.getTransactions = async (req, res, next) => {
  try {
    const { type, material, project, startDate, endDate } = req.query;
    const query = { isDeleted: false };
    if (type) query.type = type;
    if (material) query.material = material;
    if (project) query.projectId = project;
    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) query.createdAt.$gte = new Date(startDate);
      if (endDate) query.createdAt.$lte = new Date(endDate + 'T23:59:59.999Z');
    }
    const transactions = await Transaction.find(query)
      .populate('material', 'name materialCode unit')
      .populate('user', 'name userId')
      .populate('receivedBy', 'name userId')
      .populate('projectId', 'name projectId')
      .sort({ createdAt: -1 });
    res.status(200).json({ success: true, data: transactions });
  } catch (error) {
    next(error);
  }
};

exports.getProjectUsage = async (req, res, next) => {
  try {
    const { projectId } = req.query;
    const query = {};
    if (projectId) query.project = projectId;

    const usage = await ProjectMaterial.find(query)
      .populate('project', 'name projectId')
      .populate('material', 'name materialCode unit')
      .sort({ createdAt: -1 });
    res.status(200).json({ success: true, data: usage });
  } catch (error) {
    next(error);
  }
};

exports.getDailyTransactions = async (req, res, next) => {
  try {
    const { date } = req.query;
    const targetDate = date ? new Date(date) : new Date();
    const start = new Date(targetDate.setHours(0, 0, 0, 0));
    const end = new Date(targetDate.setHours(23, 59, 59, 999));

    const transactions = await Transaction.find({
      isDeleted: false,
      createdAt: { $gte: start, $lte: end },
    })
      .populate('material', 'name materialCode unit')
      .populate('user', 'name userId')
      .sort({ createdAt: -1 });

    res.status(200).json({ success: true, data: transactions });
  } catch (error) {
    next(error);
  }
};

exports.getWeeklyTransactions = async (req, res, next) => {
  try {
    const { startDate } = req.query;
    const start = startDate ? new Date(startDate) : new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const end = new Date();

    const transactions = await Transaction.find({
      isDeleted: false,
      createdAt: { $gte: start, $lte: end },
    })
      .populate('material', 'name materialCode unit')
      .populate('user', 'name userId')
      .sort({ createdAt: -1 });

    res.status(200).json({ success: true, data: transactions });
  } catch (error) {
    next(error);
  }
};

exports.getMonthlyTransactions = async (req, res, next) => {
  try {
    const { month, year } = req.query;
    const targetMonth = month ? parseInt(month) - 1 : new Date().getMonth();
    const targetYear = year ? parseInt(year) : new Date().getFullYear();

    const start = new Date(targetYear, targetMonth, 1);
    const end = new Date(targetYear, targetMonth + 1, 0, 23, 59, 59, 999);

    const transactions = await Transaction.find({
      isDeleted: false,
      createdAt: { $gte: start, $lte: end },
    })
      .populate('material', 'name materialCode unit')
      .populate('user', 'name userId')
      .sort({ createdAt: -1 });

    res.status(200).json({ success: true, data: transactions });
  } catch (error) {
    next(error);
  }
};

exports.getDashboardStats = async (req, res, next) => {
  try {
    const [
      totalProjects,
      activeProjects,
      completedProjects,
      totalMaterials,
      lowStockMaterials,
      recentTransactions,
    ] = await Promise.all([
      Project.countDocuments({ isDeleted: false }),
      Project.countDocuments({ isDeleted: false, status: 'active' }),
      Project.countDocuments({ isDeleted: false, status: 'completed' }),
      Material.countDocuments({ isDeleted: false }),
      Material.countDocuments({
        isDeleted: false,
        status: 'active',
        $expr: { $lte: ['$availableQuantity', '$minimumStock'] },
      }),
      Transaction.find({ isDeleted: false })
        .populate('material', 'name materialCode')
        .populate('user', 'name')
        .populate('projectId', 'name')
        .sort({ createdAt: -1 })
        .limit(10),
    ]);

    const stockSummary = await Material.aggregate([
      { $match: { isDeleted: false, status: 'active' } },
      {
        $group: {
          _id: null,
          totalAvailable: { $sum: '$availableQuantity' },
          totalAssigned: { $sum: '$assignedQuantity' },
          totalInstalled: { $sum: '$installedQuantity' },
          totalReturned: { $sum: '$returnedQuantity' },
        },
      },
    ]);

    res.status(200).json({
      success: true,
      data: {
        totalProjects,
        activeProjects,
        completedProjects,
        totalMaterials,
        lowStockAlerts: lowStockMaterials,
        stockSummary: stockSummary[0] || { totalAvailable: 0, totalAssigned: 0, totalInstalled: 0, totalReturned: 0 },
        recentTransactions,
      },
    });
  } catch (error) {
    next(error);
  }
};

exports.getPMDashboard = async (req, res, next) => {
  try {
    const ProjectMaterial = require('../models/ProjectMaterial');
    const MaterialRequest = require('../models/MaterialRequest');

    const [myProjects, pendingApprovals, recentMaterials] = await Promise.all([
      Project.find({ projectManager: req.user._id, isDeleted: false }).sort({ createdAt: -1 }).limit(5),
      MaterialRequest.countDocuments({ status: 'pending', isDeleted: false }),
      ProjectMaterial.find({ assignedBy: req.user._id })
        .populate('project', 'name projectId')
        .populate('material', 'name materialCode')
        .sort({ createdAt: -1 })
        .limit(5),
    ]);

    res.status(200).json({
      success: true,
      data: { myProjects, pendingApprovals, recentMaterials },
    });
  } catch (error) {
    next(error);
  }
};

exports.getInventoryDashboard = async (req, res, next) => {
  try {
    const [lowStock, recentReceipts, totalStock] = await Promise.all([
      Material.find({ isDeleted: false, status: 'active', $expr: { $lte: ['$availableQuantity', '$minimumStock'] } })
        .sort({ availableQuantity: 1 }).limit(5),
      Transaction.find({ type: 'receive', isDeleted: false })
        .populate('material', 'name materialCode unit')
        .populate('user', 'name')
        .sort({ createdAt: -1 }).limit(5),
      Material.aggregate([
        { $match: { isDeleted: false, status: 'active' } },
        { $group: { _id: null, total: { $sum: '$availableQuantity' }, count: { $sum: 1 } } },
      ]),
    ]);

    res.status(200).json({
      success: true,
      data: {
        lowStock,
        recentReceipts,
        totalMaterials: totalStock[0]?.count || 0,
        totalStock: totalStock[0]?.total || 0,
      },
    });
  } catch (error) {
    next(error);
  }
};

exports.getEngineerDashboard = async (req, res, next) => {
  try {
    const ProjectMaterial = require('../models/ProjectMaterial');
    const MaterialRequest = require('../models/MaterialRequest');

    const [myAssignments, myRequests] = await Promise.all([
      ProjectMaterial.find({ assignedBy: req.user._id })
        .populate('project', 'name projectId')
        .populate('material', 'name materialCode unit')
        .sort({ createdAt: -1 }).limit(5),
      MaterialRequest.find({ requestedBy: req.user._id })
        .populate('project', 'name')
        .populate('material', 'name materialCode unit')
        .sort({ createdAt: -1 }).limit(5),
    ]);

    res.status(200).json({
      success: true,
      data: { myAssignments, myRequests },
    });
  } catch (error) {
    next(error);
  }
};

exports.exportCurrentStock = async (req, res, next) => {
  try {
    const { format } = req.params;
    const { ids } = req.query;
    const query = { isDeleted: false, status: 'active' };
    if (ids) {
      const idArray = ids.split(',');
      query._id = { $in: idArray };
    }
    const materials = await Material.find(query).sort({ name: 1 });

    const headers = ['Code', 'Name', 'Category', 'Subcategory', 'Unit', 'Manufacturer', 'Brand', 'Description', 'Available', 'Assigned', 'Installed', 'Returned', 'Damaged', 'Lost', 'Total Received', 'Min Stock', 'Status', 'Created'];
    const rows = materials.map(m => [
      m.materialCode, m.name, m.category, m.subcategory || '-', m.unit,
      m.manufacturer || '-', m.brand || '-', m.description || '-',
      m.availableQuantity, m.assignedQuantity, m.installedQuantity, m.returnedQuantity,
      m.damagedQuantity, m.lostQuantity, m.totalReceived, m.minimumStock,
      m.status, new Date(m.createdAt).toLocaleDateString()
    ]);

    if (format === 'pdf') return generatePDF('Current Stock Report', headers, rows, res);
    if (format === 'xlsx') return generateExcel('Current Stock Report', headers, rows, res);
    res.status(400).json({ success: false, message: 'Format must be pdf or xlsx' });
  } catch (error) {
    next(error);
  }
};

exports.exportTransactions = async (req, res, next) => {
  try {
    const { format } = req.params;
    const { type, startDate, endDate } = req.query;
    const query = { isDeleted: false };
    if (type) query.type = type;
    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) query.createdAt.$gte = new Date(startDate);
      if (endDate) query.createdAt.$lte = new Date(endDate + 'T23:59:59.999Z');
    }

    const transactions = await Transaction.find(query)
      .populate('material', 'name materialCode unit')
      .populate('user', 'name userId')
      .populate('receivedBy', 'name userId')
      .sort({ createdAt: -1 });

    const headers = ['TXN ID', 'Date', 'Type', 'Material', 'Qty', 'Received By', 'Remarks'];
    const rows = transactions.map(t => [
      t.transactionId,
      new Date(t.createdAt).toLocaleDateString(),
      t.type,
      t.material?.name,
      t.quantity,
      t.receivedBy?.name || t.user?.name,
      t.remarks,
    ]);

    if (format === 'pdf') return generatePDF('Transaction Report', headers, rows, res);
    if (format === 'xlsx') return generateExcel('Transaction Report', headers, rows, res);
    res.status(400).json({ success: false, message: 'Format must be pdf or xlsx' });
  } catch (error) {
    next(error);
  }
};

exports.exportProjectUsage = async (req, res, next) => {
  try {
    const { format } = req.params;
    const usage = await ProjectMaterial.find()
      .populate('project', 'name projectId')
      .populate('material', 'name materialCode unit')
      .sort({ createdAt: -1 });

    const headers = ['Project', 'Material', 'Assigned', 'Installed', 'Returned', 'Remaining'];
    const rows = usage.map(u => {
      const remaining = u.assignedQuantity - u.installedQuantity - u.returnedQuantity - u.transferredOutQuantity;
      return [u.project?.name, u.material?.name, u.assignedQuantity, u.installedQuantity, u.returnedQuantity, remaining];
    });

    if (format === 'pdf') return generatePDF('Project Material Usage', headers, rows, res);
    if (format === 'xlsx') return generateExcel('Project Material Usage', headers, rows, res);
    res.status(400).json({ success: false, message: 'Format must be pdf or xlsx' });
  } catch (error) {
    next(error);
  }
};

exports.getChartData = async (req, res, next) => {
  try {
    const [transactionByType, stockByCategory, projectStatus, monthlyTransactions] = await Promise.all([
      Transaction.aggregate([
        { $match: { isDeleted: false } },
        { $group: { _id: '$type', count: { $sum: 1 }, totalQuantity: { $sum: '$quantity' } } },
      ]),
      Material.aggregate([
        { $match: { isDeleted: false, status: 'active' } },
        { $group: { _id: '$category', totalAvailable: { $sum: '$availableQuantity' }, count: { $sum: 1 } } },
      ]),
      Project.aggregate([
        { $match: { isDeleted: false } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      Transaction.aggregate([
        { $match: { isDeleted: false, createdAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            count: { $sum: 1 },
            totalQuantity: { $sum: '$quantity' },
          },
        },
        { $sort: { _id: 1 } },
      ]),
    ]);

    res.status(200).json({
      success: true,
      data: { transactionByType, stockByCategory, projectStatus, monthlyTransactions },
    });
  } catch (error) {
    next(error);
  }
};
