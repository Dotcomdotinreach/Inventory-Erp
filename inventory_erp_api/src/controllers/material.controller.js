const Material = require('../models/Material');
const Transaction = require('../models/Transaction');
const Counter = require('../models/Counter');
const inventoryService = require('../services/inventory.service');
const { logAction } = require('../middleware/audit');
const emailConfig = require('../config/email');
const notificationService = require('../services/notification.service');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

exports.getMaterials = async (req, res, next) => {
  try {
    const { page = 1, limit = 10, search, category, status } = req.query;

    const query = { isDeleted: false };
    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      query.$or = [
        { name: { $regex: escaped, $options: 'i' } },
        { materialCode: { $regex: escaped, $options: 'i' } },
        { category: { $regex: escaped, $options: 'i' } },
      ];
    }
    if (category) query.category = category;
    if (status) query.status = status;

    const total = await Material.countDocuments(query);
    const materials = await Material.find(query)
      .populate('supplier', 'supplierId supplierName')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    res.status(200).json({
      success: true,
      data: materials,
      pagination: { total, page: Number(page), limit: Number(limit), pages: Math.ceil(total / limit) },
    });
  } catch (error) {
    next(error);
  }
};

exports.getMaterial = async (req, res, next) => {
  try {
    const material = await Material.findOne({ _id: req.params.id, isDeleted: false });
    if (!material) {
      return res.status(404).json({ success: false, message: 'Material not found' });
    }
    res.status(200).json({ success: true, data: material });
  } catch (error) {
    next(error);
  }
};

exports.createMaterial = async (req, res, next) => {
  try {
    const { name, category, subcategory, unit, description, manufacturer, brand, minimumStock, supplierId, supplierName } = req.body;

    const materialCode = await Counter.getNextSequence('MAT');
    const material = await Material.create({
      materialCode,
      name,
      category,
      subcategory,
      unit,
      description,
      manufacturer,
      brand,
      minimumStock,
      supplierId,
      supplierName,
    });

    await logAction({
      user: req.user._id,
      action: 'material.created',
      entity: 'Material',
      entityId: material._id,
      newValue: material.toJSON(),
      req,
    });

    res.status(201).json({ success: true, data: material });
  } catch (error) {
    next(error);
  }
};

exports.updateMaterial = async (req, res, next) => {
  try {
    const material = await Material.findOne({ _id: req.params.id, isDeleted: false });
    if (!material) {
      return res.status(404).json({ success: false, message: 'Material not found' });
    }

    const previousValue = material.toJSON();
    const { name, category, subcategory, unit, description, manufacturer, brand, minimumStock, status } = req.body;

    if (name) material.name = name;
    if (category) material.category = category;
    if (subcategory !== undefined) material.subcategory = subcategory;
    if (unit) material.unit = unit;
    if (description !== undefined) material.description = description;
    if (manufacturer !== undefined) material.manufacturer = manufacturer;
    if (brand !== undefined) material.brand = brand;
    if (minimumStock !== undefined) material.minimumStock = minimumStock;
    if (status) material.status = status;

    await material.save();

    await logAction({
      user: req.user._id,
      action: 'material.updated',
      entity: 'Material',
      entityId: material._id,
      previousValue,
      newValue: material.toJSON(),
      req,
    });

    res.status(200).json({ success: true, data: material });
  } catch (error) {
    next(error);
  }
};

exports.deleteMaterial = async (req, res, next) => {
  try {
    const material = await Material.findOne({ _id: req.params.id, isDeleted: false });
    if (!material) {
      return res.status(404).json({ success: false, message: 'Material not found' });
    }

    material.isDeleted = true;
    await material.save({ validateBeforeSave: false });

    await logAction({
      user: req.user._id,
      action: 'material.deleted',
      entity: 'Material',
      entityId: material._id,
      req,
    });

    res.status(200).json({ success: true, message: 'Material deleted' });
  } catch (error) {
    next(error);
  }
};

