const Installation = require('../models/Installation');
const ProjectMaterial = require('../models/ProjectMaterial');
const inventoryService = require('../services/inventory.service');
const { logAction } = require('../middleware/audit');

exports.recordInstallation = async (req, res, next) => {
  try {
    const { projectMaterialId, installationDate, installedQuantity, checklistNumber, installedBy, remarks } = req.body;

    const pm = await ProjectMaterial.findById(projectMaterialId);
    if (!pm) throw new Error('Project material not found');

    if (pm.assignedQuantity - pm.installedQuantity - pm.returnedQuantity - pm.transferredOutQuantity < installedQuantity) {
      throw new Error('Insufficient assigned quantity for installation');
    }

    await inventoryService.createTransaction({
      type: 'install',
      materialId: pm.material,
      quantity: installedQuantity,
      source: pm.project.toString(),
      destination: 'installed',
      projectId: pm.project,
      referenceNumber: checklistNumber,
      user: req.user._id,
      receivedBy: installedBy || req.user._id,
      remarks: remarks || `Installed ${installedQuantity} units`,
    });

    pm.installedQuantity += installedQuantity;
    if (pm.assignedQuantity - pm.installedQuantity - pm.returnedQuantity - pm.transferredOutQuantity <= 0) {
      pm.status = 'fully_installed';
    }
    await pm.save();

    const installation = await Installation.create({
      projectMaterial: projectMaterialId,
      project: pm.project,
      material: pm.material,
      installationDate: installationDate || new Date(),
      installedQuantity,
      installedBy: installedBy || req.user._id,
      checklistNumber,
      remarks,
    });

    await logAction({
      user: req.user._id,
      action: 'material.installed',
      entity: 'Material',
      entityId: pm.material,
      newValue: { projectMaterialId, installedQuantity, checklistNumber },
      req,
    });

    res.status(201).json({ success: true, data: installation });
  } catch (error) {
    next(error);
  }
};

exports.getInstallations = async (req, res, next) => {
  try {
    const { projectId } = req.query;
    const query = {};
    if (projectId) query.project = projectId;

    const installations = await Installation.find(query)
      .populate('material', 'name materialCode unit')
      .populate('project', 'name projectId')
      .populate('installedBy', 'name userId')
      .sort({ installationDate: -1 });

    res.status(200).json({ success: true, data: installations });
  } catch (error) {
    next(error);
  }
};
