import { NextRequest, NextResponse } from "next/server";
import { buildApiV1Url } from "@/lib/api-client";

type RouteContext = { params: Promise<{ urlCode: string }> };

const noStore = { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" };

function problem(status: number, message: string) {
  return NextResponse.json({ success: false, error: { message } }, { status, headers: noStore });
}

async function forward(urlCode: string, init?: RequestInit) {
  if (!/^[a-f0-9]{32}$/.test(urlCode)) return problem(404, "Payment link unavailable.");

  const api = process.env.API_URL || process.env.NEXT_PUBLIC_API_URL || "https://api.xpay.expert";
  const path = `/payment-links/${urlCode}${init?.method === "POST" ? "/redeem" : ""}`;
  try {
    const response = await fetch(buildApiV1Url(path, api), {
      ...init,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(12_000),
    });
    const payload: unknown = await response.json();
    return NextResponse.json(payload, { status: response.status, headers: noStore });
  } catch {
    return problem(502, "Unable to reach the payment service. Please try again.");
  }
}

export async function GET(_request: NextRequest, { params }: RouteContext) {
  return forward((await params).urlCode);
}

export async function POST(request: NextRequest, { params }: RouteContext) {
  const key = request.headers.get("idempotency-key") || "";
  if (!/^[A-Za-z0-9_-]{16,128}$/.test(key)) return problem(400, "Invalid request identifier.");

  const reader = request.body?.getReader();
  if (!reader) return problem(400, "Invalid redemption.");
  const decoder = new TextDecoder();
  let body = "";
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 256) {
        await reader.cancel();
        return problem(413, "Invalid redemption.");
      }
      body += decoder.decode(value, { stream: true });
    }
    body += decoder.decode();
  } catch {
    return problem(400, "Invalid redemption.");
  } finally {
    reader.releaseLock();
  }
  return forward((await params).urlCode, {
    method: "POST",
    headers: { "Content-Type": "application/json", "Idempotency-Key": key },
    body,
  });
}
