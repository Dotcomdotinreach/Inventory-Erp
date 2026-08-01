const mongoose = require('mongoose');

const materialSchema = new mongoose.Schema(
  {
    materialCode: {
      type: String,
      unique: true,
    },
    name: {
      type: String,
      required: [true, 'Material name is required'],
      trim: true,
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      trim: true,
    },
    subcategory: {
      type: String,
      trim: true,
    },
    unit: {
      type: String,
      required: [true, 'Unit is required'],
      trim: true,
    },
    description: {
      type: String,
      trim: true,
    },
    manufacturer: {
      type: String,
      trim: true,
    },
    brand: {
      type: String,
      trim: true,
    },
    minimumStock: {
      type: Number,
      default: 0,
      min: 0,
    },
    status: {
      type: String,
      enum: ['active', 'discontinued'],
      default: 'active',
    },
    totalReceived: { type: Number, default: 0 },
    availableQuantity: { type: Number, default: 0 },
    assignedQuantity: { type: Number, default: 0 },
    installedQuantity: { type: Number, default: 0 },
    returnedQuantity: { type: Number, default: 0 },
    damagedQuantity: { type: Number, default: 0 },
    lostQuantity: { type: Number, default: 0 },
    image: { type: String },
    supplier: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Supplier',
    },
    supplierId: { type: String, trim: true },
    supplierName: { type: String, trim: true },
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

materialSchema.index({ category: 1, subcategory: 1 });
materialSchema.index({ name: 'text', materialCode: 'text' });

module.exports = mongoose.model('Material', materialSchema);
