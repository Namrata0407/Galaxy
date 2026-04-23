import type { HandleKind, NodeType } from "@/types/node";

export type HandleSpec = {
  id: string;
  kind: HandleKind;
  label: string;
  required?: boolean;
  multi?: boolean;
};

export type NodeIO = {
  inputs: HandleSpec[];
  outputs: HandleSpec[];
};

export const NODE_HANDLES: Record<NodeType, NodeIO> = {
  text: {
    inputs: [],
    outputs: [{ id: "text", kind: "text", label: "Text" }],
  },
  uploadImage: {
    inputs: [],
    outputs: [{ id: "image_url", kind: "image", label: "Image URL" }],
  },
  uploadVideo: {
    inputs: [],
    outputs: [{ id: "video_url", kind: "video", label: "Video URL" }],
  },
  llm: {
    inputs: [
      { id: "system_prompt", kind: "text", label: "System prompt", required: false },
      { id: "user_message", kind: "text", label: "User message", required: true },
      { id: "images", kind: "image", label: "Images", required: false, multi: true },
    ],
    outputs: [{ id: "output", kind: "text", label: "Output" }],
  },
  crop: {
    inputs: [{ id: "image_url", kind: "image", label: "Image", required: true }],
    outputs: [{ id: "image_url", kind: "image", label: "Cropped image" }],
  },
  extractFrame: {
    inputs: [{ id: "video_url", kind: "video", label: "Video", required: true }],
    outputs: [{ id: "frame_url", kind: "image", label: "Frame" }],
  },
};

export const NODE_LABELS: Record<NodeType, string> = {
  text: "Text",
  uploadImage: "Upload Image",
  uploadVideo: "Upload Video",
  llm: "Run Any LLM",
  crop: "Crop Image",
  extractFrame: "Extract Frame",
};

export const NODE_DESCRIPTIONS: Record<NodeType, string> = {
  text: "Plain text for prompts and messages",
  uploadImage: "Upload jpg/png/webp/gif via Transloadit",
  uploadVideo: "Upload mp4/mov/webm/m4v via Transloadit",
  llm: "Run Gemini with optional system prompt and images",
  crop: "Crop an image using FFmpeg on Trigger.dev",
  extractFrame: "Extract a frame from a video via FFmpeg",
};

export function handleKind(
  nodeType: NodeType,
  direction: "in" | "out",
  handleId: string,
): HandleKind | undefined {
  const io = NODE_HANDLES[nodeType];
  const list = direction === "in" ? io.inputs : io.outputs;
  return list.find((h) => h.id === handleId)?.kind;
}
