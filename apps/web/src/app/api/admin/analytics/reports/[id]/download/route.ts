import { NextResponse } from "next/server";

import { analyticsService } from "@furescue/core";

import { apiError, requireAdminActor } from "@/lib/admin/api";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdminActor();
  if (auth.response) return auth.response;

  const { id } = await params;

  try {
    const { filename, content } = await analyticsService.generateReportPdf(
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
