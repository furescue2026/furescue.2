import { NextResponse } from "next/server";

import { rescuesService } from "@furescue/core";

import { apiError } from "@/lib/admin/api";
import { requireSessionActor } from "@/lib/auth/require-actor";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireSessionActor();
  if (auth.response) return auth.response;
  if (auth.actor.role !== "rescuer") {
    return NextResponse.json(
      { ok: false, error: { code: "FORBIDDEN", message: "Rescuer access required" } },
      { status: 403 },
    );
  }

  const { id } = await params;
  try {
    const { filename, content } = await rescuesService.generateAnalyticsReportPdf(
      id,
      auth.actor,
    );
    const inline = new URL(request.url).searchParams.get("inline") === "1";
    return new NextResponse(content as unknown as BodyInit, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${filename}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return apiError(error, "Could not download this report");
  }
}
