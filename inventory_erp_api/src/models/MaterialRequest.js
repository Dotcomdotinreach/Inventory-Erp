const mongoose = require('mongoose');

const materialRequestSchema = new mongoose.Schema(
  {
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
    },
    material: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Material',
      required: true,
    },
    quantity: { type: Number, required: true, min: 1 },
    requestedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'assigned'],
      default: 'pending',
    },
    purpose: { type: String },
    urgency: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    approvedAt: { type: Date },
    rejectionReason: { type: String },
    assignedAt: { type: Date },
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

materialRequestSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model('MaterialRequest', materialRequestSchema);
