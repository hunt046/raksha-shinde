import { NextResponse } from "next/server";
import { getDb, resetMongoClient } from "@/lib/mongodb";

async function checkDatabase() {
  const db = await getDb();
  const pingResult = await db.command({ ping: 1 });
  if (pingResult?.ok !== 1) {
    throw new Error("MongoDB ping returned non-ok status");
  }

  const [collections, peopleCount, eventsCount, transCount] = await Promise.all([
    db.listCollections().toArray(),
    db.collection("people").countDocuments(),
    db.collection("events").countDocuments(),
    db.collection("transactions").countDocuments(),
  ]);

  return {
    pingResult,
    collectionNames: collections.map((c) => c.name),
    peopleCount,
    eventsCount,
    transCount,
  };
}

export async function GET(request: Request) {
  void request.url;
  const start = Date.now();

  if (!process.env.MONGODB_URI) {
    return NextResponse.json(
      {
        status: "error",
        connected: false,
        database: "raksha_wedding",
        error: "MONGODB_URI is not set in environment variables.",
        timestamp: new Date().toISOString(),
      },
      {
        status: 503,
        headers: { "Cache-Control": "no-store, max-age=0" },
      }
    );
  }

  try {
    let result;
    try {
      result = await checkDatabase();
    } catch {
      // Retry once after resetting stale connection pool (e.g. cold-start or frozen topology)
      resetMongoClient();
      result = await checkDatabase();
    }

    const latencyMs = Date.now() - start;

    return NextResponse.json(
      {
        status: "ok",
        connected: true,
        database: "raksha_wedding",
        ping: result.pingResult.ok === 1 ? "pong" : "unknown",
        latency: `${latencyMs}ms`,
        collections: result.collectionNames,
        counts: {
          people: result.peopleCount,
          events: result.eventsCount,
          transactions: result.transCount,
        },
        timestamp: new Date().toISOString(),
      },
      {
        status: 200,
        headers: { "Cache-Control": "no-store, max-age=0" },
      }
    );
  } catch (error: unknown) {
    const latencyMs = Date.now() - start;
    const message = error instanceof Error ? error.message : "Failed to connect to MongoDB";
    return NextResponse.json(
      {
        status: "error",
        connected: false,
        database: "raksha_wedding",
        latency: `${latencyMs}ms`,
        error: message,
        timestamp: new Date().toISOString(),
      },
      {
        status: 503,
        headers: { "Cache-Control": "no-store, max-age=0" },
      }
    );
  }
}
