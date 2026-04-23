import { task } from "@trigger.dev/sdk/v3";
import { extname, join } from "node:path";
import {
  ffprobe,
  fetchToTemp,
  readFileBuffer,
  runFfmpegCrop,
} from "./shared/ffmpeg";
import { uploadBufferToTransloadit } from "./shared/transloadit";
import {
  markNodeFailed,
  markNodeRunning,
  markNodeSucceeded,
} from "./shared/persistence";

export type CropPayload = {
  workflowRunId: string;
  nodeId: string;
  imageUrl: string;
  xPercent: number;
  yPercent: number;
  widthPercent: number;
  heightPercent: number;
};

export type CropResult = {
  nodeId: string;
  output: { image_url: string };
};

export const runCropNode = task({
  id: "run-crop",
  retry: { maxAttempts: 1 },
  run: async (payload: CropPayload): Promise<CropResult> => {
    const startedAt = new Date();
    await markNodeRunning({
      workflowRunId: payload.workflowRunId,
      nodeId: payload.nodeId,
      nodeType: "crop",
      inputs: {
        imageUrl: payload.imageUrl,
        xPercent: payload.xPercent,
        yPercent: payload.yPercent,
        widthPercent: payload.widthPercent,
        heightPercent: payload.heightPercent,
      },
    });
    let cleanup: (() => Promise<void>) | undefined;
    try {
      const ext = extname(new URL(payload.imageUrl).pathname) || ".png";
      const { path, dir, cleanup: cl } = await fetchToTemp(payload.imageUrl, ext);
      cleanup = cl;
      const probe = await ffprobe(path);
      const widthPx = Math.max(
        1,
        Math.round((payload.widthPercent / 100) * probe.widthPx),
      );
      const heightPx = Math.max(
        1,
        Math.round((payload.heightPercent / 100) * probe.heightPx),
      );
      const xPx = Math.max(
        0,
        Math.min(
          probe.widthPx - widthPx,
          Math.round((payload.xPercent / 100) * probe.widthPx),
        ),
      );
      const yPx = Math.max(
        0,
        Math.min(
          probe.heightPx - heightPx,
          Math.round((payload.yPercent / 100) * probe.heightPx),
        ),
      );
      const outPath = join(dir, `out${ext}`);
      await runFfmpegCrop({
        input: path,
        output: outPath,
        xPx,
        yPx,
        widthPx,
        heightPx,
      });
      const buf = await readFileBuffer(outPath);
      const ct =
        ext.toLowerCase() === ".png"
          ? "image/png"
          : ext.toLowerCase() === ".webp"
            ? "image/webp"
            : "image/jpeg";
      const url = await uploadBufferToTransloadit({
        buffer: buf,
        filename: `cropped${ext}`,
        contentType: ct,
      });
      await markNodeSucceeded({
        workflowRunId: payload.workflowRunId,
        nodeId: payload.nodeId,
        output: { image_url: url },
        startedAt,
      });
      return { nodeId: payload.nodeId, output: { image_url: url } };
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
