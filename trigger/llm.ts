import { task } from "@trigger.dev/sdk/v3";
import { GoogleGenerativeAI, type Part } from "@google/generative-ai";
import {
  markNodeFailed,
  markNodeRunning,
  markNodeSucceeded,
} from "./shared/persistence";

export type LlmPayload = {
  workflowRunId: string;
  nodeId: string;
  model: string;
  systemPrompt?: string;
  userMessage: string;
  imageUrls?: string[];
};

export type LlmResult = {
  nodeId: string;
  output: { output: string };
};

export const runLlmNode = task({
  id: "run-llm",
  retry: { maxAttempts: 1 },
  run: async (payload: LlmPayload): Promise<LlmResult> => {
    const startedAt = new Date();
    await markNodeRunning({
      workflowRunId: payload.workflowRunId,
      nodeId: payload.nodeId,
      nodeType: "llm",
      inputs: {
        model: payload.model,
        systemPrompt: payload.systemPrompt ?? null,
        userMessage: payload.userMessage,
        imageUrls: payload.imageUrls ?? [],
      },
    });
    try {
      const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
      if (!apiKey) throw new Error("GOOGLE_GENERATIVE_AI_API_KEY not set");
      const genAI = new GoogleGenerativeAI(apiKey);
      const model = genAI.getGenerativeModel({
        model: payload.model,
        systemInstruction: payload.systemPrompt || undefined,
      });

      const parts: Part[] = [{ text: payload.userMessage }];
      for (const url of payload.imageUrls ?? []) {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`Image fetch failed (${res.status}): ${url}`);
        const buf = Buffer.from(await res.arrayBuffer());
        const mimeType = res.headers.get("content-type") ?? "image/jpeg";
        parts.push({
          inlineData: { data: buf.toString("base64"), mimeType },
        });
      }

      const result = await model.generateContent({
        contents: [{ role: "user", parts }],
      });
      const text = result.response.text();

      await markNodeSucceeded({
        workflowRunId: payload.workflowRunId,
        nodeId: payload.nodeId,
        output: { output: text },
        startedAt,
      });
      return { nodeId: payload.nodeId, output: { output: text } };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      await markNodeFailed({
        workflowRunId: payload.workflowRunId,
        nodeId: payload.nodeId,
        error: message,
        startedAt,
      });
      throw err;
    }
  },
});
