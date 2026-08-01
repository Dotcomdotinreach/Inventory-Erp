const mongoose = require('mongoose');
const Project = require('../models/Project');
const ProjectMaterial = require('../models/ProjectMaterial');
const Counter = require('../models/Counter');
const inventoryService = require('../services/inventory.service');
const { logAction } = require('../middleware/audit');
const emailConfig = require('../config/email');
const notificationService = require('../services/notification.service');

exports.getProjects = async (req, res, next) => {
  try {
    const { page = 1, limit = 10, search, status, priority } = req.query;

    const query = { isDeleted: false };
    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      query.$or = [
        { name: { $regex: escaped, $options: 'i' } },
        { projectId: { $regex: escaped, $options: 'i' } },
        { clientName: { $regex: escaped, $options: 'i' } },
      ];
    }
    if (status) query.status = status;
    if (priority) query.priority = priority;

    if (req.user.role !== 'admin' && req.user.role !== 'viewer') {
      if (req.user.scope === 'global') {
        // Global scope users see all projects
      } else if (req.user.scope === 'company' && req.user.role === 'inventory_manager') {
        // Company inventory manager sees all projects (for stock overview)
      } else {
        // Project-specific scope: only assigned projects
        query.$or = [
          { projectManager: req.user._id },
          { 'assignedTeam.user': req.user._id },
        ];
      }
    }

    const total = await Project.countDocuments(query);
    const projects = await Project.find(query)
      .populate('projectManager', 'name userId')
      .populate('assignedTeam.user', 'name userId role')
      .populate('supplier', 'supplierName supplierId contactPerson email phone materials')      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    res.status(200).json({
      success: true,
      data: projects,
      pagination: { total, page: Number(page), limit: Number(limit), pages: Math.ceil(total / limit) },
    });
  } catch (error) {
    next(error);
  }
};

exports.getProject = async (req, res, next) => {
  try {
    const project = await Project.findOne({ _id: req.params.id, isDeleted: false })
      .populate('projectManager', 'name userId email')
      .populate('assignedTeam.user', 'name userId email role')
      .populate('supplier', 'supplierName supplierId contactPerson email phone materials');

    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }

    const materials = await ProjectMaterial.find({ project: project._id })
      .populate('material', 'name materialCode unit')
      .populate('assignedBy', 'name userId');

    res.status(200).json({ success: true, data: { project, materials } });
  } catch (error) {
    next(error);
  }
};

exports.createProject = async (req, res, next) => {
  try {
    const {
      name, clientName, clientAddress, vatNumber, crNumber, vendorCode, supplier,
      siteName, siteAddress, city, state, country,
      projectManager, assignedTeam, status, priority, startDate,
      expectedCompletionDate, description, notes,
    } = req.body;

    const projectId = await Counter.getNextSequence('PRJ');

    let finalProjectManager = projectManager;
    if (assignedTeam && assignedTeam.length > 0) {
      const pmEntry = assignedTeam.find((t) => t.role === 'project_manager');
      if (pmEntry) finalProjectManager = pmEntry.user;
      else if (projectManager) finalProjectManager = projectManager;
    }

    const project = await Project.create({
      projectId,
      name,
      clientName,
      clientAddress,
      vatNumber,
      crNumber,
      vendorCode,
      supplier: supplier || [],
      siteName,
      siteAddress,
      city,
      state,
      country,
      projectManager: finalProjectManager,
      assignedTeam: assignedTeam || [],
      status,
      priority,
      startDate,
      expectedCompletionDate,
      description,
      notes,
    });

    await logAction({
      user: req.user._id,
      action: 'project.created',
      entity: 'Project',
      entityId: project._id,
      newValue: project.toJSON(),
      req,
    });

    res.status(201).json({ success: true, data: project });
  } catch (error) {
    next(error);
  }
};

