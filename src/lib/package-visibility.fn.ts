import { createServerFn } from "@tanstack/react-start";

export const setCatalogPackageVisibility = createServerFn({ method: "POST" })
  .validator((data: { packageCode: string; hidden: boolean }) => {
    const packageCode = String(data?.packageCode ?? "").trim();
    if (!packageCode || packageCode.length > 120) throw new Error("Kode paket tidak valid");
    return { packageCode, hidden: data.hidden === true };
  })
  .handler(async ({ data }) => {
    const { requireAdmin } = await import("@/lib/admin-guard");
    await requireAdmin();
    const { setAdminPackageHidden } = await import("./package-visibility.server");
    const { getAdminEmail } = await import("@/lib/admin-guard.server");
    const actor = (await getAdminEmail().catch(() => null)) ?? "unknown-admin";
    await setAdminPackageHidden({ ...data, actor });
    const { clearResellerCatalogCache } = await import("./reseller-catalog-cache");
    clearResellerCatalogCache();
    return { ok: true as const };
  });

export const setCatalogPackageSubscribable = createServerFn({ method: "POST" })
  .validator((data: { packageCode: string; subscribable: boolean }) => {
    const packageCode = String(data?.packageCode ?? "").trim();
    if (!packageCode || packageCode.length > 120) throw new Error("Kode paket tidak valid");
    return { packageCode, subscribable: data.subscribable === true };
  })
  .handler(async ({ data }) => {
    const { requireAdmin } = await import("@/lib/admin-guard");
    await requireAdmin();
    const { setPackageSubscribable } = await import("./package-visibility.server");
    const { getAdminEmail } = await import("@/lib/admin-guard.server");
    const actor = (await getAdminEmail().catch(() => null)) ?? "unknown-admin";
    await setPackageSubscribable({ ...data, actor });
    return { ok: true as const };
  });

export const setAllCatalogPackagesSubscribable = createServerFn({ method: "POST" })
  .validator((data: { subscribable: boolean }) => ({ subscribable: data?.subscribable === true }))
  .handler(async ({ data }) => {
    const { requireAdmin } = await import("@/lib/admin-guard");
    await requireAdmin();
    const { setAllPackagesSubscribable } = await import("./package-visibility.server");
    const { getResellerCatalog } = await import("./reseller-catalog-cache");
    const { isFirstyPackageCode } = await import("./firsty-catalog");
    const { getAdminEmail } = await import("@/lib/admin-guard.server");
    const actor = (await getAdminEmail().catch(() => null)) ?? "unknown-admin";
    const catalog = await getResellerCatalog();
    const packageCodes = catalog.packages
      .map((p) => p.packageCode)
      .filter((code) => isFirstyPackageCode(code));
    const count = await setAllPackagesSubscribable({
      packageCodes,
      subscribable: data.subscribable,
      actor,
    });
    return { count };
  });
