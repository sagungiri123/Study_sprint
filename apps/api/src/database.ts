import mongoose from "mongoose";
let connecting: Promise<typeof mongoose> | undefined;
export async function connectDatabase(uri: string, dbName: string) {
  // One long-lived Express process shares one MongoDB connection pool. Driver defaults
  // are retained until actual traffic provides a reason to tune pool sizes/timeouts.
  if (mongoose.connection.readyState === 1) return mongoose.connection;
  connecting ??= mongoose.connect(uri, { dbName }).catch((error) => {
    connecting = undefined;
    throw error;
  });
  await connecting;
  return mongoose.connection;
}
export async function closeDatabase() {
  await mongoose.disconnect();
  connecting = undefined;
}