exports.updateProject = async (req, res, next) => {
  try {
    const project = await Project.findOne({ _id: req.params.id, isDeleted: false });
    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }

    const previousValue = project.toJSON();

    const allowedUpdates = [
      'name', 'clientName', 'clientAddress', 'vatNumber', 'crNumber', 'vendorCode', 'supplier',
      'siteName', 'siteAddress', 'city', 'state', 'country',
      'location', 'description', 'status', 'priority',
      'startDate', 'endDate', 'expectedCompletionDate', 'actualCompletionDate',
      'estimatedEndDate', 'totalMaterials',
      'installationChecklist', 'assignedTeam', 'documents', 'remarks', 'notes',
    ];
    const updates = {};
    for (const key of allowedUpdates) {
      if (req.body[key] !== undefined) {
        updates[key] = req.body[key];
      }
    }

    if (updates.assignedTeam) {
      const pmEntry = updates.assignedTeam.find((t) => t.role === 'project_manager');
      if (pmEntry) updates.projectManager = pmEntry.user;
    }

    Object.keys(updates).forEach((key) => {
      project[key] = updates[key];
    });

    await project.save();

    await logAction({
      user: req.user._id,
      action: 'project.updated',
      entity: 'Project',
      entityId: project._id,
      previousValue,
      newValue: project.toJSON(),
      req,
    });

    if (updates.status && previousValue.status !== updates.status) {
      const emailService = require('../services/email.service');
      emailService.sendStatusChange(project, previousValue.status, updates.status, req.user, emailConfig.get()).catch(() => {});
      if (project.projectManager && project.projectManager.toString() !== req.user._id.toString()) {
        notificationService.createStatusChangeNotification(project, previousValue.status, updates.status, req.user, project.projectManager).catch(() => {});
      }
    }

    res.status(200).json({ success: true, data: project });
  } catch (error) {
    next(error);
  }
};

exports.deleteProject = async (req, res, next) => {
  try {
    const project = await Project.findOne({ _id: req.params.id, isDeleted: false });
    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }

    project.isDeleted = true;
    await project.save({ validateBeforeSave: false });

    await logAction({
      user: req.user._id,
      action: 'project.deleted',
      entity: 'Project',
      entityId: project._id,
      req,
    });

    res.status(200).json({ success: true, message: 'Project deleted' });
  } catch (error) {
    next(error);
  }
};

exports.assignMaterial = async (req, res, next) => {
  try {
    const { projectId, materialId, quantity, checklistNumber, issueVoucherNumber, receivedBy, remarks } = req.body;

    const project = await Project.findOne({ _id: projectId, isDeleted: false });
    if (!project) throw new Error('Project not found');

    const transaction = await inventoryService.createTransaction({
      type: 'assign',
      materialId,
      quantity,
      source: 'inventory',
      destination: projectId,
      projectId,
      referenceNumber: issueVoucherNumber || checklistNumber,
      user: req.user._id,
      receivedBy: receivedBy || req.user._id,
      remarks: remarks || `Assigned to ${project.name}`,
    });

    let projectMaterial = await ProjectMaterial.findOne({ project: projectId, material: materialId });
    if (projectMaterial) {
      projectMaterial.assignedQuantity += quantity;
      projectMaterial.receivedBy = receivedBy || req.user._id;
      await projectMaterial.save();
    } else {
      projectMaterial = await ProjectMaterial.create({
        project: projectId,
        material: materialId,
        assignedQuantity: quantity,
        checklistNumber,
        issueVoucherNumber,
        assignedBy: req.user._id,
        receivedBy: receivedBy || req.user._id,
      });
    }

    await logAction({
      user: req.user._id,
      action: 'material.assigned',
      entity: 'Material',
      entityId: materialId,
      newValue: { projectId, quantity, checklistNumber, issueVoucherNumber },
      req,
    });

    const Material = require('../models/Material');
    const emailService = require('../services/email.service');
    const material = await Material.findById(materialId);
    if (material && project.projectManager) {
      const pm = await require('../models/User').findById(project.projectManager);
      if (pm && pm.email) {
        emailService.sendMaterialAssigned(project, material, quantity, req.user, pm.email, emailConfig.get()).catch(() => {});
        if (pm._id.toString() !== req.user._id.toString()) {
          notificationService.createMaterialAssignedNotification(project, material, quantity, req.user, pm._id).catch(() => {});
        }
      }
    }

    res.status(201).json({ success: true, data: transaction });
  } catch (error) {
    next(error);
  }
};

