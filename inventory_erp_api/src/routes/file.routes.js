const express = require('express');
const router = express.Router();
const { uploadFile, getFiles, downloadFile, previewFile, deleteFile, upload } = require('../controllers/file.controller');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/rbac');

router.use(protect);

router.post('/upload', authorize('admin', 'project_manager', 'site_engineer', 'inventory_manager'), upload.single('file'), uploadFile);
router.get('/', getFiles);
router.get('/:id/preview', previewFile);
router.get('/:id/download', downloadFile);
router.delete('/:id', authorize('admin', 'project_manager'), deleteFile);

module.exports = router;
