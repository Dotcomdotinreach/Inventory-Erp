const { body } = require('express-validator');

exports.createMaterialValidation = [
  body('name').notEmpty().withMessage('Material name is required'),
  body('category').notEmpty().withMessage('Category is required'),
  body('unit').notEmpty().withMessage('Unit is required'),
];

exports.updateMaterialValidation = [
  body('name').optional().notEmpty().withMessage('Name cannot be empty'),
  body('category').optional().notEmpty().withMessage('Category cannot be empty'),
  body('unit').optional().notEmpty().withMessage('Unit cannot be empty'),
  body('minimumStock').optional().isNumeric().withMessage('Minimum stock must be a number'),
];

exports.receiveMaterialValidation = [
  body('materialId').notEmpty().withMessage('Material ID is required'),
  body('quantity').isNumeric().custom((v) => v > 0).withMessage('Quantity must be greater than 0'),
];
