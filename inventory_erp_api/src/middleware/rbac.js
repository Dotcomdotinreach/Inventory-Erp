const Project = require('../models/Project');

const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Not authorized' });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Role '${req.user.role}' is not authorized to access this resource`,
      });
    }

    next();
  };
};

const authorizeProjectAccess = async (req, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Not authorized' });
    }

    if (['admin', 'inventory_manager', 'viewer'].includes(req.user.role)) {
      return next();
    }

    const projectId = req.params.id || req.body.projectId;
    if (!projectId) return next();

    const project = await Project.findOne({ _id: projectId, isDeleted: false });
    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }

    const isPM = project.projectManager?.toString() === req.user._id.toString();
    const isTeamMember = project.assignedTeam?.some(
      (t) => t.user?.toString() === req.user._id.toString()
    );

    if (isPM || isTeamMember) {
      req.project = project;
      return next();
    }

    return res.status(403).json({
      success: false,
      message: 'You are not assigned to this project',
    });
  } catch (error) {
    next(error);
  }
};

module.exports = { authorize, authorizeProjectAccess };
