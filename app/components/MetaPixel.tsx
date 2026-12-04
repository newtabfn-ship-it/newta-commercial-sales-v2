"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { ADVERTISING_EVENT, ADVERTISING_KEY, metaController } from "@/lib/metaPixel";

export default function MetaPixel({ production }: { production: boolean }) {
  const pathname = usePathname();
  const query = useSearchParams().toString();
  useEffect(() => {
    const controller = metaController(window, document, production);
    const update = () => controller.update();
    const storage = (event: StorageEvent) => {
      if (event.key === ADVERTISING_KEY || event.key === null) update();
    };
    window.addEventListener(ADVERTISING_EVENT, update);
    window.addEventListener("storage", storage);
    window.addEventListener("hashchange", update);
    update();
    return () => {
      window.removeEventListener(ADVERTISING_EVENT, update);
      window.removeEventListener("storage", storage);
      window.removeEventListener("hashchange", update);
      controller.pause();
    };
  }, [pathname, query, production]);
  return null;
}
