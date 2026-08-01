const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/rbac');
const emailService = require('../services/email.service');
const emailConfig = require('../config/email');
const Settings = require('../models/Settings');

router.use(protect);
router.use(authorize('admin'));

const getSetting = async (key, defaultValue = {}) => {
  const doc = await Settings.findOne({ key });
  return doc ? doc.value : defaultValue;
};

const setSetting = async (key, value) => {
  await Settings.findOneAndUpdate({ key }, { value }, { upsert: true, new: true });
};

router.get('/general', async (req, res, next) => {
  try {
    const value = await getSetting('general', {
      companyName: 'ERP Inventory System',
      timezone: 'Asia/Muscat',
      currency: 'OMR',
      dateFormat: 'YYYY-MM-DD',
    });
    res.status(200).json({ success: true, data: value });
  } catch (error) {
    next(error);
  }
});

router.put('/general', async (req, res, next) => {
  try {
    await setSetting('general', req.body);
    res.status(200).json({ success: true, message: 'General settings saved' });
  } catch (error) {
    next(error);
  }
});

router.get('/notifications', async (req, res, next) => {
  try {
    const value = await getSetting('notifications', {
      lowStockAlerts: true,
      projectUpdates: true,
      transactionAlerts: true,
      emailNotifications: false,
    });
    res.status(200).json({ success: true, data: value });
  } catch (error) {
    next(error);
  }
});

router.put('/notifications', async (req, res, next) => {
  try {
    await setSetting('notifications', req.body);
    res.status(200).json({ success: true, message: 'Notification settings saved' });
  } catch (error) {
    next(error);
  }
});

router.get('/email', async (req, res, next) => {
  try {
    const value = await getSetting('email', {});
    emailConfig.set(value);
    res.status(200).json({ success: true, data: value });
  } catch (error) {
    next(error);
  }
});

router.put('/email', async (req, res, next) => {
  try {
    await setSetting('email', req.body);
    emailConfig.set(req.body);
    res.status(200).json({ success: true, message: 'Email settings saved' });
  } catch (error) {
    next(error);
  }
});

router.post('/email/test', async (req, res, next) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ success: false, message: 'Email required' });
    const savedEmailSettings = await getSetting('email', {});
    await emailService.sendTestEmail(email, savedEmailSettings);
    res.status(200).json({ success: true, message: 'Test email sent' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Failed to send' });
  }
});

module.exports = router;
