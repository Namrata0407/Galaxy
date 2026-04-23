import { NextResponse } from "next/server";
import { requireUserId } from "@/lib/auth";
import { signAssemblyParams } from "@/lib/transloadit-server";

export async function POST(req: Request) {
  const userId = await requireUserId().catch(() => null);
  if (!userId)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as {
    template?: "upload";
  };
  const templateId =
    (body.template ?? "upload") === "upload"
      ? process.env.TRANSLOADIT_TEMPLATE_UPLOAD
      : process.env.TRANSLOADIT_TEMPLATE_MEDIA_IMPORT;
  if (!templateId) {
    return NextResponse.json(
      { error: "TRANSLOADIT_TEMPLATE_* not configured" },
      { status: 500 },
    );
  }
  try {
    const signed = signAssemblyParams({
      templateId,
      fields: { userId },
    });
    return NextResponse.json(signed);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Sign failed" },
      { status: 500 },
    );
  }
}
