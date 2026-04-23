import crypto from "node:crypto";

export async function uploadBufferToTransloadit(opts: {
  buffer: Buffer;
  filename: string;
  contentType: string;
  templateId?: string;
}): Promise<string> {
  const authKey = process.env.TRANSLOADIT_AUTH_KEY;
  const authSecret = process.env.TRANSLOADIT_AUTH_SECRET;
  const templateId = opts.templateId ?? process.env.TRANSLOADIT_TEMPLATE_UPLOAD;
  if (!authKey || !authSecret) {
    throw new Error("TRANSLOADIT credentials missing");
  }
  if (!templateId) {
    throw new Error("TRANSLOADIT_TEMPLATE_UPLOAD not set");
  }

  const d = new Date(Date.now() + 60 * 60_000);
  const pad = (n: number) => String(n).padStart(2, "0");
  const expires =
    `${d.getUTCFullYear()}/${pad(d.getUTCMonth() + 1)}/${pad(d.getUTCDate())} ` +
    `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}+00:00`;

  const paramsObj = {
    auth: { key: authKey, expires },
    template_id: templateId,
    fields: { source: "nextflow-task" },
  };
  const params = JSON.stringify(paramsObj);
  const signature =
    "sha384:" +
    crypto.createHmac("sha384", authSecret).update(params).digest("hex");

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
    throw new Error(`Transloadit upload HTTP ${res.status}: ${await res.text()}`);
  }
  const created = (await res.json()) as {
    assembly_ssl_url?: string;
    error?: string;
  };
  if (created.error) throw new Error(`Transloadit error: ${created.error}`);
  if (!created.assembly_ssl_url) throw new Error("No assembly URL");

  const started = Date.now();
  while (Date.now() - started < 120_000) {
    const s = await fetch(created.assembly_ssl_url);
    if (!s.ok) throw new Error(`Assembly poll failed: ${s.status}`);
    const body = (await s.json()) as {
      ok?: string;
      error?: string;
      results?: Record<string, Array<{ ssl_url?: string; url?: string }>>;
    };
    if (body.error) throw new Error(`Transloadit: ${body.error}`);
    if (body.ok === "ASSEMBLY_COMPLETED") {
      const results = body.results ?? {};
      const firstKey = Object.keys(results)[0];
      const first = firstKey ? results[firstKey]?.[0] : undefined;
      const url = first?.ssl_url ?? first?.url;
      if (!url) throw new Error("Completed but no URL");
      return url;
    }
    await new Promise((r) => setTimeout(r, 1500));
  }
  throw new Error("Transloadit assembly timed out");
}
