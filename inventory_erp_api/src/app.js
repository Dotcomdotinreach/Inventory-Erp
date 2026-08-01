const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const path = require('path');
const env = require('./config/env');
const corsOptions = require('./config/cors');
const errorHandler = require('./middleware/error');

const app = express();

app.use(helmet({ contentSecurityPolicy: false, crossOriginEmbedderPolicy: false }));
app.use(cors(corsOptions));
app.use(morgan('dev'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));

app.get('/api/health', (req, res) => {
  res.status(200).json({ success: true, message: 'Server is running', timestamp: new Date().toISOString() });
});

app.use('/api/auth', require('./routes/auth.routes'));
app.use('/api/users', require('./routes/user.routes'));
app.use('/api/materials', require('./routes/material.routes'));
app.use('/api/projects', require('./routes/project.routes'));
app.use('/api/transactions', require('./routes/transaction.routes'));
app.use('/api/reports', require('./routes/report.routes'));
app.use('/api/audit-logs', require('./routes/audit.routes'));
app.use('/api/notifications', require('./routes/notification.routes'));
app.use('/api/material-requests', require('./routes/materialRequest.routes'));
app.use('/api/files', require('./routes/file.routes'));
app.use('/api/settings', require('./routes/settings.routes'));
app.use('/api/suppliers', require('./routes/supplier.routes'));

app.use((req, res) => {
  res.status(404).json({ success: false, message: `Route ${req.originalUrl} not found` });
});

app.use(errorHandler);

module.exports = app;
