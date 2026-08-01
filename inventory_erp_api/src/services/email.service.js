const nodemailer = require('nodemailer');

let transporter = null;

const getTransporter = (config) => {
  const host = config?.smtpHost || process.env.SMTP_HOST;
  const port = config?.smtpPort || process.env.SMTP_PORT || 587;
  const user = config?.smtpUser || process.env.SMTP_USER;
  const pass = config?.smtpPass || process.env.SMTP_PASS;

  if (!user || !pass) return null;

  const secure = config?.smtpSecure || Number(port) === 465;

  transporter = nodemailer.createTransport({
    host: host || 'smtp.gmail.com',
    port: Number(port),
    secure,
    auth: { user, pass },
  });
  return transporter;
};

const isConfigured = (config) => {
  const user = config?.smtpUser || process.env.SMTP_USER;
  const pass = config?.smtpPass || process.env.SMTP_PASS;
  return !!(user && pass);
};

exports.sendLowStockAlert = async (material, adminEmails, config) => {
  const transport = getTransporter(config);
  if (!transport) return;

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px;">
      <h2 style="color: #dc2626;">Low Stock Alert</h2>
      <p>The following material is below minimum stock level:</p>
      <table style="width: 100%; border-collapse: collapse; margin: 16px 0;">
        <tr><td style="padding: 8px; border: 1px solid #ddd; font-weight: bold;">Material</td><td style="padding: 8px; border: 1px solid #ddd;">${material.name}</td></tr>
        <tr><td style="padding: 8px; border: 1px solid #ddd; font-weight: bold;">Code</td><td style="padding: 8px; border: 1px solid #ddd;">${material.materialCode}</td></tr>
        <tr><td style="padding: 8px; border: 1px solid #ddd; font-weight: bold;">Available</td><td style="padding: 8px; border: 1px solid #ddd; color: #dc2626; font-weight: bold;">${material.availableQuantity} ${material.unit}</td></tr>
        <tr><td style="padding: 8px; border: 1px solid #ddd; font-weight: bold;">Minimum Stock</td><td style="padding: 8px; border: 1px solid #ddd;">${material.minimumStock} ${material.unit}</td></tr>
      </table>
      <p style="color: #666; font-size: 12px;">This is an automated notification from ERP Inventory System.</p>
    </div>
  `;

  try {
    const from = config?.smtpFrom || process.env.SMTP_FROM || config?.smtpUser || process.env.SMTP_USER;
    await transport.sendMail({ from, to: adminEmails.join(','), subject: `Low Stock Alert: ${material.name} (${material.materialCode})`, html });
  } catch (error) {
    console.error('Email error:', error.message);
  }
};

exports.sendMaterialAssigned = async (project, material, quantity, assignedBy, recipientEmail, config) => {
  const transport = getTransporter(config);
  if (!transport) return;

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px;">
      <h2 style="color: #2563eb;">Material Assigned to Project</h2>
      <table style="width: 100%; border-collapse: collapse; margin: 16px 0;">
        <tr><td style="padding: 8px; border: 1px solid #ddd; font-weight: bold;">Project</td><td style="padding: 8px; border: 1px solid #ddd;">${project.name}</td></tr>
        <tr><td style="padding: 8px; border: 1px solid #ddd; font-weight: bold;">Material</td><td style="padding: 8px; border: 1px solid #ddd;">${material.name} (${material.materialCode})</td></tr>
        <tr><td style="padding: 8px; border: 1px solid #ddd; font-weight: bold;">Quantity</td><td style="padding: 8px; border: 1px solid #ddd;">${quantity} ${material.unit}</td></tr>
        <tr><td style="padding: 8px; border: 1px solid #ddd; font-weight: bold;">Assigned By</td><td style="padding: 8px; border: 1px solid #ddd;">${assignedBy.name}</td></tr>
      </table>
    </div>
  `;

  try {
    const from = config?.smtpFrom || process.env.SMTP_FROM || config?.smtpUser || process.env.SMTP_USER;
    await transport.sendMail({ from, to: recipientEmail, subject: `Material Assigned: ${material.name} → ${project.name}`, html });
  } catch (error) {
    console.error('Email error:', error.message);
  }
};

exports.sendStatusChange = async (project, oldStatus, newStatus, changedBy, config) => {
  const transport = getTransporter(config);
  if (!transport) return;

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px;">
      <h2 style="color: #7c3aed;">Project Status Updated</h2>
      <table style="width: 100%; border-collapse: collapse; margin: 16px 0;">
        <tr><td style="padding: 8px; border: 1px solid #ddd; font-weight: bold;">Project</td><td style="padding: 8px; border: 1px solid #ddd;">${project.name} (${project.projectId})</td></tr>
        <tr><td style="padding: 8px; border: 1px solid #ddd; font-weight: bold;">Previous Status</td><td style="padding: 8px; border: 1px solid #ddd;">${oldStatus}</td></tr>
        <tr><td style="padding: 8px; border: 1px solid #ddd; font-weight: bold;">New Status</td><td style="padding: 8px; border: 1px solid #ddd; color: #2563eb; font-weight: bold;">${newStatus}</td></tr>
        <tr><td style="padding: 8px; border: 1px solid #ddd; font-weight: bold;">Changed By</td><td style="padding: 8px; border: 1px solid #ddd;">${changedBy.name}</td></tr>
      </table>
    </div>
  `;

  try {
    const from = config?.smtpFrom || process.env.SMTP_FROM || config?.smtpUser || process.env.SMTP_USER;
    await transport.sendMail({ from, to: changedBy.email, subject: `Project Status Changed: ${project.name} → ${newStatus}`, html });
  } catch (error) {
    console.error('Email error:', error.message);
  }
};

exports.sendTestEmail = async (toEmail, config) => {
  const transport = getTransporter(config);
  if (!transport) {
    throw new Error('SMTP not configured. Fill in SMTP settings and save first.');
  }

  const from = config?.smtpFrom || process.env.SMTP_FROM || config?.smtpUser || process.env.SMTP_USER;
  await transport.sendMail({
    from,
    to: toEmail,
    subject: 'ERP System - Test Email',
    html: '<h2>Test Email</h2><p>Email notifications are working correctly.</p>',
  });
};
