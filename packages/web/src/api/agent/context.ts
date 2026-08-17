/** Shared per-hunt context passed to every tool: the program scope + scan identity. */
export interface HuntContext {
  scope: string[];
  outOfScope: string[];
  programId: string;
  scanId: string;
  userId: string;
}

export const BENIGN_INSTALL_NOTE =
  "Tu peux installer des paquets (pip, npm) si nécessaire pour l'analyse.";
