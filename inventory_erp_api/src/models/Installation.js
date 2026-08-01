const mongoose = require('mongoose');

const installationSchema = new mongoose.Schema(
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
    installationDate: { type: Date, required: true },
    installedQuantity: { type: Number, required: true },
    installedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    checklistNumber: { type: String },
    remarks: { type: String },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Installation', installationSchema);
