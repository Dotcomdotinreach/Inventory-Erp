const AuditLog = require('../models/AuditLog');

const logAction = async ({ user, action, entity, entityId, previousValue, newValue, req }) => {
  try {
    await AuditLog.create({
      user,
      action,
      entity,
      entityId,
      previousValue,
      newValue,
      ipAddress: req ? req.ip : undefined,
    });
  } catch (error) {
    console.error('Audit log error:', error.message);
  }
};

module.exports = { logAction };
