const mongoose = require('mongoose');

const fileSchema = new mongoose.Schema(
  {
    filename: { type: String, required: true },
    originalName: { type: String, required: true },
    mimetype: { type: String, required: true },
    size: { type: Number, required: true },
    path: { type: String, required: true },
    category: {
      type: String,
      enum: ['document', 'invoice', 'checklist', 'drawing', 'other'],
      default: 'other',
    },
    relatedTo: {
      type: String,
      enum: ['project', 'material', 'transaction', 'supplier'],
    },
    relatedId: { type: mongoose.Schema.Types.ObjectId },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  { timestamps: true }
);

fileSchema.index({ relatedTo: 1, relatedId: 1 });

module.exports = mongoose.model('File', fileSchema);
