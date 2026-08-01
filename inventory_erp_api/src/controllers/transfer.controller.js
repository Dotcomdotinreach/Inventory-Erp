const Transfer = require('../models/Transfer');
const ProjectMaterial = require('../models/ProjectMaterial');
const Counter = require('../models/Counter');
const Transaction = require('../models/Transaction');
const { logAction } = require('../middleware/audit');

exports.recordTransfer = async (req, res, next) => {
  try {
    const { sourceProjectId, destinationProjectId, materialId, quantity, transferDate, transferredBy, receivedBy, remarks } = req.body;

    const sourcePm = await ProjectMaterial.findOne({
      project: sourceProjectId,
      material: materialId,
    });

    if (!sourcePm) throw new Error('Material not found in source project');

    const remaining = sourcePm.assignedQuantity - sourcePm.installedQuantity - sourcePm.returnedQuantity - sourcePm.transferredOutQuantity;
    if (remaining < quantity) {
      throw new Error(`Insufficient quantity at source. Available: ${remaining}, Requested: ${quantity}`);
    }

    const now = new Date();
    const time = now.toTimeString().split(' ')[0];

    const txnId = await Counter.getNextSequence('TXN');
    await Transaction.create({
      transactionId: txnId,
      type: 'transfer',
      material: materialId,
      quantity,
      source: sourceProjectId,
      destination: destinationProjectId,
      projectId: sourceProjectId,
      user: req.user._id,
      remarks: remarks || `Transfer from project to project`,
      date: now,
      time,
    });

    sourcePm.transferredOutQuantity += quantity;
    if (sourcePm.assignedQuantity - sourcePm.installedQuantity - sourcePm.returnedQuantity - sourcePm.transferredOutQuantity <= 0) {
      sourcePm.status = 'transferred';
    }
    await sourcePm.save();

    let destPm = await ProjectMaterial.findOne({
      project: destinationProjectId,
      material: materialId,
    });

    if (destPm) {
      destPm.assignedQuantity += quantity;
      await destPm.save();
    } else {
      destPm = await ProjectMaterial.create({
        project: destinationProjectId,
        material: materialId,
        assignedQuantity: quantity,
        assignedBy: req.user._id,
        receivedBy: receivedBy || req.user._id,
      });
    }

    const transfer = await Transfer.create({
      sourceProject: sourceProjectId,
      destinationProject: destinationProjectId,
      material: materialId,
      quantity,
      transferDate: transferDate || now,
      approvedBy: req.user._id,
      transferredBy: transferredBy || req.user._id,
      receivedBy: receivedBy || req.user._id,
      remarks,
    });

    await logAction({
      user: req.user._id,
      action: 'material.transferred',
      entity: 'Material',
      entityId: materialId,
      newValue: { sourceProjectId, destinationProjectId, quantity },
      req,
    });

    res.status(201).json({ success: true, data: transfer });
  } catch (error) {
    next(error);
  }
};

exports.getTransfers = async (req, res, next) => {
  try {
    const { projectId } = req.query;
    const query = {};
    if (projectId) {
      query.$or = [{ sourceProject: projectId }, { destinationProject: projectId }];
    }

    const transfers = await Transfer.find(query)
      .populate('material', 'name materialCode unit')
      .populate('sourceProject', 'name projectId')
      .populate('destinationProject', 'name projectId')
      .populate('approvedBy', 'name userId')
      .populate('transferredBy', 'name userId')
      .sort({ transferDate: -1 });

    res.status(200).json({ success: true, data: transfers });
  } catch (error) {
    next(error);
  }
};
