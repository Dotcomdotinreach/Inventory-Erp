const express = require('express');
const router = express.Router();
const {
  getMaterials,
  getMaterial,
  createMaterial,
  updateMaterial,
  deleteMaterial,
  receiveMaterial,
  getMaterialHistory,
  getLowStockMaterials,
  getCategories,
  bulkDeleteMaterials,
  uploadImage,
  uploadMaterialImage,
  removeMaterialImage,
  getMaterialQR,
  getMaterialBarcode,
  adjustStock,
  checkReorderAlerts,
  generateReorderRequests,
} = require('../controllers/material.controller');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/rbac');
const validate = require('../middleware/validate');
const { createMaterialValidation, updateMaterialValidation, receiveMaterialValidation } = require('../validators/material.validator');

router.use(protect);

router.get('/', getMaterials);
router.get('/low-stock', getLowStockMaterials);
router.get('/reorder-alerts', authorize('admin', 'inventory_manager'), checkReorderAlerts);
router.post('/reorder-alerts/generate', authorize('admin', 'inventory_manager'), generateReorderRequests);
router.get('/categories', getCategories);
router.get('/:id', getMaterial);
router.get('/:id/history', getMaterialHistory);
router.get('/:id/qr', getMaterialQR);
router.get('/:id/barcode', getMaterialBarcode);

router.post('/bulk-delete', authorize('admin'), bulkDeleteMaterials);
router.post('/receive', authorize('admin', 'inventory_manager'), receiveMaterialValidation, validate, receiveMaterial);
router.post('/adjust', authorize('admin', 'inventory_manager'), adjustStock);
router.post('/', authorize('admin', 'inventory_manager'), createMaterialValidation, validate, createMaterial);
router.put('/:id', authorize('admin', 'inventory_manager'), updateMaterialValidation, validate, updateMaterial);
router.delete('/:id', authorize('admin'), deleteMaterial);
router.post('/:id/image', authorize('admin', 'inventory_manager'), uploadImage, uploadMaterialImage);
router.delete('/:id/image', authorize('admin', 'inventory_manager'), removeMaterialImage);

module.exports = router;
