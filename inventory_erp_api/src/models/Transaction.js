const mongoose = require('mongoose');

const transactionSchema = new mongoose.Schema(
  {
    transactionId: {
      type: String,
      unique: true,
    },
    type: {
      type: String,
      enum: ['receive', 'assign', 'install', 'return', 'transfer', 'adjustment'],
      required: true,
    },
    material: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Material',
      required: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: 0,
    },
    source: { type: String },
    destination: { type: String },
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
    },
    referenceNumber: { type: String },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    receivedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    remarks: { type: String },
    date: { type: Date, default: Date.now },
    time: { type: String },
    returnReason: { type: String },
    adjustmentReason: { type: String },
    adjustmentType: { type: String, enum: ['increase', 'decrease'] },
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

transactionSchema.index({ material: 1, type: 1, createdAt: -1 });
transactionSchema.index({ projectId: 1, type: 1, createdAt: -1 });
transactionSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Transaction', transactionSchema);
