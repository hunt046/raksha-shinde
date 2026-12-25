import { MongoClient } from "mongodb";

const options = {
  maxPoolSize: 10,
  minPoolSize: 0,
  serverSelectionTimeoutMS: 10000,
  connectTimeoutMS: 10000,
  socketTimeoutMS: 45000,
};

declare global {
  var _mongoClientPromise: Promise<MongoClient> | undefined;
}

export function resetMongoClient(): void {
  global._mongoClientPromise = undefined;
}

export async function getMongoClient(): Promise<MongoClient> {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error(
      "Please define the MONGODB_URI environment variable inside .env.local or Vercel Project Settings."
    );
  }

  if (!global._mongoClientPromise) {
    const client = new MongoClient(uri, options);
    // Clear cached promise on connection failure so subsequent requests can retry
    global._mongoClientPromise = client.connect().catch((err) => {
      global._mongoClientPromise = undefined;
      throw err;
    });
  }

  try {
    return await global._mongoClientPromise;
  } catch (err) {
    global._mongoClientPromise = undefined;
    throw err;
  }
}

export async function getDb() {
  const client = await getMongoClient();
  return client.db("raksha_wedding");
}

const clientPromise = {
  then: <TResult1 = MongoClient, TResult2 = never>(
    onfulfilled?: ((value: MongoClient) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null
  ) => getMongoClient().then(onfulfilled, onrejected),
};

export default clientPromise;