exports.receiveMaterial = async (req, res, next) => {
  try {
    const { materialId, quantity, supplier, purchaseOrder, invoiceNumber, receivedDate, receivedBy, remarks } = req.body;

    const transaction = await inventoryService.createTransaction({
      type: 'receive',
      materialId,
      quantity,
      source: supplier || 'External',
      destination: 'inventory',
      referenceNumber: purchaseOrder || invoiceNumber,
      user: req.user._id,
      receivedBy: receivedBy || req.user._id,
      remarks: remarks || `Received ${quantity} units`,
    });

    const material = await Material.findById(materialId);
    if (material && material.availableQuantity < material.minimumStock) {
      const emailService = require('../services/email.service');
      const User = require('../models/User');
      const admins = await User.find({ role: { $in: ['admin', 'inventory_manager'] }, isActive: true });
      emailService.sendLowStockAlert(material, admins.map(a => a.email), emailConfig.get()).catch(() => {});
      notificationService.createLowStockNotification(material, admins.map(a => a._id)).catch(() => {});
    }

    await logAction({
      user: req.user._id,
      action: 'material.received',
      entity: 'Material',
      entityId: materialId,
      newValue: { quantity, supplier, purchaseOrder, invoiceNumber },
      req,
    });

    res.status(201).json({ success: true, data: transaction });
  } catch (error) {
    next(error);
  }
};

exports.adjustStock = async (req, res, next) => {
  try {
    const { materialId, quantity, adjustmentType, reason } = req.body;
    if (!materialId || !quantity || !adjustmentType || !reason) {
      return res.status(400).json({ success: false, message: 'materialId, quantity, adjustmentType, and reason are required' });
    }

    const transaction = await inventoryService.createTransaction({
      type: 'adjustment',
      materialId,
      quantity,
      source: 'adjustment',
      destination: adjustmentType === 'increase' ? 'inventory' : 'removed',
      user: req.user._id,
      remarks: reason,
      adjustmentType,
      adjustmentReason: reason,
    });

    await logAction({
      user: req.user._id,
      action: 'material.adjusted',
      entity: 'Material',
      entityId: materialId,
      newValue: { quantity, adjustmentType, reason },
      req,
    });

    res.status(201).json({ success: true, data: transaction });
  } catch (error) {
    next(error);
  }
};

exports.getMaterialHistory = async (req, res, next) => {
  try {
    const transactions = await Transaction.find({ material: req.params.id, isDeleted: false })
      .populate('user', 'name userId')
      .populate('receivedBy', 'name userId')
      .populate('projectId', 'name projectId')
      .sort({ createdAt: -1 });

    res.status(200).json({ success: true, data: transactions });
  } catch (error) {
    next(error);
  }
};

exports.getLowStockMaterials = async (req, res, next) => {
  try {
    const materials = await Material.find({
      isDeleted: false,
      status: 'active',
      $expr: { $lte: ['$availableQuantity', '$minimumStock'] },
    }).sort({ availableQuantity: 1 });

    res.status(200).json({ success: true, data: materials });
  } catch (error) {
    next(error);
  }
};

exports.checkReorderAlerts = async (req, res, next) => {
  try {
    const MaterialRequest = require('../models/MaterialRequest');

    const lowStockMaterials = await Material.find({
      isDeleted: false,
      status: 'active',
      minimumStock: { $gt: 0 },
      $expr: { $lte: ['$availableQuantity', '$minimumStock'] },
    }).sort({ availableQuantity: 1 });

    const alerts = [];
    for (const m of lowStockMaterials) {
      const shortage = m.minimumStock - m.availableQuantity;
      const reorderQty = Math.max(shortage, m.minimumStock);

      const existingPending = await MaterialRequest.findOne({
        material: m._id,
        status: 'pending',
        isDeleted: false,
      });

      alerts.push({
        material: { _id: m._id, name: m.name, materialCode: m.materialCode, unit: m.unit, category: m.category },
        available: m.availableQuantity,
        minimum: m.minimumStock,
        shortage,
        reorderQuantity: reorderQty,
        hasPendingRequest: !!existingPending,
        pendingRequestId: existingPending?._id,
      });
    }

    res.status(200).json({ success: true, data: alerts });
  } catch (error) {
    next(error);
  }
};

exports.generateReorderRequests = async (req, res, next) => {
  try {
    const MaterialRequest = require('../models/MaterialRequest');

    const lowStockMaterials = await Material.find({
      isDeleted: false,
      status: 'active',
      minimumStock: { $gt: 0 },
      $expr: { $lte: ['$availableQuantity', '$minimumStock'] },
    }).sort({ availableQuantity: 1 });

    let created = 0;
    let skipped = 0;
    const createdRequests = [];

    for (const m of lowStockMaterials) {
      const existingPending = await MaterialRequest.findOne({
        material: m._id,
        status: 'pending',
        isDeleted: false,
      });

      if (existingPending) {
        skipped++;
        continue;
      }

      const shortage = m.minimumStock - m.availableQuantity;
      const reorderQty = Math.max(shortage, m.minimumStock);

      const request = await MaterialRequest.create({
        material: m._id,
        quantity: reorderQty,
        requestedBy: req.user._id,
        purpose: `Auto-reorder: Stock below minimum (${m.availableQuantity}/${m.minimumStock} ${m.unit})`,
        urgency: m.availableQuantity === 0 ? 'high' : 'medium',
      });

      createdRequests.push({ _id: request._id, material: m.name, quantity: reorderQty });
      created++;
    }

    res.status(200).json({
      success: true,
      message: `Created ${created} reorder request(s), skipped ${skipped} (already pending)`,
      data: { created, skipped, requests: createdRequests },
    });
  } catch (error) {
    next(error);
  }
};

