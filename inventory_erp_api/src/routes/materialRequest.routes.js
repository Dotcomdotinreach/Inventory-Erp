const express = require('express');
const router = express.Router();
const {
  createRequest,
  getMyRequests,
  getPendingApprovals,
  approveRequest,
  rejectRequest,
} = require('../controllers/materialRequest.controller');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/rbac');

router.use(protect);

router.post('/', createRequest);
router.get('/my', getMyRequests);
router.get('/pending', getPendingApprovals);
router.put('/:id/approve', authorize('admin', 'project_manager', 'inventory_manager'), approveRequest);
router.put('/:id/reject', authorize('admin', 'project_manager', 'inventory_manager'), rejectRequest);

module.exports = router;
