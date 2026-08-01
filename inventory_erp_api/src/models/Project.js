const mongoose = require('mongoose');

const projectTeamMemberSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    role: {
      type: String,
      enum: ['project_manager', 'site_engineer', 'inventory_manager', 'team_member'],
      required: true,
    },
  },
  { _id: false }
);

const projectSchema = new mongoose.Schema(
  {
    projectId: {
      type: String,
      unique: true,
    },
    name: {
      type: String,
      required: [true, 'Project name is required'],
      trim: true,
    },
    clientName: {
      type: String,
      trim: true,
    },
    clientAddress: {
      type: String,
      trim: true,
    },
    vatNumber: {
      type: String,
      trim: true,
    },
    crNumber: {
      type: String,
      trim: true,
    },
    vendorCode: {
      type: String,
      trim: true,
    },
    supplier: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Supplier',
    }],
    siteName: {
      type: String,
      trim: true,
    },
    siteAddress: {
      type: String,
      trim: true,
    },
    city: { type: String, trim: true },
    state: { type: String, trim: true },
    country: { type: String, trim: true },
    projectManager: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    assignedTeam: [projectTeamMemberSchema],
    status: {
      type: String,
      enum: ['planning', 'active', 'on_hold', 'completed', 'cancelled'],
      default: 'planning',
    },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical'],
      default: 'medium',
    },
    startDate: { type: Date },
    expectedCompletionDate: { type: Date },
    actualCompletionDate: { type: Date },
    description: { type: String },
    documents: [{
      name: String,
      fileUrl: String,
      uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      uploadedAt: { type: Date, default: Date.now },
    }],
    notes: { type: String },
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

projectSchema.index({ status: 1 });
projectSchema.index({ projectManager: 1 });
projectSchema.index({ 'assignedTeam.user': 1 });

module.exports = mongoose.model('Project', projectSchema);
