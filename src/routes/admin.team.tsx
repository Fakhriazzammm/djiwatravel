import { ShieldCheck, UserRound, UsersRound } from "lucide-react";
import { createFileRoute } from "@tanstack/react-router";
import { requireAdmin } from "@/lib/admin-guard";
import { getAdminTeam } from "@/lib/admin-team.fn";
import {
  AdminShell,
  AdminStatStrip,
  AdminSurface,
  SectionHeading,
  StatusPill,
} from "@/components/admin-shell";

export const Route = createFileRoute("/admin/team")({
  beforeLoad: () => requireAdmin(),
  head: () => ({ meta: [{ name: "robots", content: "noindex" }] }),
  loader: async () => ({ team: await getAdminTeam() }),
  component: Page,
});

function Page() {
  const { team } = Route.useLoaderData();
  return (
    <AdminShell title="Team & roles" subtitle="Admin allowlist (read-only)">
      <div className="space-y-3">
        <AdminStatStrip
          columns={3}
          items={[
            {
              label: "Admin aktif",
              value: team.members.length,
              tone: team.members.length > 0 ? "good" : "warn",
            },
            { label: "Sumber", value: "Allowlist", detail: "ADMIN_EMAILS" },
            {
              label: "Undang admin",
              value: team.invite.available ? "Tersedia" : "Belum",
              tone: team.invite.available ? "good" : "neutral",
            },
          ]}
        />

        <AdminSurface className="p-3">
          <div className="flex items-center justify-between gap-2">
            <SectionHeading
              title="Akses konsol admin"
              detail="Berasal dari allowlist server; email ditampilkan dalam bentuk ter-mask."
            />
            <StatusPill tone={team.members.length > 0 ? "good" : "warn"}>
              {team.members.length} admin
            </StatusPill>
          </div>

          {team.empty ? (
            <div className="mt-2.5 flex items-start gap-3 rounded-xl bg-[#fffaf0] p-3">
              <UsersRound className="mt-0.5 size-4 shrink-0 text-[#b87400]" />
              <div>
                <p className="text-sm font-semibold">Belum ada admin terdaftar</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Tanpa allowlist tidak ada yang bisa membuka /admin/*. Setel ADMIN_EMAILS di server
                  lalu restart.
                </p>
              </div>
            </div>
          ) : (
            <>
              <div className="mt-2.5 hidden overflow-hidden rounded-xl border border-border/70 sm:block">
                <table className="w-full text-left text-[13px]">
                  <thead className="bg-secondary/60 text-[11px] text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2 font-medium">Email</th>
                      <th className="px-3 py-2 font-medium">Peran</th>
                      <th className="px-3 py-2 text-right font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70">
                    {team.members.map((member) => (
                      <tr key={member.id}>
                        <td className="px-3 py-2.5 font-semibold">{member.maskedEmail}</td>
                        <td className="px-3 py-2.5 text-muted-foreground">{member.role}</td>
                        <td className="px-3 py-2.5 text-right">
                          <StatusPill tone="good">Aktif</StatusPill>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="mt-2 divide-y divide-border/70 sm:hidden">
                {team.members.map((member) => (
                  <div key={member.id} className="flex min-h-12 items-center gap-3 py-2">
                    <span className="rounded-xl bg-secondary p-2">
                      <UserRound className="size-4 text-brand-red" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-semibold">{member.maskedEmail}</p>
                      <p className="truncate text-[11px] text-muted-foreground">{member.role}</p>
                    </div>
                    <StatusPill tone="good">Aktif</StatusPill>
                  </div>
                ))}
              </div>
            </>
          )}
        </AdminSurface>

        <AdminSurface className="flex items-start gap-3 p-3">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          <div>
            <p className="text-sm font-semibold">
              {team.invite.available ? "Undang admin" : "Undang admin belum tersedia"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {team.invite.available
                ? "Gunakan API manajemen admin untuk menambah anggota."
                : team.invite.reason}
            </p>
          </div>
        </AdminSurface>
      </div>
    </AdminShell>
  );
}
