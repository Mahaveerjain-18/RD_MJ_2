/**
 * Worker Health Check Server
 *
 * Simple HTTP server that returns worker health status and queue depth.
 * Used by Railway's health check to verify the worker is running.
 */

import http from "http";
import { Queue } from "bullmq";

const HEALTH_PORT = parseInt(process.env.HEALTH_PORT || "3001", 10);

let queue: Queue | null = null;

/**
 * Initialize the health check server.
 * Call this from the main worker after connecting to Redis.
 */
export function startHealthServer(videoQueue: Queue): http.Server {
  queue = videoQueue;

  const server = http.createServer(async (req, res) => {
    if (req.url === "/health" && req.method === "GET") {
      try {
        let queueDepth = 0;

        if (queue) {
          const [waiting, active, delayed] = await Promise.all([
            queue.getWaitingCount(),
            queue.getActiveCount(),
            queue.getDelayedCount(),
          ]);
          queueDepth = waiting + active + delayed;
        }

        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            status: "ok",
            uptime: process.uptime(),
            queueDepth,
            timestamp: new Date().toISOString(),
          })
        );
      } catch (error) {
        res.writeHead(503, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            status: "error",
            message: error instanceof Error ? error.message : "Unknown error",
          })
        );
      }
    } else {
      res.writeHead(404, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Not found" }));
    }
  });

  server.listen(HEALTH_PORT, () => {
    console.log(`🏥 Health check server listening on port ${HEALTH_PORT}`);
  });

  return server;
}
