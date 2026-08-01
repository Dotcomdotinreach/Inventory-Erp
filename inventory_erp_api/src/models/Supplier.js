const mongoose = require('mongoose');

const materialItemSchema = new mongoose.Schema(
  {
    materialCode: { type: String, trim: true },
    materialName: { type: String, trim: true },
    image: { type: String },
    category: { type: String, trim: true },
    subcategory: { type: String, trim: true },
    unit: { type: String, trim: true, default: 'pcs' },
    manufacturer: { type: String, trim: true },
    brand: { type: String, trim: true },
    unitPrice: { type: Number, default: 0 },
    quantity: { type: Number, default: 0 },
    minimumStock: { type: Number, default: 0 },
    description: { type: String, trim: true },
    status: {
      type: String,
      enum: ['pending', 'received'],
      default: 'pending',
    },
  },
  { _id: true }
);

const supplierSchema = new mongoose.Schema(
  {
    supplierId: {
      type: String,
      unique: true,
    },
    supplierName: {
      type: String,
      required: [true, 'Supplier name is required'],
      trim: true,
    },
    materials: [materialItemSchema],
    contactPerson: {
      type: String,
      trim: true,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
    },
    phone: {
      type: String,
      trim: true,
    },
    notes: { type: String },
    documents: [
      {
        filename: { type: String },
        originalName: { type: String },
        mimetype: { type: String },
        size: { type: Number },
        path: { type: String },
      },
    ],
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Supplier', supplierSchema);
