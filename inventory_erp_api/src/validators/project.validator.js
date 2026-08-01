const { body } = require('express-validator');

exports.createProjectValidation = [
  body('name').notEmpty().withMessage('Project name is required'),
  body('assignedTeam').optional().isArray(),
  body('assignedTeam.*.user').optional().notEmpty().withMessage('User ID required'),
  body('assignedTeam.*.role').optional()
    .isIn(['project_manager', 'site_engineer', 'inventory_manager', 'team_member'])
    .withMessage('Invalid team role'),
];

exports.updateProjectValidation = [
  body('name').optional().notEmpty().withMessage('Name cannot be empty'),
  body('status').optional().isIn(['planning', 'active', 'on_hold', 'completed', 'cancelled']).withMessage('Invalid status'),
  body('priority').optional().isIn(['low', 'medium', 'high', 'critical']).withMessage('Invalid priority'),
  body('assignedTeam').optional().isArray(),
  body('assignedTeam.*.user').optional().notEmpty().withMessage('User ID required'),
  body('assignedTeam.*.role').optional()
    .isIn(['project_manager', 'site_engineer', 'inventory_manager', 'team_member'])
    .withMessage('Invalid team role'),
];

exports.assignMaterialValidation = [
  body('projectId').notEmpty().withMessage('Project ID is required'),
  body('materialId').notEmpty().withMessage('Material ID is required'),
  body('quantity').isNumeric().custom((v) => v > 0).withMessage('Quantity must be greater than 0'),
];
