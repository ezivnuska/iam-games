// iam-games' models import mongoose from this project's own node_modules.
// @iam/db uses a peer-resolved instance that may differ under pnpm symlinks,
// so we maintain a local connectToDatabase to ensure the same instance is used.
import mongoose from 'mongoose'

mongoose.set('bufferCommands', false)

interface MongooseCache {
  conn: typeof mongoose | null
  promise: Promise<typeof mongoose> | null
}

declare global {
  // eslint-disable-next-line no-var
  var _mongooseCache: MongooseCache | undefined
}

const cached: MongooseCache = global._mongooseCache ?? { conn: null, promise: null }
global._mongooseCache = cached

export async function connectToDatabase() {
  const uri = process.env.MONGODB_URI || process.env.MONGO_URI
  if (!uri) throw new Error('Invalid/Missing environment variable: "MONGODB_URI"')

  if (cached.conn && mongoose.connection.readyState === 1) return cached.conn

  if (cached.conn && mongoose.connection.readyState !== 1) {
    cached.conn = null
    cached.promise = null
  }

  if (!cached.promise) {
    cached.promise = mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
    }).then(m => m)
  }

  try {
    cached.conn = await cached.promise
  } catch (e) {
    cached.promise = null
    throw e
  }

  return cached.conn
}
