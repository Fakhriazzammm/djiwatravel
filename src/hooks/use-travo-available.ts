import { useEffect, useState } from "react";
import { getTravoEntry } from "@/lib/trip-assistant.fn";

/** True once the server says Travo is on (Admin switch and provider key); false until then and on any failure. */
export function useTravoAvailable(): boolean {
  const [available, setAvailable] = useState(false);
  useEffect(() => {
    let cancelled = false;
    void getTravoEntry()
      .then((result) => !cancelled && setAvailable(Boolean(result.available)))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);
  return available;
}
