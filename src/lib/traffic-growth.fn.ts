import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const addTrafficAnnotation = createServerFn({ method: "POST" })
  .validator(
    z.object({
      day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      label: z.string().trim().min(2).max(80),
    }),
  )
  .handler(async ({ data }) => {
    const { addTrafficAnnotationHandler } = await import("./traffic-growth.server");
    return addTrafficAnnotationHandler(data);
  });

export const deleteTrafficAnnotation = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data }) => {
    const { deleteTrafficAnnotationHandler } = await import("./traffic-growth.server");
    return deleteTrafficAnnotationHandler(data.id);
  });
