const mongoose = require('mongoose');

const projectMaterialSchema = new mongoose.Schema(
  {
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
    },
    material: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Material',
      required: true,
    },
    assignedQuantity: { type: Number, required: true, default: 0 },
    installedQuantity: { type: Number, default: 0 },
    returnedQuantity: { type: Number, default: 0 },
    transferredOutQuantity: { type: Number, default: 0 },
    assignmentDate: { type: Date, default: Date.now },
    checklistNumber: { type: String },
    issueVoucherNumber: { type: String },
    assignedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    receivedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    approvalStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'approved',
    },
    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    approvedAt: { type: Date },
    rejectionReason: { type: String },
    status: {
      type: String,
      enum: ['active', 'fully_installed', 'returned', 'transferred'],
      default: 'active',
    },
  },
  { timestamps: true }
);

projectMaterialSchema.index({ project: 1, material: 1 });

module.exports = mongoose.model('ProjectMaterial', projectMaterialSchema);
