/**
 * Fire-and-forget background work for provider webhooks.
 *
 * Firsty's docs (documentation/concepts/webhooks, "Troubleshooting deliveries") time out a delivery
 * that does slow work before answering: answer `2xx` first, then do the work asynchronously. This
 * helper runs that work without holding the response.
 *
 * There is deliberately no `waitUntil`: the runtime is Nitro/Node on a long-lived VPS process, not a
 * serverless function whose event loop is frozen when the handler returns. Concurrency with a Firsty
 * retry or the reconcile timer is accepted without a lock because every worker is idempotent — package
 * rows are upserted per `package_reference`, usage is stored as a running total, order status updates
 * are guarded (`status <> 'READY'`, `status = 'PROVISIONING'`), and the event log inserts with
 * `on conflict do nothing`. A failed unit of work is never recorded as done, so the reconcile timer is
 * the recovery path once Firsty stops retrying after a `2xx`.
 */

const pendingTasks = new Set<Promise<unknown>>();

export function runDetached(label: string, work: () => Promise<unknown>): void {
  const task = Promise.resolve()
    .then(work)
    .catch((error: unknown) => {
      // Never log the payload: activation data must not leak into logs.
      console.error("[firsty] background failed", {
        label,
        message: error instanceof Error ? error.message.slice(0, 200) : "unknown",
      });
    })
    .finally(() => {
      pendingTasks.delete(task);
    });
  pendingTasks.add(task);
}

/** Test helper: resolves once every detached job has settled. */
export async function whenDetachedIdle(): Promise<void> {
  while (pendingTasks.size > 0) {
    await Promise.all(pendingTasks);
  }
}
