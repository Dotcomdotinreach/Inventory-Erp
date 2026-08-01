const express = require('express');
const router = express.Router();
const {
  getProjects,
  getProject,
  createProject,
  updateProject,
  deleteProject,
  assignMaterial,
  getProjectMaterials,
  getProjectDashboard,
  getProjectTimeline,
} = require('../controllers/project.controller');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/rbac');
const validate = require('../middleware/validate');
const { createProjectValidation, updateProjectValidation, assignMaterialValidation } = require('../validators/project.validator');

router.use(protect);

router.get('/', getProjects);
router.get('/:id', getProject);
router.get('/:id/dashboard', getProjectDashboard);
router.get('/:id/materials', getProjectMaterials);
router.get('/:id/timeline', getProjectTimeline);

router.post('/', authorize('admin', 'project_manager'), createProjectValidation, validate, createProject);
router.put('/:id', authorize('admin', 'project_manager'), updateProjectValidation, validate, updateProject);
router.delete('/:id', authorize('admin'), deleteProject);
router.post('/assign', authorize('admin', 'project_manager'), assignMaterialValidation, validate, assignMaterial);

module.exports = router;
