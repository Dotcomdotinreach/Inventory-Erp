const app = require('./app');
const connectDB = require('./config/db');
const env = require('./config/env');
const emailConfig = require('./config/email');

const startServer = async () => {
  await connectDB();
  await emailConfig.loadFromDB();
  app.listen(env.PORT, () => {
    console.log(`Server running in ${env.NODE_ENV} mode on port ${env.PORT}`);
  });
};

startServer();
