/**
 * BullMQ Queue Configuration
 * Manages the video generation job queue using BullMQ + Upstash Redis.
 */

import { Queue } from "bullmq";
import IORedis from "ioredis";

/**
 * Redis connection for BullMQ.
 * Uses Upstash Redis with TLS enabled.
 */
export const redisConnection = new IORedis(process.env.UPSTASH_REDIS_URL!, {
  maxRetriesPerRequest: null,
  enableReadyCheck: false,
  tls: {
    rejectUnauthorized: false,
  },
});

/**
 * Video generation job queue.
 * Jobs are added here from the /api/generate route
 * and processed by the worker server.
 */
export const videoQueue = new Queue("video-generation", {
  connection: redisConnection,
  defaultJobOptions: {
    removeOnComplete: {
      age: 24 * 3600, // Keep completed jobs for 24 hours
      count: 100,
    },
    removeOnFail: {
      age: 7 * 24 * 3600, // Keep failed jobs for 7 days
    },
    attempts: 2,
    backoff: {
      type: "exponential",
      delay: 5000,
    },
  },
});

export default videoQueue;
