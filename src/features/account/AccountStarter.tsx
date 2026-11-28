"use client";

import { useEffect } from "react";
import { startAccount } from "./store";

/** Démarre l'écoute de la session sur toutes les pages (synchronisation en arrière-plan). Ne rend rien. */
export function AccountStarter() {
  useEffect(() => startAccount(), []);
  return null;
}
