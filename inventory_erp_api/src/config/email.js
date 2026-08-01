let emailConfig = {};

const loadFromDB = async () => {
  try {
    const Settings = require('../models/Settings');
    const doc = await Settings.findOne({ key: 'email' });
    if (doc) emailConfig = { ...doc.value };
  } catch {
    // Settings model may not be available during initial setup
  }
};

module.exports = {
  get: () => emailConfig,
  set: (config) => { emailConfig = { ...config }; },
  loadFromDB,
};
