import { task } from "@trigger.dev/sdk/v3";
import { extname, join } from "node:path";
import {
  ffprobe,
  fetchToTemp,
  parseTimestamp,
  readFileBuffer,
  runFfmpegExtractFrame,
} from "./shared/ffmpeg";
import { uploadBufferToTransloadit } from "./shared/transloadit";
import {
  markNodeFailed,
  markNodeRunning,
  markNodeSucceeded,
} from "./shared/persistence";

export type ExtractFramePayload = {
  workflowRunId: string;
  nodeId: string;
  videoUrl: string;
  timestamp: string;
};

export type ExtractFrameResult = {
  nodeId: string;
  output: { frame_url: string };
};

export const runExtractFrameNode = task({
  id: "run-extract-frame",
  retry: { maxAttempts: 1 },
  run: async (payload: ExtractFramePayload): Promise<ExtractFrameResult> => {
    const startedAt = new Date();
    await markNodeRunning({
      workflowRunId: payload.workflowRunId,
      nodeId: payload.nodeId,
      nodeType: "extractFrame",
      inputs: { videoUrl: payload.videoUrl, timestamp: payload.timestamp },
    });
    let cleanup: (() => Promise<void>) | undefined;
    try {
      const ext = extname(new URL(payload.videoUrl).pathname) || ".mp4";
      const { path, dir, cleanup: cl } = await fetchToTemp(
        payload.videoUrl,
        ext,
      );
      cleanup = cl;
      const probe = await ffprobe(path);
      const sec = parseTimestamp(payload.timestamp, probe.durationSec);
      if (!Number.isFinite(sec)) {
        throw new Error(`Invalid timestamp: ${payload.timestamp}`);
      }
      const outPath = join(dir, "frame.jpg");
      await runFfmpegExtractFrame({
        input: path,
        output: outPath,
        timestampSec: sec,
      });
      const buf = await readFileBuffer(outPath);
      const url = await uploadBufferToTransloadit({
        buffer: buf,
        filename: "frame.jpg",
        contentType: "image/jpeg",
      });
      await markNodeSucceeded({
        workflowRunId: payload.workflowRunId,
        nodeId: payload.nodeId,
        output: { frame_url: url },
        startedAt,
      });
      return { nodeId: payload.nodeId, output: { frame_url: url } };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      await markNodeFailed({
        workflowRunId: payload.workflowRunId,
        nodeId: payload.nodeId,
        error: message,
        startedAt,
      });
      throw err;
    } finally {
      await cleanup?.();
    }
  },
});
