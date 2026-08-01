const express = require('express');
const router = express.Router();
const { getTransactions } = require('../controllers/transaction.controller');
const { recordInstallation, getInstallations } = require('../controllers/installation.controller');
const { recordReturn, getReturns } = require('../controllers/return.controller');
const { recordTransfer, getTransfers } = require('../controllers/transfer.controller');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/rbac');

router.use(protect);

router.get('/', getTransactions);

router.get('/installations', getInstallations);
router.post('/installations', authorize('admin', 'project_manager', 'site_engineer'), recordInstallation);

router.get('/returns', getReturns);
router.post('/returns', authorize('admin', 'inventory_manager', 'project_manager'), recordReturn);

router.get('/transfers', getTransfers);
router.post('/transfers', authorize('admin', 'project_manager'), recordTransfer);

module.exports = router;
