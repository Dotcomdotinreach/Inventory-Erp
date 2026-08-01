const express = require('express');
const router = express.Router();
const {
  getCurrentStock,
  getLowStock,
  getTransactions,
  getProjectUsage,
  getDailyTransactions,
  getWeeklyTransactions,
  getMonthlyTransactions,
  getDashboardStats,
  getPMDashboard,
  getInventoryDashboard,
  getEngineerDashboard,
  exportCurrentStock,
  exportTransactions,
  exportProjectUsage,
  getChartData,
} = require('../controllers/report.controller');
const { protect } = require('../middleware/auth');

router.use(protect);

router.get('/dashboard', getDashboardStats);
router.get('/dashboard/pm', getPMDashboard);
router.get('/dashboard/inventory', getInventoryDashboard);
router.get('/dashboard/engineer', getEngineerDashboard);
router.get('/charts', getChartData);
router.get('/inventory/current-stock', getCurrentStock);
router.get('/inventory/low-stock', getLowStock);
router.get('/inventory/transactions', getTransactions);
router.get('/projects/usage', getProjectUsage);
router.get('/daily', getDailyTransactions);
router.get('/weekly', getWeeklyTransactions);
router.get('/monthly', getMonthlyTransactions);

router.get('/export/stock/:format', exportCurrentStock);
router.get('/export/transactions/:format', exportTransactions);
router.get('/export/usage/:format', exportProjectUsage);

module.exports = router;
