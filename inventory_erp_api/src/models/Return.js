const mongoose = require('mongoose');

const returnSchema = new mongoose.Schema(
  {
    projectMaterial: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ProjectMaterial',
      required: true,
    },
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
    returnDate: { type: Date, required: true },
    quantity: { type: Number, required: true },
    returnedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    receivedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    returnReason: { type: String },
    remarks: { type: String },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Return', returnSchema);
