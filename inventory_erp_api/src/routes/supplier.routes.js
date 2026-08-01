const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/rbac');
const { body } = require('express-validator');
const validate = require('../middleware/validate');
const supplier = require('../controllers/supplier.controller');

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, 'uploads/'),
  filename: (req, file, cb) => cb(null, `supplier-material-${Date.now()}${path.extname(file.originalname)}`),
});
const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    const allowed = /jpeg|jpg|png|gif|webp/;
    const ext = allowed.test(path.extname(file.originalname).toLowerCase());
    const mime = allowed.test(file.mimetype);
    cb(null, ext && mime);
  },
  limits: { fileSize: 5 * 1024 * 1024 },
});

const docStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, 'uploads/'),
  filename: (req, file, cb) => cb(null, `supplier-doc-${Date.now()}${path.extname(file.originalname)}`),
});
const uploadDoc = multer({
  storage: docStorage,
  fileFilter: (req, file, cb) => {
    const allowed = /jpeg|jpg|png|gif|webp|pdf|doc|docx|xls|xlsx/;
    const ext = allowed.test(path.extname(file.originalname).toLowerCase());
    cb(null, ext);
  },
  limits: { fileSize: 20 * 1024 * 1024 },
});

router.use(protect);

router.get('/', supplier.getAll);
router.get('/:id', supplier.getById);

router.post(
  '/',
  authorize('admin'),
  [
    body('supplierName').notEmpty().withMessage('Supplier name is required'),
  ],
  validate,
  supplier.create
);

router.put(
  '/:id',
  authorize('admin'),
  supplier.update
);

router.delete(
  '/:id',
  authorize('admin'),
  supplier.delete
);

router.put(
  '/:id/materials/:materialIndex/status',
  authorize('admin'),
  supplier.toggleMaterialStatus
);

router.post(
  '/:id/materials/:materialIndex/image',
  authorize('admin'),
  upload.single('image'),
  supplier.uploadMaterialImage
);

router.post(
  '/:id/documents',
  authorize('admin'),
  uploadDoc.array('files', 10),
  supplier.uploadDocuments
);

router.delete(
  '/:id/documents/:docId',
  authorize('admin'),
  supplier.deleteDocument
);

router.get(
  '/:id/documents/:docId/preview',
  supplier.previewDocument
);

router.get(
  '/:id/documents/:docId/download',
  supplier.downloadDocument
);

module.exports = router;
