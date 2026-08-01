const Supplier = require('../models/Supplier');
const Material = require('../models/Material');
const Counter = require('../models/Counter');
const { logAction } = require('../middleware/audit');
const path = require('path');

const syncMaterials = async (materials, supplierId, supplierName, supplierCode) => {
  if (!materials || materials.length === 0) return;
  const syncable = materials.filter((m) => m.materialName && (m.status === 'received' || m.status === 'pending'));
  for (const m of syncable) {
    const isReceived = m.status === 'received';
    const quantity = isReceived ? (m.quantity || 0) : 0;
    const existing = await Material.findOne({ name: m.materialName, isDeleted: false });
    if (existing) {
      const updateFields = {
        category: m.category || existing.category,
        subcategory: m.subcategory || existing.subcategory,
        unit: m.unit || existing.unit,
        manufacturer: m.manufacturer || existing.manufacturer,
        brand: m.brand || existing.brand,
        minimumStock: m.minimumStock || existing.minimumStock,
        description: m.description || existing.description,
      };
      if (isReceived) {
        updateFields.availableQuantity = (existing.availableQuantity || 0) + (m.quantity || 0);
      }
      await Material.findOneAndUpdate({ _id: existing._id }, updateFields, { new: true });
    } else {
      const materialCode = await Counter.getNextSequence('MAT');
      await Material.create({
        materialCode,
        name: m.materialName,
        category: m.category || 'General',
        subcategory: m.subcategory || '',
        unit: m.unit || 'pcs',
        manufacturer: m.manufacturer || '',
        brand: m.brand || '',
        minimumStock: m.minimumStock || 0,
        description: m.description || '',
        availableQuantity: quantity,
        supplier: supplierId || undefined,
        supplierId: supplierCode || '',
        supplierName: supplierName || '',
        status: 'active',
      });
    }
  }
};

exports.getAll = async (req, res, next) => {
  try {
    const { page = 1, limit = 10, search = '', status } = req.query;
    const query = { isDeleted: false };
    if (search) {
      query.$or = [
        { supplierName: { $regex: search, $options: 'i' } },
        { 'materials.materialCode': { $regex: search, $options: 'i' } },
        { 'materials.materialName': { $regex: search, $options: 'i' } },
        { supplierId: { $regex: search, $options: 'i' } },
      ];
    }
    if (status) query.status = status;

    const total = await Supplier.countDocuments(query);
    const data = await Supplier.find(query)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    res.json({
      success: true,
      data,
      pagination: { total, page: Number(page), pages: Math.ceil(total / limit) },
    });
  } catch (error) {
    next(error);
  }
};

exports.getById = async (req, res, next) => {
  try {
    const supplier = await Supplier.findOne({ _id: req.params.id, isDeleted: false });
    if (!supplier) return res.status(404).json({ success: false, message: 'Supplier not found' });
    console.log('getById:', supplier.supplierId, 'documents:', supplier.documents?.length);
    res.json({ success: true, data: supplier });
  } catch (error) {
    next(error);
  }
};

exports.create = async (req, res, next) => {
  try {
    const supplierId = await Counter.getNextSequence('SUP');
    if (req.body.materials?.length > 0) {
      for (const m of req.body.materials) {
        if (!m.materialCode) {
          m.materialCode = await Counter.getNextSequence('MAT');
        }
      }
    }
    const supplier = await Supplier.create({ ...req.body, supplierId });

    if (req.body.materials?.length > 0) {
      await syncMaterials(req.body.materials, supplier._id, supplier.supplierName, supplier.supplierId);
    }

    await logAction({
      user: req.user._id,
      action: 'supplier.create',
      entity: 'Supplier',
      entityId: supplier._id,
      details: { name: supplier.supplierName },
      req,
    });

    res.status(201).json({ success: true, data: supplier });
  } catch (error) {
    next(error);
  }
};

exports.update = async (req, res, next) => {
  try {
    if (req.body.materials?.length > 0) {
      for (const m of req.body.materials) {
        if (!m.materialCode) {
          m.materialCode = await Counter.getNextSequence('MAT');
        }
      }
    }
    const supplier = await Supplier.findOneAndUpdate(
      { _id: req.params.id, isDeleted: false },
      req.body,
      { new: true, runValidators: true }
    );
    if (!supplier) return res.status(404).json({ success: false, message: 'Supplier not found' });

    if (req.body.materials?.length > 0) {
      await syncMaterials(req.body.materials, supplier._id, supplier.supplierName, supplier.supplierId);
    }

    await logAction({
      user: req.user._id,
      action: 'supplier.update',
      entity: 'Supplier',
      entityId: supplier._id,
      details: { name: supplier.supplierName },
      req,
    });

    res.json({ success: true, data: supplier });
  } catch (error) {
    next(error);
  }
};

exports.toggleMaterialStatus = async (req, res, next) => {
  try {
    const { id, materialIndex } = req.params;
    const { status } = req.body;
    const supplier = await Supplier.findOne({ _id: id, isDeleted: false });
    if (!supplier) return res.status(404).json({ success: false, message: 'Supplier not found' });
    if (!supplier.materials[materialIndex]) return res.status(404).json({ success: false, message: 'Material not found' });

    supplier.materials[materialIndex].status = status;
    await supplier.save();

    if (status === 'received') {
      const m = supplier.materials[materialIndex];
      const existing = await Material.findOne({ name: m.materialName, isDeleted: false });
      if (existing) {
        await Material.findOneAndUpdate({ _id: existing._id }, { availableQuantity: (existing.availableQuantity || 0) + (m.quantity || 0) }, { new: true });
      }
    }

    res.json({ success: true, data: supplier });
  } catch (error) {
    next(error);
  }
};

