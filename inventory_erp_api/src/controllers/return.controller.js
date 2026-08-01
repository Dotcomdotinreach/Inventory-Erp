const Return = require('../models/Return');
const ProjectMaterial = require('../models/ProjectMaterial');
const inventoryService = require('../services/inventory.service');
const { logAction } = require('../middleware/audit');

exports.recordReturn = async (req, res, next) => {
  try {
    const { projectMaterialId, returnDate, quantity, returnReason, returnedBy, receivedBy, remarks } = req.body;

    const pm = await ProjectMaterial.findById(projectMaterialId);
    if (!pm) throw new Error('Project material not found');

    const remaining = pm.assignedQuantity - pm.installedQuantity - pm.returnedQuantity - pm.transferredOutQuantity;
    if (remaining < quantity) {
      throw new Error(`Insufficient quantity on site. Available: ${remaining}, Requested: ${quantity}`);
    }

    await inventoryService.createTransaction({
      type: 'return',
      materialId: pm.material,
      quantity,
      source: pm.project.toString(),
      destination: 'inventory',
      projectId: pm.project,
      user: req.user._id,
      receivedBy: receivedBy || req.user._id,
      remarks: remarks || `Returned ${quantity} units`,
      returnReason,
    });

    pm.returnedQuantity += quantity;
    if (pm.assignedQuantity - pm.installedQuantity - pm.returnedQuantity - pm.transferredOutQuantity <= 0) {
      pm.status = 'returned';
    }
    await pm.save();

    const returnRecord = await Return.create({
      projectMaterial: projectMaterialId,
      project: pm.project,
      material: pm.material,
      returnDate: returnDate || new Date(),
      quantity,
      returnedBy: returnedBy || req.user._id,
      receivedBy: receivedBy || req.user._id,
      returnReason,
      remarks,
    });

    await logAction({
      user: req.user._id,
      action: 'material.returned',
      entity: 'Material',
      entityId: pm.material,
      newValue: { projectMaterialId, quantity, returnReason },
      req,
    });

    res.status(201).json({ success: true, data: returnRecord });
  } catch (error) {
    next(error);
  }
};

exports.getReturns = async (req, res, next) => {
  try {
    const { projectId } = req.query;
    const query = {};
    if (projectId) query.project = projectId;

    const returns = await Return.find(query)
      .populate('material', 'name materialCode unit')
      .populate('project', 'name projectId')
      .populate('returnedBy', 'name userId')
      .sort({ returnDate: -1 });

    res.status(200).json({ success: true, data: returns });
  } catch (error) {
    next(error);
  }
};
