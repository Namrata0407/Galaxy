export const NODE_TYPES = [
  "text",
  "uploadImage",
  "uploadVideo",
  "llm",
  "crop",
  "extractFrame",
] as const;

export type NodeType = (typeof NODE_TYPES)[number];

export type HandleKind = "text" | "image" | "video";

export type NodeData =
  | { text: string }
  | { imageUrl?: string; filename?: string; uploading?: boolean }
  | { videoUrl?: string; filename?: string; uploading?: boolean }
  | {
      model: string;
      systemPrompt?: string;
      userMessage?: string;
      output?: string;
    }
  | {
      imageUrl?: string;
      xPercent: number;
      yPercent: number;
      widthPercent: number;
      heightPercent: number;
      output?: string;
    }
  | {
      videoUrl?: string;
      timestamp: string;
      output?: string;
    };
