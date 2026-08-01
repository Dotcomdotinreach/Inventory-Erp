const Material = require('../models/Material');
const Transaction = require('../models/Transaction');
const Counter = require('../models/Counter');

exports.createTransaction = async ({ type, materialId, quantity, source, destination, projectId, referenceNumber, user, receivedBy, remarks, returnReason, adjustmentType, adjustmentReason }) => {
  const material = await Material.findById(materialId);
  if (!material) throw new Error('Material not found');

  const now = new Date();
  const time = now.toTimeString().split(' ')[0];

  switch (type) {
    case 'receive':
      material.totalReceived += quantity;
      material.availableQuantity += quantity;
      break;

    case 'assign':
      if (material.availableQuantity < quantity) {
        throw new Error(`Insufficient stock. Available: ${material.availableQuantity}, Requested: ${quantity}`);
      }
      material.availableQuantity -= quantity;
      material.assignedQuantity += quantity;
      break;

    case 'install':
      if (material.assignedQuantity < quantity) {
        throw new Error(`Cannot install more than assigned. Assigned: ${material.assignedQuantity}, Requested: ${quantity}`);
      }
      material.assignedQuantity -= quantity;
      material.installedQuantity += quantity;
      break;

    case 'return':
      material.assignedQuantity -= quantity;
      material.returnedQuantity += quantity;
      material.availableQuantity += quantity;
      break;

    case 'adjustment':
      if (adjustmentType === 'decrease') {
        if (material.availableQuantity < quantity) {
          throw new Error(`Insufficient stock for adjustment. Available: ${material.availableQuantity}, Requested: ${quantity}`);
        }
        material.availableQuantity -= quantity;
      } else {
        material.availableQuantity += quantity;
      }
      break;

    default:
      throw new Error(`Invalid transaction type: ${type}`);
  }

  material.markModified('availableQuantity');
  material.markModified('assignedQuantity');
  material.markModified('installedQuantity');
  material.markModified('returnedQuantity');
  await material.save();

  const transactionId = await Counter.getNextSequence('TXN');

  const [transaction] = await Transaction.create([{
    transactionId,
    type,
    material: materialId,
    quantity,
    source,
    destination,
    projectId,
    referenceNumber,
    user,
    receivedBy: receivedBy || user,
    remarks,
    date: now,
    time,
    returnReason,
    adjustmentType,
    adjustmentReason,
  }]);

  return transaction;
};

exports.rebuildStock = async (materialId) => {
  const transactions = await Transaction.find({ material: materialId, isDeleted: false }).sort({ createdAt: 1 });

  const material = await Material.findById(materialId);
  if (!material) throw new Error('Material not found');

  material.totalReceived = 0;
  material.availableQuantity = 0;
  material.assignedQuantity = 0;
  material.installedQuantity = 0;
  material.returnedQuantity = 0;
  material.damagedQuantity = 0;
  material.lostQuantity = 0;

  for (const txn of transactions) {
    switch (txn.type) {
      case 'receive':
        material.totalReceived += txn.quantity;
        material.availableQuantity += txn.quantity;
        break;
      case 'assign':
        material.availableQuantity -= txn.quantity;
        material.assignedQuantity += txn.quantity;
        break;
      case 'install':
        material.assignedQuantity -= txn.quantity;
        material.installedQuantity += txn.quantity;
        break;
      case 'return':
        material.assignedQuantity -= txn.quantity;
        material.returnedQuantity += txn.quantity;
        material.availableQuantity += txn.quantity;
        break;
      case 'adjustment':
        material.availableQuantity += txn.quantity;
        break;
    }
  }

  await material.save();
  return material;
};
