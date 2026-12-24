const path = require('node:path');
const { randomBytes } = require('node:crypto');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const onVercel = process.env.VERCEL === '1';
const production = onVercel || process.env.NODE_ENV === 'production';
const web = process.argv.includes('--web');
process.env.MONGODB_URI ||= process.env.MONGO_URL || process.env.MONGODB_URL || '';
const postgres = !process.env.MONGODB_URI && !!process.env.DATABASE_URL;
if (production && !onVercel && ((!postgres && !process.env.MONGODB_URI) || !process.env.JWT_SECRET)) {
  throw new Error('Configure MONGODB_URI or DATABASE_URL and JWT_SECRET before starting in production');
}
if (!production && !postgres) process.env.MONGODB_URI ||= 'mongodb://127.0.0.1:27018/taskflow';
if (!production && !process.env.JWT_SECRET) {
  process.env.JWT_SECRET = randomBytes(48).toString('hex');
  console.warn('Using a temporary development key. Sessions expire when the API restarts.');
}
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const { connectDatabase } = require('./config/database');
const { errorHandler } = require('./middleware/errorHandler');
const { helmetConfig, apiLimiter, getCorsOptions } = require('./middleware/security');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(helmetConfig);
if ((!web && !onVercel) || process.env.FRONTEND_URL) app.use(cors(getCorsOptions()));

if (onVercel) {
  app.set('trust proxy', 1);
  app.use('/api', async (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if ((!postgres && !process.env.MONGODB_URI) || !process.env.JWT_SECRET) {
      return res
        .status(503)
        .json({ status: 'unhealthy', error: { message: 'Server configuration incomplete' } });
    }
    try {
      await connectDatabase();
    } catch (error) {
      console.error('Database unavailable:', error.name);
      return res.status(503).json({ status: 'unhealthy', error: { message: 'Database unavailable' } });
    }
    next();
  });
}

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get('/api/health', async (req, res) => {
  const ready = postgres
    ? await require('./config/postgres').postgresReady()
    : mongoose.connection.readyState === 1;

  if (ready) {
    res.status(200).json({
      status: 'healthy',
      timestamp: new Date().toISOString(),
      database: 'connected',
    });
  } else {
    res.status(503).json({
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      database: 'disconnected',
    });
  }
});

app.use('/api', apiLimiter);
if (!web)
  app.get('/', (req, res) => {
    res.json({ message: 'Team Task Manager API' });
  });

const authRoutes = require('./routes/auth');
const projectRoutes = require('./routes/projects');
const taskRoutes = require('./routes/tasks');
const dashboardRoutes = require('./routes/dashboard');
app.use('/api/auth', authRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/dashboard', dashboardRoutes);

app.use('/api', (req, res) => res.status(404).json({ error: { message: 'Endpoint not found' } }));

if (web) {
  const dist = path.resolve(__dirname, '../../frontend/dist');
  app.use(express.static(dist));
  app.get('*', (req, res) => res.sendFile(path.join(dist, 'index.html')));
}
app.use(errorHandler);

const startServer = async () => {
  try {
    await connectDatabase();

    app.listen(PORT, () => {
      console.log(`Server is running on port ${PORT}`);
      console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
    });
  } catch (error) {
    console.error('Failed to start server. Check database connectivity:', error.name);
    process.exit(1);
  }
};

if (require.main === module && !onVercel) {
  startServer();
}

module.exports = app;
