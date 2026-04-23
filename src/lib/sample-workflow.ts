import type { WorkflowGraph } from "@/lib/node-schemas";

export const SAMPLE_WORKFLOW_NAME = "Product Marketing Kit Generator";
export const SAMPLE_WORKFLOW_DESCRIPTION =
  "Demonstrates all 6 node types with parallel execution across two branches and a convergence LLM that produces a final marketing tweet.";

export const PRODUCT_MARKETING_KIT_GRAPH: WorkflowGraph = {
  nodes: [
    {
      id: "upload-img",
      type: "uploadImage",
      position: { x: 40, y: 40 },
      data: {},
    },
    {
      id: "crop",
      type: "crop",
      position: { x: 360, y: 40 },
      data: {
        xPercent: 0,
        yPercent: 0,
        widthPercent: 100,
        heightPercent: 100,
      },
    },
    {
      id: "txt-system-1",
      type: "text",
      position: { x: 40, y: 260 },
      data: {
        text: "You are a senior product marketing copywriter. Generate a compelling one-paragraph product description.",
      },
    },
    {
      id: "txt-user-1",
      type: "text",
      position: { x: 40, y: 420 },
      data: {
        text: "Product: Wireless Bluetooth Headphones. Features: Noise cancellation, 30-hour battery, foldable design.",
      },
    },
    {
      id: "llm-1",
      type: "llm",
      position: { x: 720, y: 200 },
      data: {
        model: "gemini-2.5-flash",
      },
    },
    {
      id: "upload-video",
      type: "uploadVideo",
      position: { x: 40, y: 620 },
      data: {},
    },
    {
      id: "extract-frame",
      type: "extractFrame",
      position: { x: 360, y: 620 },
      data: { timestamp: "50%" },
    },
    {
      id: "txt-system-2",
      type: "text",
      position: { x: 720, y: 500 },
      data: {
        text: "You are a social media manager. Create a tweet-length marketing post based on the product image and video frame.",
      },
    },
    {
      id: "llm-2",
      type: "llm",
      position: { x: 1080, y: 400 },
      data: {
        model: "gemini-2.5-flash",
      },
    },
  ],
  edges: [
    {
      id: "e-img-crop",
      source: "upload-img",
      target: "crop",
      sourceHandle: "image_url",
      targetHandle: "image_url",
    },
    {
      id: "e-sys1-llm1",
      source: "txt-system-1",
      target: "llm-1",
      sourceHandle: "text",
      targetHandle: "system_prompt",
    },
    {
      id: "e-usr1-llm1",
      source: "txt-user-1",
      target: "llm-1",
      sourceHandle: "text",
      targetHandle: "user_message",
    },
    {
      id: "e-crop-llm1",
      source: "crop",
      target: "llm-1",
      sourceHandle: "image_url",
      targetHandle: "images",
    },
    {
      id: "e-video-frame",
      source: "upload-video",
      target: "extract-frame",
      sourceHandle: "video_url",
      targetHandle: "video_url",
    },
    {
      id: "e-sys2-llm2",
      source: "txt-system-2",
      target: "llm-2",
      sourceHandle: "text",
      targetHandle: "system_prompt",
    },
    {
      id: "e-llm1-llm2",
      source: "llm-1",
      target: "llm-2",
      sourceHandle: "output",
      targetHandle: "user_message",
    },
    {
      id: "e-crop-llm2",
      source: "crop",
      target: "llm-2",
      sourceHandle: "image_url",
      targetHandle: "images",
    },
    {
      id: "e-frame-llm2",
      source: "extract-frame",
      target: "llm-2",
      sourceHandle: "frame_url",
      targetHandle: "images",
    },
  ],
  viewport: { x: 0, y: 0, zoom: 0.85 },
};
