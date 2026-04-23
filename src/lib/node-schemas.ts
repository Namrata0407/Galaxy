import { z } from "zod";
import { NODE_TYPES } from "@/types/node";

export const nodeTypeSchema = z.enum(NODE_TYPES);

const positionSchema = z.object({ x: z.number(), y: z.number() });

const textDataSchema = z.object({ text: z.string().default("") });

const uploadImageDataSchema = z.object({
  imageUrl: z.string().url().optional(),
  filename: z.string().optional(),
  uploading: z.boolean().optional(),
});

const uploadVideoDataSchema = z.object({
  videoUrl: z.string().url().optional(),
  filename: z.string().optional(),
  uploading: z.boolean().optional(),
});

const llmDataSchema = z.object({
  model: z.string().min(1),
  systemPrompt: z.string().optional(),
  userMessage: z.string().optional(),
  output: z.string().optional(),
});

const cropDataSchema = z.object({
  imageUrl: z.string().url().optional(),
  xPercent: z.number().min(0).max(100).default(0),
  yPercent: z.number().min(0).max(100).default(0),
  widthPercent: z.number().min(0).max(100).default(100),
  heightPercent: z.number().min(0).max(100).default(100),
  output: z.string().optional(),
});

const extractFrameDataSchema = z.object({
  videoUrl: z.string().url().optional(),
  timestamp: z.string().default("0"),
  output: z.string().optional(),
});

export const nodeSchema = z.object({
  id: z.string().min(1),
  type: nodeTypeSchema,
  position: positionSchema,
  data: z.record(z.string(), z.unknown()),
  width: z.number().optional(),
  height: z.number().optional(),
});

export const edgeSchema = z.object({
  id: z.string().min(1),
  source: z.string().min(1),
  target: z.string().min(1),
  sourceHandle: z.string().nullable().optional(),
  targetHandle: z.string().nullable().optional(),
  type: z.string().optional(),
});

export const viewportSchema = z.object({
  x: z.number().default(0),
  y: z.number().default(0),
  zoom: z.number().default(1),
});

export const workflowGraphSchema = z.object({
  nodes: z.array(nodeSchema),
  edges: z.array(edgeSchema),
  viewport: viewportSchema.optional(),
});

export type WorkflowGraph = z.infer<typeof workflowGraphSchema>;

export const nodeDataSchemas = {
  text: textDataSchema,
  uploadImage: uploadImageDataSchema,
  uploadVideo: uploadVideoDataSchema,
  llm: llmDataSchema,
  crop: cropDataSchema,
  extractFrame: extractFrameDataSchema,
} as const;

export const runScopeSchema = z.enum(["FULL", "PARTIAL", "SINGLE"]);
