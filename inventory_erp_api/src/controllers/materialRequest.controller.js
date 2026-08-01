const MaterialRequest = require('../models/MaterialRequest');
const Project = require('../models/Project');
const Material = require('../models/Material');
const inventoryService = require('../services/inventory.service');
const notificationService = require('../services/notification.service');
const emailConfig = require('../config/email');
const { logAction } = require('../middleware/audit');

exports.createRequest = async (req, res, next) => {
  try {
    const { projectId, materialId, quantity, purpose, urgency } = req.body;

    const project = await Project.findOne({ _id: projectId, isDeleted: false });
    if (!project) return res.status(404).json({ success: false, message: 'Project not found' });

    const material = await Material.findOne({ _id: materialId, isDeleted: false });
    if (!material) return res.status(404).json({ success: false, message: 'Material not found' });

    const request = await MaterialRequest.create({
      project: projectId,
      material: materialId,
      quantity,
      requestedBy: req.user._id,
      purpose,
      urgency,
    });

    if (project.projectManager && project.projectManager.toString() !== req.user._id.toString()) {
      notificationService.createNotification({
        user: project.projectManager,
        type: 'material_assigned',
        title: 'Material Request',
        message: `${req.user.name} requested ${quantity} ${material.unit} of ${material.name} for ${project.name}`,
        entity: 'MaterialRequest',
        entityId: request._id,
      }).catch(() => {});
    }

    await logAction({
      user: req.user._id,
      action: 'material.requested',
      entity: 'MaterialRequest',
      entityId: request._id,
      newValue: { projectId, materialId, quantity, purpose, urgency },
      req,
    });

    res.status(201).json({ success: true, data: request });
  } catch (error) {
    next(error);
  }
};

exports.getMyRequests = async (req, res, next) => {
  try {
    const requests = await MaterialRequest.find({ requestedBy: req.user._id, isDeleted: false })
      .populate('project', 'name projectId')
      .populate('material', 'name materialCode unit availableQuantity')
      .populate('approvedBy', 'name')
      .sort({ createdAt: -1 });

    res.status(200).json({ success: true, data: requests });
  } catch (error) {
    next(error);
  }
};

exports.getPendingApprovals = async (req, res, next) => {
  try {
    const requests = await MaterialRequest.find({ status: 'pending', isDeleted: false })
      .populate('project', 'name projectId projectManager')
      .populate('material', 'name materialCode unit availableQuantity')
      .populate('requestedBy', 'name userId')
      .sort({ createdAt: -1 });

    const filtered = requests.filter(r => {
      if (req.user.role === 'admin') return true;
      return r.project?.projectManager?.toString() === req.user._id.toString();
    });

    res.status(200).json({ success: true, data: filtered });
  } catch (error) {
    next(error);
  }
};

exports.approveRequest = async (req, res, next) => {
  try {
    const request = await MaterialRequest.findById(req.params.id);
    if (!request) return res.status(404).json({ success: false, message: 'Request not found' });
    if (request.status !== 'pending') {
      return res.status(400).json({ success: false, message: 'Already processed' });
    }

    request.status = 'approved';
    request.approvedBy = req.user._id;
    request.approvedAt = new Date();
    await request.save();

    const material = await Material.findById(request.material);
    const project = await Project.findById(request.project);

    if (material && project) {
      try {
        await inventoryService.createTransaction({
          type: 'assign',
          materialId: request.material,
          quantity: request.quantity,
          source: 'inventory',
          destination: request.project,
          projectId: request.project,
          user: req.user._id,
          remarks: `Approved request by ${req.user.name}`,
        });

        const ProjectMaterial = require('../models/ProjectMaterial');
        let pm = await ProjectMaterial.findOne({ project: request.project, material: request.material });
        if (pm) {
          pm.assignedQuantity += request.quantity;
          await pm.save();
        } else {
          pm = await ProjectMaterial.create({
            project: request.project,
            material: request.material,
            assignedQuantity: request.quantity,
            assignedBy: req.user._id,
          });
        }

        request.status = 'assigned';
        request.assignedAt = new Date();
        await request.save();
      } catch (err) {
        request.status = 'approved';
        await request.save();
        return res.status(400).json({ success: false, message: err.message });
      }
    }

    if (request.requestedBy.toString() !== req.user._id.toString()) {
      notificationService.createNotification({
        user: request.requestedBy,
        type: 'material_assigned',
        title: 'Request Approved',
        message: `Your request for ${request.quantity} ${material?.unit} of ${material?.name} has been approved`,
        entity: 'MaterialRequest',
        entityId: request._id,
      }).catch(() => {});
    }

    await logAction({
      user: req.user._id,
      action: 'material.request_approved',
      entity: 'MaterialRequest',
      entityId: request._id,
      req,
    });

    res.status(200).json({ success: true, message: 'Request approved and material assigned' });
  } catch (error) {
    next(error);
  }
};

exports.rejectRequest = async (req, res, next) => {
  try {
    const { reason } = req.body;
    const request = await MaterialRequest.findById(req.params.id);
    if (!request) return res.status(404).json({ success: false, message: 'Request not found' });
    if (request.status !== 'pending') {
      return res.status(400).json({ success: false, message: 'Already processed' });
    }

    request.status = 'rejected';
    request.rejectionReason = reason || 'Rejected by manager';
    await request.save();

    if (request.requestedBy.toString() !== req.user._id.toString()) {
      notificationService.createNotification({
        user: request.requestedBy,
        type: 'status_change',
        title: 'Request Rejected',
        message: `Your material request has been rejected. Reason: ${request.rejectionReason}`,
        entity: 'MaterialRequest',
        entityId: request._id,
      }).catch(() => {});
    }

    await logAction({
      user: req.user._id,
      action: 'material.request_rejected',
      entity: 'MaterialRequest',
      entityId: request._id,
      newValue: { reason },
      req,
    });

    res.status(200).json({ success: true, message: 'Request rejected' });
  } catch (error) {
    next(error);
  }
};