exports.delete = async (req, res, next) => {
  try {
    const supplier = await Supplier.findOneAndUpdate(
      { _id: req.params.id, isDeleted: false },
      { isDeleted: true },
      { new: true }
    );
    if (!supplier) return res.status(404).json({ success: false, message: 'Supplier not found' });

    await logAction({
      user: req.user._id,
      action: 'supplier.delete',
      entity: 'Supplier',
      entityId: supplier._id,
      details: { name: supplier.supplierName },
      req,
    });

    res.json({ success: true, message: 'Supplier deleted' });
  } catch (error) {
    next(error);
  }
};

exports.uploadMaterialImage = async (req, res, next) => {
  try {
    const { id, materialIndex } = req.params;
    const supplier = await Supplier.findOne({ _id: id, isDeleted: false });
    if (!supplier) return res.status(404).json({ success: false, message: 'Supplier not found' });

    const idx = Number(materialIndex);
    if (idx < 0 || idx >= supplier.materials.length) {
      return res.status(400).json({ success: false, message: 'Invalid material index' });
    }

    supplier.materials[idx].image = req.file.path.replace(/\\/g, '/');
    await supplier.save();

    res.json({ success: true, data: supplier });
  } catch (error) {
    next(error);
  }
};

exports.uploadDocuments = async (req, res, next) => {
  try {
    const supplier = await Supplier.findOne({ _id: req.params.id, isDeleted: false });
    if (!supplier) return res.status(404).json({ success: false, message: 'Supplier not found' });

    if (!req.files || req.files.length === 0) {
      console.log('No files received by multer');
      return res.status(400).json({ success: false, message: 'No files uploaded' });
    }

    const docs = req.files.map((f) => ({
      filename: f.filename,
      originalName: f.originalname,
      mimetype: f.mimetype,
      size: f.size,
      path: f.path.replace(/\\/g, '/'),
    }));

    supplier.documents.push(...docs);
    await supplier.save();
    console.log('Documents saved:', docs.length, 'total:', supplier.documents.length);

    res.json({ success: true, data: supplier });
  } catch (error) {
    console.error('uploadDocuments error:', error);
    next(error);
  }
};

exports.deleteDocument = async (req, res, next) => {
  try {
    const { id, docId } = req.params;
    const supplier = await Supplier.findOne({ _id: id, isDeleted: false });
    if (!supplier) return res.status(404).json({ success: false, message: 'Supplier not found' });

    const doc = supplier.documents.id(docId);
    if (!doc) return res.status(404).json({ success: false, message: 'Document not found' });

    const fs = require('fs');
    const filePath = path.join(__dirname, '..', '..', doc.path);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);

    supplier.documents.pull(docId);
    await supplier.save();

    res.json({ success: true, data: supplier });
  } catch (error) {
    next(error);
  }
};

exports.previewDocument = async (req, res, next) => {
  try {
    const { id, docId } = req.params;
    const supplier = await Supplier.findOne({ _id: id, isDeleted: false });
    if (!supplier) return res.status(404).json({ success: false, message: 'Supplier not found' });

    const doc = supplier.documents.id(docId);
    if (!doc) return res.status(404).json({ success: false, message: 'Document not found' });

    const fs = require('fs');
    const filePath = path.join(__dirname, '..', '..', doc.path);
    if (!fs.existsSync(filePath)) return res.status(404).json({ success: false, message: 'File not found on disk' });

    res.setHeader('Content-Type', doc.mimetype);
    res.setHeader('Content-Disposition', `inline; filename="${doc.originalName}"`);
    fs.createReadStream(filePath).pipe(res);
  } catch (error) {
    next(error);
  }
};

exports.downloadDocument = async (req, res, next) => {
  try {
    const { id, docId } = req.params;
    const supplier = await Supplier.findOne({ _id: id, isDeleted: false });
    if (!supplier) return res.status(404).json({ success: false, message: 'Supplier not found' });

    const doc = supplier.documents.id(docId);
    if (!doc) return res.status(404).json({ success: false, message: 'Document not found' });

    const fs = require('fs');
    const filePath = path.join(__dirname, '..', '..', doc.path);
    if (!fs.existsSync(filePath)) return res.status(404).json({ success: false, message: 'File not found on disk' });

    res.download(filePath, doc.originalName);
  } catch (error) {
    next(error);
  }
};

exports.previewDocument = async (req, res, next) => {
  try {
    const { id, docId } = req.params;
    const supplier = await Supplier.findOne({ _id: id, isDeleted: false });
    if (!supplier) return res.status(404).json({ success: false, message: 'Supplier not found' });

    const doc = supplier.documents.id(docId);
    if (!doc) return res.status(404).json({ success: false, message: 'Document not found' });

    const fs = require('fs');
    const filePath = path.join(__dirname, '..', '..', doc.path);
    if (!fs.existsSync(filePath)) return res.status(404).json({ success: false, message: 'File not found on disk' });

    res.setHeader('Content-Type', doc.mimetype);
    res.setHeader('Content-Disposition', `inline; filename="${doc.originalName}"`);
    fs.createReadStream(filePath).pipe(res);
  } catch (error) {
    next(error);
  }
};

exports.downloadDocument = async (req, res, next) => {
  try {
    const { id, docId } = req.params;
    const supplier = await Supplier.findOne({ _id: id, isDeleted: false });
    if (!supplier) return res.status(404).json({ success: false, message: 'Supplier not found' });

    const doc = supplier.documents.id(docId);
    if (!doc) return res.status(404).json({ success: false, message: 'Document not found' });

    const fs = require('fs');
    const filePath = path.join(__dirname, '..', '..', doc.path);
    if (!fs.existsSync(filePath)) return res.status(404).json({ success: false, message: 'File not found on disk' });

    res.download(filePath, doc.originalName);
  } catch (error) {
    next(error);
  }
};