exports.getProjectMaterials = async (req, res, next) => {
  try {
    const materials = await ProjectMaterial.find({ project: req.params.id })
      .populate('material', 'name materialCode unit category')
      .populate('assignedBy', 'name userId')
      .populate('receivedBy', 'name userId')
      .sort({ assignmentDate: -1 });

    res.status(200).json({ success: true, data: materials });
  } catch (error) {
    next(error);
  }
};

exports.getProjectDashboard = async (req, res, next) => {
  try {
    const project = await Project.findOne({ _id: req.params.id, isDeleted: false })
      .populate('projectManager', 'name userId')
      .populate('assignedTeam.user', 'name userId role')
      .populate('supplier', 'supplierName supplierId contactPerson email phone materials');

    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }

    const materials = await ProjectMaterial.find({ project: project._id })
      .populate('material', 'name materialCode unit');

    const summary = materials.reduce(
      (acc, pm) => ({
        totalAssigned: acc.totalAssigned + pm.assignedQuantity,
        totalInstalled: acc.totalInstalled + pm.installedQuantity,
        totalReturned: acc.totalReturned + pm.returnedQuantity,
        totalTransferred: acc.totalTransferred + pm.transferredOutQuantity,
      }),
      { totalAssigned: 0, totalInstalled: 0, totalReturned: 0, totalTransferred: 0 }
    );

    res.status(200).json({
      success: true,
      data: {
        project,
        materialSummary: summary,
        materials,
      },
    });
  } catch (error) {
    next(error);
  }
};

exports.getProjectTimeline = async (req, res, next) => {
  try {
    const Transaction = require('../models/Transaction');
    const transactions = await Transaction.find({ projectId: req.params.id, isDeleted: false })
      .populate('material', 'name materialCode unit')
      .populate('user', 'name userId')
      .populate('receivedBy', 'name userId')
      .sort({ date: -1 });

    res.status(200).json({ success: true, data: transactions });
  } catch (error) {
    next(error);
  }
};

exports.getPendingApprovals = async (req, res, next) => {
  try {
    const pending = await ProjectMaterial.find({ approvalStatus: 'pending' })
      .populate('project', 'name projectId')
      .populate('material', 'name materialCode unit')
      .populate('assignedBy', 'name userId')
      .sort({ createdAt: -1 });

    res.status(200).json({ success: true, data: pending });
  } catch (error) {
    next(error);
  }
};

exports.approveAssignment = async (req, res, next) => {
  try {
    const pm = await ProjectMaterial.findById(req.params.id);
    if (!pm) return res.status(404).json({ success: false, message: 'Assignment not found' });
    if (pm.approvalStatus !== 'pending') {
      return res.status(400).json({ success: false, message: 'Already processed' });
    }

    pm.approvalStatus = 'approved';
    pm.approvedBy = req.user._id;
    pm.approvedAt = new Date();
    await pm.save();

    await logAction({
      user: req.user._id,
      action: 'material.assignment_approved',
      entity: 'ProjectMaterial',
      entityId: pm._id,
      newValue: { approvedBy: req.user.name },
      req,
    });

    res.status(200).json({ success: true, message: 'Assignment approved' });
  } catch (error) {
    next(error);
  }
};

exports.rejectAssignment = async (req, res, next) => {
  try {
    const { reason } = req.body;
    const pm = await ProjectMaterial.findById(req.params.id);
    if (!pm) return res.status(404).json({ success: false, message: 'Assignment not found' });
    if (pm.approvalStatus !== 'pending') {
      return res.status(400).json({ success: false, message: 'Already processed' });
    }

    pm.approvalStatus = 'rejected';
    pm.rejectionReason = reason || 'Rejected by manager';
    await pm.save();

    await logAction({
      user: req.user._id,
      action: 'material.assignment_rejected',
      entity: 'ProjectMaterial',
      entityId: pm._id,
      newValue: { rejectedBy: req.user.name, reason },
      req,
    });

    res.status(200).json({ success: true, message: 'Assignment rejected' });
  } catch (error) {
    next(error);
  }
};
