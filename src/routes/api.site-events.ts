import { createFileRoute } from "@tanstack/react-router";

const MAX_BODY_BYTES = 2048;

export const Route = createFileRoute("/api/site-events")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const headers = { "Cache-Control": "no-store" };
        try {
          const text = await request.text();
          if (text.length > MAX_BODY_BYTES) {
            return Response.json({ error: "Terlalu besar" }, { status: 413, headers });
          }
          const { recordSiteEvent } = await import("@/lib/site-events.server");
          const { resolveOptionalCustomerSession } = await import("@/lib/guest-session");
          const { requireBetterAuthUser } = await import("@/lib/customer-profile.server");
          // Ownership comes from the verified session only; a failed lookup means anonymous.
          const body: unknown = JSON.parse(text);
          const consented =
            typeof body === "object" && body !== null && "visitorId" in body && !!body.visitorId;
          const member = consented
            ? await resolveOptionalCustomerSession(
                request.headers.get("cookie") ?? "",
                requireBetterAuthUser,
              ).catch(() => null)
            : null;
          return Response.json(
            await recordSiteEvent(
              body,
              request.headers.get("cf-ipcountry") ?? request.headers.get("x-vercel-ip-country"),
              member?.id ?? null,
              request.headers.get("user-agent"),
            ),
            { headers },
          );
        } catch {
          return Response.json({ error: "Event tidak valid" }, { status: 400, headers });
        }
      },
    },
  },
});
