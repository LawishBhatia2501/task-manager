const mongoose = require('mongoose');

// Concurrent cold-start requests share a single connection attempt. A failed
// attempt must not leave a rejected promise cached for later requests.
let connecting;
async function connectDatabase() {
  if (!process.env.MONGODB_URI && process.env.DATABASE_URL)
    return require('./postgres').connectPostgres();
  if (mongoose.connection.readyState === 1) return;
  if (!connecting) {
    connecting = mongoose
      .connect(process.env.MONGODB_URI, {
        maxPoolSize: process.env.VERCEL ? 5 : 10,
        minPoolSize: 0,
        maxIdleTimeMS: 60000,
        socketTimeoutMS: 20000,
        serverSelectionTimeoutMS: 5000,
      })
      .finally(() => {
        connecting = undefined;
      });
  }
  await connecting;
}

async function closeDatabase() {
  if (!process.env.MONGODB_URI && process.env.DATABASE_URL) return require('./postgres').closePostgres();
  await mongoose.disconnect();
}

module.exports = { connectDatabase, closeDatabase };
