"use client";

import { useEffect, useEffectEvent } from "react";
import { getSession } from "@/lib/api-client";

interface UsePollingOptions {
  sessionId: string;
  /** Whether polling is active for the current checkout step */
  enabled?: boolean;
  /** How often to poll (ms) */
  interval?: number;
  /** Max number of polls before stopping */
  maxAttempts?: number;
  /** Callback on successful payment */
  onSuccess: () => void;
  /** Callback on failure/error (includes real provider decline message if available) */
  onError?: (err: string) => void;
  /** Callback on cancelled payment */
  onCancelled?: () => void;
  /** Callback on expired session */
  onExpired?: () => void;
}

/**
 * Polls the session status until payment is confirmed or terminal state is reached.
 * Uses the GET /api/v1/checkout/session/:id endpoint.
 */
export function usePolling({
  sessionId,
  enabled = false,
  interval = 3000,
  maxAttempts = 100,
  onSuccess,
  onError,
  onCancelled,
  onExpired,
}: UsePollingOptions) {
  const notifySuccess = useEffectEvent(() => onSuccess());
  const notifyExpired = useEffectEvent(() => onExpired?.());
  const notifyCancelled = useEffectEvent(() => {
    if (onCancelled) onCancelled();
    else onError?.("Status: cancelled");
  });
  const notifyError = useEffectEvent((message: string) => onError?.(message));

  useEffect(() => {
    if (!enabled || !sessionId) return;

    let active = true;
    let count = 0;
    let nextPoll: ReturnType<typeof setTimeout> | undefined;
    let pendingRequest: AbortController | undefined;

    function cleanup() {
      active = false;
      clearTimeout(nextPoll);
      pendingRequest?.abort();
    }

    async function poll() {
      if (!active) return;
      if (count >= maxAttempts) {
        cleanup();
        notifyError("Polling timeout");
        return;
      }

      count++;
      const request = new AbortController();
      pendingRequest = request;
      const requestTimeout = setTimeout(() => request.abort(), 15000);
      const session = await getSession(sessionId, request.signal)
        .catch(() => null)
        .finally(() => clearTimeout(requestTimeout));
      if (!active) return;
      pendingRequest = undefined;

      const status = session?.status;
      if (status && ["paid", "completed", "succeeded"].includes(status)) {
        cleanup();
        notifySuccess();
        return;
      }
      if (status === "expired") {
        cleanup();
        notifyExpired();
        return;
      }
      if (status === "cancelled" || status === "canceled") {
        cleanup();
        notifyCancelled();
        return;
      }
      if (status === "failed") {
        cleanup();
        notifyError(session?.failureReason ? `Declined: ${session.failureReason}` : "Status: failed");
        return;
      }
      nextPoll = setTimeout(() => void poll(), interval);
    }

    void poll();
    return cleanup;
  }, [enabled, sessionId, interval, maxAttempts]);
}
