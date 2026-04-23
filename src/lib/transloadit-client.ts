"use client";

/**
 * Browser-side Transloadit uploader. Calls our signing endpoint for signed
 * params, POSTs the file to Transloadit, polls the Assembly status, returns
 * the first public URL.
 */
export async function uploadFileViaTransloadit(
  file: File,
  opts: { template: "upload" } = { template: "upload" },
): Promise<{ url: string; assemblyId: string }> {
  const signRes = await fetch("/api/transloadit/sign", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ template: opts.template }),
  });
  if (!signRes.ok) {
    throw new Error(`Failed to sign upload: ${signRes.status}`);
  }
  const { params, signature } = (await signRes.json()) as {
    params: string;
    signature: string;
  };

  const form = new FormData();
  form.append("params", params);
  form.append("signature", signature);
  form.append("file", file);

  const createRes = await fetch("https://api2.transloadit.com/assemblies", {
    method: "POST",
    body: form,
  });
  const createBody = await createRes.text();
  let created: {
    assembly_ssl_url?: string;
    assembly_id?: string;
    error?: string;
    message?: string;
  } = {};
  try {
    created = JSON.parse(createBody);
  } catch {
    // fall through
  }
  if (!createRes.ok || created.error) {
    const detail =
      created.error || created.message || createBody.slice(0, 400);
    throw new Error(`Transloadit ${createRes.status}: ${detail}`);
  }
  const statusUrl = created.assembly_ssl_url;
  const assemblyId = created.assembly_id;
  if (!statusUrl || !assemblyId) {
    throw new Error("Missing assembly URL");
  }

  const started = Date.now();
  const timeoutMs = 120_000;
  while (Date.now() - started < timeoutMs) {
    const s = await fetch(statusUrl);
    if (!s.ok) throw new Error(`Assembly poll failed: ${s.status}`);
    const body = (await s.json()) as {
      ok?: string;
      error?: string;
      message?: string;
      results?: Record<string, Array<{ ssl_url?: string; url?: string }>>;
      uploads?: Array<{ ssl_url?: string; url?: string }>;
    };
    if (body.error) throw new Error(body.error + (body.message ? `: ${body.message}` : ""));
    if (body.ok === "ASSEMBLY_COMPLETED") {
      const results = body.results ?? {};
      const firstKey = Object.keys(results)[0];
      const first = firstKey ? results[firstKey]?.[0] : undefined;
      const url =
        first?.ssl_url ??
        first?.url ??
        body.uploads?.[0]?.ssl_url ??
        body.uploads?.[0]?.url;
      if (!url) throw new Error("Upload completed with no URL");
      return { url, assemblyId };
    }
    await new Promise((r) => setTimeout(r, 1500));
  }
  throw new Error("Upload timed out");
}
