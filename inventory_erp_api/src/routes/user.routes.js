const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const { getUsers, getUser, createUser, updateUser, deleteUser } = require('../controllers/user.controller');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/rbac');
const validate = require('../middleware/validate');

const createUserValidation = [
  body('name').notEmpty().withMessage('Name is required'),
  body('email').isEmail().withMessage('Valid email is required'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  body('role').isIn(['admin', 'project_manager', 'inventory_manager', 'site_engineer', 'viewer']).withMessage('Invalid role'),
];

const updateUserValidation = [
  body('email').optional().isEmail().withMessage('Valid email is required'),
  body('role').optional().isIn(['admin', 'project_manager', 'inventory_manager', 'site_engineer', 'viewer']).withMessage('Invalid role'),
];

router.use(protect);
router.use(authorize('admin'));

router.get('/', getUsers);
router.get('/:id', getUser);
router.post('/', createUserValidation, validate, createUser);
router.put('/:id', updateUserValidation, validate, updateUser);
router.delete('/:id', deleteUser);

module.exports = router;
