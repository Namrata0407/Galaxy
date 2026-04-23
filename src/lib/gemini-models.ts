export type GeminiModel = {
  id: string;
  label: string;
  supportsImages: boolean;
};

export const GEMINI_MODELS: GeminiModel[] = [
  { id: "gemini-2.5-pro", label: "Gemini 2.5 Pro", supportsImages: true },
  { id: "gemini-2.5-flash", label: "Gemini 2.5 Flash", supportsImages: true },
  { id: "gemini-2.5-flash-lite", label: "Gemini 2.5 Flash Lite", supportsImages: true },
  { id: "gemini-2.0-flash", label: "Gemini 2.0 Flash", supportsImages: true },
];

export const DEFAULT_GEMINI_MODEL = "gemini-2.5-flash";
