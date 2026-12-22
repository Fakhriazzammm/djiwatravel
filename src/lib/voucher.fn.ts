import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

// RPC declarations must be visible to the client compiler; implementations stay server-only.
const passthrough = (data: unknown) => data;

const listInput = z.object({ packageCode: z.string().trim().min(1).max(160) });
const checkInput = listInput.extend({
  code: z.string().trim().min(1).max(40),
  email: z.string().trim().max(254).optional(),
});

export const listCheckoutVouchers = createServerFn({ method: "GET" })
  .validator((data: unknown) => listInput.parse(data))
  .handler(async ({ data }) => {
    const { listCheckoutVouchersHandler } = await import("./voucher.server");
    return listCheckoutVouchersHandler({ data: { ...data, product: "esim" } });
  });

export const checkVoucher = createServerFn({ method: "POST" })
  .validator((data: unknown) => checkInput.parse(data))
  .handler(async ({ data }) => {
    const { checkVoucherHandler } = await import("./voucher.server");
    return checkVoucherHandler({ data: { ...data, product: "esim" } });
  });

export const getAdminVouchers = createServerFn({ method: "GET" }).handler(async () => {
  const { getAdminVouchersHandler } = await import("./voucher.server");
  return getAdminVouchersHandler();
});

export const saveAdminVoucher = createServerFn({ method: "POST" })
  .validator(passthrough)
  .handler(async ({ data }) => {
    const { saveAdminVoucherHandler } = await import("./voucher.server");
    return saveAdminVoucherHandler({ data });
  });