exports.getCategories = async (req, res, next) => {
  try {
    const categories = await Material.distinct('category', { isDeleted: false });
    res.status(200).json({ success: true, data: categories });
  } catch (error) {
    next(error);
  }
};

exports.bulkDeleteMaterials = async (req, res, next) => {
  try {
    const { ids } = req.body;
    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ success: false, message: 'No materials selected' });
    }
    await Material.updateMany({ _id: { $in: ids } }, { isDeleted: true });
    await logAction({
      user: req.user._id,
      action: 'material.bulk_deleted',
      entity: 'Material',
      newValue: { count: ids.length },
      req,
    });
    res.status(200).json({ success: true, message: `${ids.length} materials deleted` });
  } catch (error) {
    next(error);
  }
};

const imageStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(__dirname, '..', '..', 'uploads', 'materials');
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1E9)}`;
    cb(null, `material-${uniqueSuffix}${path.extname(file.originalname)}`);
  },
});

exports.uploadImage = multer({
  storage: imageStorage,
  fileFilter: (req, file, cb) => {
    const allowed = ['.jpg', '.jpeg', '.png', '.webp'];
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, allowed.includes(ext));
  },
  limits: { fileSize: 5 * 1024 * 1024 },
}).single('image');

exports.uploadMaterialImage = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No image uploaded' });
    }
    const material = await Material.findOne({ _id: req.params.id, isDeleted: false });
    if (!material) {
      fs.unlinkSync(req.file.path);
      return res.status(404).json({ success: false, message: 'Material not found' });
    }
    if (material.image) {
      const oldPath = path.join(__dirname, '..', '..', material.image);
      if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
    }
    const backendRoot = path.join(__dirname, '..', '..');
    material.image = path.relative(backendRoot, req.file.path).replace(/\\/g, '/');
    await material.save();
    res.status(200).json({ success: true, data: material });
  } catch (error) {
    next(error);
  }
};

exports.removeMaterialImage = async (req, res, next) => {
  try {
    const material = await Material.findOne({ _id: req.params.id, isDeleted: false });
    if (!material) {
      return res.status(404).json({ success: false, message: 'Material not found' });
    }
    if (material.image) {
      const imgPath = path.join(__dirname, '..', '..', material.image);
      if (fs.existsSync(imgPath)) fs.unlinkSync(imgPath);
    }
    material.image = undefined;
    await material.save();
    res.status(200).json({ success: true, data: material });
  } catch (error) {
    next(error);
  }
};

exports.getMaterialQR = async (req, res, next) => {
  try {
    const QRCode = require('qrcode');
    const material = await Material.findOne({ _id: req.params.id, isDeleted: false });
    if (!material) {
      return res.status(404).json({ success: false, message: 'Material not found' });
    }
    const qrData = JSON.stringify({
      code: material.materialCode,
      name: material.name,
      category: material.category,
      unit: material.unit,
    });
    const qrImage = await QRCode.toDataURL(qrData, { width: 300, margin: 2 });
    res.status(200).json({ success: true, data: { qr: qrImage, material: { code: material.materialCode, name: material.name } } });
  } catch (error) {
    next(error);
  }
};

exports.getMaterialBarcode = async (req, res, next) => {
  try {
    const material = await Material.findOne({ _id: req.params.id, isDeleted: false });
    if (!material) {
      return res.status(404).json({ success: false, message: 'Material not found' });
    }
    const code = material.materialCode;
    const bars = generateBarcode(code);
    res.status(200).json({ success: true, data: { barcode: bars, material: { code: material.materialCode, name: material.name } } });
  } catch (error) {
    next(error);
  }
};

function generateBarcode(code) {
  const CHAR_MAP = {
    '0': '|||___|_|', '1': '_||__|_|', '2': '|_||__|_|', '3': '|||___|_|',
    '4': '_|_|__|_|', '5': '|_|__|__|', '6': '|||__|__|', '7': '_||_|__|',
    '8': '|_||__|_|', '9': '|||_|__|_',
  };
  let bars = '';
  for (const ch of code) {
    bars += CHAR_MAP[ch] || '___|__|_|';
  }
  return bars;
}
