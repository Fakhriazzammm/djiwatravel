import { requireAdmin } from "./admin-guard";
import {
  fetchEurToIdr,
  fetchFirstyBalance,
  fetchFirstyPlans,
  fetchFirstyPriceList,
  firstyEnvironment,
} from "./firsty";
import { firstyOrderFeeEur, firstyActiveFeeEur } from "./firsty-catalog";
import { activeEsimProvider } from "./esim-provider";

export type AdminFirstyOps =
  | { state: "inactive" }
  | { state: "error"; environment: "test" | "live"; message: string }
  | {
      state: "ok";
      environment: "test" | "live";
      /** Firsty is only what new sales use when ESIM_PROVIDER=firsty. */
      sellingActive: boolean;
      availableEur: number;
      heldEur: number;
      availableIdr: number;
      eurToIdr: number;
      orderFeeEur: number;
      activeFeeEur: number;
      rateCardOn: string;
      ratedCountries: number;
      planCount: number;
    };

const configured = () =>
  Boolean(process.env["FIRSTY_CLIENT_ID"]?.trim() && process.env["FIRSTY_CLIENT_SECRET"]?.trim());

/** Everything Admin needs to judge Firsty at a glance; every number is read live (cached 30 min). */
export async function readAdminFirstyOpsHandler(): Promise<AdminFirstyOps> {
  await requireAdmin();
  if (!configured()) return { state: "inactive" };
  const environment = firstyEnvironment();
  try {
    const [balance, priceList, plans, eurToIdr] = await Promise.all([
      fetchFirstyBalance(),
      fetchFirstyPriceList(),
      fetchFirstyPlans(),
      fetchEurToIdr(),
    ]);
    return {
      state: "ok",
      environment,
      sellingActive: activeEsimProvider() === "firsty",
      availableEur: balance.availableEur,
      heldEur: balance.reservedEur,
      availableIdr: Math.round(balance.availableEur * eurToIdr),
      eurToIdr,
      orderFeeEur: firstyOrderFeeEur(priceList),
      activeFeeEur: firstyActiveFeeEur(priceList),
      rateCardOn: priceList.on,
      ratedCountries: priceList.dataUsageRates.length,
      planCount: plans.length,
    };
  } catch (error) {
    console.error("[admin] firsty ops unreadable", error instanceof Error ? error.message : error);
    return { state: "error", environment, message: "Firsty tidak terbaca. Cek kredensial dan jaringan." };
  }
}
