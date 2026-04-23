import { spawn } from "node:child_process";
import { mkdtemp, readFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import ffmpegInstaller from "@ffmpeg-installer/ffmpeg";
import ffprobeInstaller from "@ffprobe-installer/ffprobe";

const FFMPEG = (ffmpegInstaller as { path?: string })?.path ?? "ffmpeg";
const FFPROBE = (ffprobeInstaller as { path?: string })?.path ?? "ffprobe";

export type ProbeResult = {
  widthPx: number;
  heightPx: number;
  durationSec: number;
};

function runCmd(cmd: string, args: string[]): Promise<{ stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args);
    let stdout = "";
    let stderr = "";
    p.stdout.on("data", (d) => (stdout += d.toString()));
    p.stderr.on("data", (d) => (stderr += d.toString()));
    p.on("error", reject);
    p.on("close", (code) => {
      if (code === 0) resolve({ stdout, stderr });
      else reject(new Error(`${cmd} exited ${code}: ${stderr.slice(-500)}`));
    });
  });
}

export async function ffprobe(input: string): Promise<ProbeResult> {
  const { stdout } = await runCmd(FFPROBE, [
    "-v",
    "error",
    "-print_format",
    "json",
    "-show_streams",
    "-show_format",
    input,
  ]);
  const data = JSON.parse(stdout) as {
    streams?: Array<{ codec_type?: string; width?: number; height?: number; duration?: string }>;
    format?: { duration?: string };
  };
  const vStream = data.streams?.find((s) => s.codec_type === "video");
  const widthPx = vStream?.width ?? 0;
  const heightPx = vStream?.height ?? 0;
  const durationSec = parseFloat(
    data.format?.duration ?? vStream?.duration ?? "0",
  );
  return { widthPx, heightPx, durationSec };
}

export async function fetchToTemp(url: string, ext: string): Promise<{ path: string; dir: string; cleanup: () => Promise<void> }> {
  const dir = await mkdtemp(join(tmpdir(), "nf-"));
  const path = join(dir, `in${ext}`);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch ${url}: ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  await writeFile(path, buf);
  return {
    path,
    dir,
    cleanup: async () => {
      await rm(dir, { recursive: true, force: true });
    },
  };
}

export async function runFfmpegCrop(opts: {
  input: string;
  output: string;
  xPx: number;
  yPx: number;
  widthPx: number;
  heightPx: number;
}): Promise<void> {
  await runCmd(FFMPEG, [
    "-y",
    "-i",
    opts.input,
    "-vf",
    `crop=${opts.widthPx}:${opts.heightPx}:${opts.xPx}:${opts.yPx}`,
    opts.output,
  ]);
}

export async function runFfmpegExtractFrame(opts: {
  input: string;
  output: string;
  timestampSec: number;
}): Promise<void> {
  await runCmd(FFMPEG, [
    "-y",
    "-ss",
    opts.timestampSec.toString(),
    "-i",
    opts.input,
    "-frames:v",
    "1",
    "-q:v",
    "2",
    opts.output,
  ]);
}

export async function readFileBuffer(path: string): Promise<Buffer> {
  return await readFile(path);
}

export function parseTimestamp(value: string, durationSec: number): number {
  const trimmed = (value ?? "").trim();
  if (!trimmed) return 0;
  if (trimmed.endsWith("%")) {
    const pct = parseFloat(trimmed.slice(0, -1));
    if (Number.isFinite(pct)) return Math.max(0, (pct / 100) * durationSec);
  }
  const sec = parseFloat(trimmed);
  return Number.isFinite(sec) ? Math.max(0, sec) : 0;
}
