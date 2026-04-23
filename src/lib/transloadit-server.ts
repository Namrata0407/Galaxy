import "server-only";
import crypto from "node:crypto";

export type SignedAssemblyParams = {
  params: string;
  signature: string;
  expires: string;
};

/**
 * Transloadit requires "YYYY/MM/DD HH:mm:ss+HH:mm" (UTC, slash-separated).
 * ISO 8601 is rejected with HTTP 400.
 */
export function formatTransloaditExpires(timestampMs: number): string {
  const d = new Date(timestampMs);
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    `${d.getUTCFullYear()}/${pad(d.getUTCMonth() + 1)}/${pad(d.getUTCDate())} ` +
    `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}+00:00`
  );
}

/**
 * Sign Transloadit Assembly params for either client-side direct upload or
 * server-side import flow. `templateId` selects the appropriate template.
 */
export function signAssemblyParams(opts: {
  templateId: string;
  fields?: Record<string, string>;
  expiresInMinutes?: number;
}): SignedAssemblyParams {
  const authKey = process.env.TRANSLOADIT_AUTH_KEY;
  const authSecret = process.env.TRANSLOADIT_AUTH_SECRET;
  if (!authKey || !authSecret) {
    throw new Error("TRANSLOADIT_AUTH_KEY / TRANSLOADIT_AUTH_SECRET not set");
  }
  const expires = formatTransloaditExpires(
    Date.now() + (opts.expiresInMinutes ?? 60) * 60_000,
  );

  const paramsObj: Record<string, unknown> = {
    auth: { key: authKey, expires },
    template_id: opts.templateId,
    fields: opts.fields ?? {},
  };
  const params = JSON.stringify(paramsObj);
  const signature =
    "sha384:" +
    crypto.createHmac("sha384", authSecret).update(params).digest("hex");
  return { params, signature, expires };
}

/**
 * Upload a Buffer (from a Trigger.dev task that already produced a file)
 * directly to Transloadit via the Assembly API. Waits for assembly
 * completion and returns the first public URL.
 */
export async function uploadBufferToTransloadit(opts: {
  buffer: Buffer;
  filename: string;
  contentType: string;
  templateId: string;
}): Promise<string> {
  const { params, signature } = signAssemblyParams({
    templateId: opts.templateId,
  });
  const form = new FormData();
  form.append("params", params);
  form.append("signature", signature);
  form.append(
    "file",
    new Blob([new Uint8Array(opts.buffer)], { type: opts.contentType }),
    opts.filename,
  );

  const res = await fetch("https://api2.transloadit.com/assemblies", {
    method: "POST",
    body: form,
  });
  if (!res.ok) {
    throw new Error(`Transloadit upload failed: ${res.status} ${await res.text()}`);
  }
  const created = (await res.json()) as {
    assembly_ssl_url?: string;
    error?: string;
  };
  if (created.error) {
    throw new Error(`Transloadit assembly error: ${created.error}`);
  }
  const statusUrl = created.assembly_ssl_url;
  if (!statusUrl) throw new Error("Transloadit returned no assembly URL");

  const started = Date.now();
  const timeoutMs = 120_000;
  while (Date.now() - started < timeoutMs) {
    const s = await fetch(statusUrl);
    if (!s.ok) throw new Error(`Transloadit status fetch failed: ${s.status}`);
    const body = (await s.json()) as {
      ok?: string;
      error?: string;
      results?: Record<string, Array<{ ssl_url?: string; url?: string }>>;
    };
    if (body.error) throw new Error(`Transloadit error: ${body.error}`);
    if (body.ok === "ASSEMBLY_COMPLETED") {
      const results = body.results ?? {};
      const firstResultKey = Object.keys(results)[0];
      const first = firstResultKey ? results[firstResultKey]?.[0] : undefined;
      const url = first?.ssl_url ?? first?.url;
      if (!url) throw new Error("Transloadit completed with no result URL");
      return url;
    }
    await new Promise((r) => setTimeout(r, 1500));
  }
  throw new Error("Transloadit assembly timed out");
}
