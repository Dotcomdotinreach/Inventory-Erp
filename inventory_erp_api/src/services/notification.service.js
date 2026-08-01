const Notification = require('../models/Notification');

exports.createNotification = async ({ user, type, title, message, entity, entityId }) => {
  try {
    await Notification.create({ user, type, title, message, entity, entityId });
  } catch (error) {
    console.error('Notification error:', error.message);
  }
};

exports.createLowStockNotification = async (material, adminIds) => {
  for (const userId of adminIds) {
    await this.createNotification({
      user: userId,
      type: 'low_stock',
      title: 'Low Stock Alert',
      message: `${material.name} (${material.materialCode}) is below minimum stock. Available: ${material.availableQuantity} ${material.unit}`,
      entity: 'Material',
      entityId: material._id,
    });
  }
};

exports.createMaterialAssignedNotification = async (project, material, quantity, assignedBy, recipientId) => {
  await this.createNotification({
    user: recipientId,
    type: 'material_assigned',
    title: 'Material Assigned',
    message: `${quantity} ${material.unit} of ${material.name} assigned to ${project.name} by ${assignedBy.name}`,
    entity: 'Project',
    entityId: project._id,
  });
};

exports.createStatusChangeNotification = async (project, oldStatus, newStatus, changedBy, recipientId) => {
  await this.createNotification({
    user: recipientId,
    type: 'status_change',
    title: 'Project Status Updated',
    message: `${project.name} status changed from ${oldStatus} to ${newStatus} by ${changedBy.name}`,
    entity: 'Project',
    entityId: project._id,
  });
};
