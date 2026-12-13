"use client";

import { useCallback, useEffect, useRef } from "react";
import { postCheckoutStatus } from "@/lib/checkout-messages";
import type { CheckoutSession, CheckoutStep } from "@/types/checkout";

export function useCheckoutMessages(
  session: CheckoutSession | null,
  step: CheckoutStep,
  requestedOrigin: string | null
) {
  const sessionId = session?.sessionId;
  const allowedOrigin = session?.metadata?.allowedOrigin;
  const lastMessage = useRef("");

  useEffect(() => {
    if (!sessionId || (step !== "success" && step !== "cancelled")) return;
    const key = `${sessionId}:${step}`;
    if (lastMessage.current === key) return;
    if (postCheckoutStatus(step === "success" ? "SUCCESS" : "CANCELLED", allowedOrigin, requestedOrigin)) {
      lastMessage.current = key;
    }
  }, [sessionId, step, allowedOrigin, requestedOrigin]);

  return useCallback(
    () => Boolean(sessionId) && postCheckoutStatus("CLOSED", allowedOrigin, requestedOrigin),
    [sessionId, allowedOrigin, requestedOrigin]
  );
}
