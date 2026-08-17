import { tool } from "ai";
import { z } from "zod";
import { exec } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { assertCommandInScope } from "../scope";
import type { HuntContext } from "../context";

const WORKDIR = mkdtempSync(join(tmpdir(), "bughunter-"));

const BLOCKED = /\b(rm\s+-rf\s+\/|mkfs|dd\s+if=|:(){ :\|:& };:|shutdown|reboot|killall\s+(node|bun|vite))\b/i;

export function createShellTool(ctx: HuntContext) {
  return tool({
    description: `Exécute une commande shell dans un terminal sandboxé (Debian). Arsenal PRO pré-installé: nmap (ports/services), naabu (port scan rapide), nuclei (9000+ templates CVE/misconfig/exposed-panels — mets à jour avec 'nuclei -update-templates'), nikto (web server scan), sqlmap (SQLi auto — utilise --batch --risk=1 --level=1 pour rester non-destructif), dalfox (XSS), ffuf (fuzzing web — wordlists dans /opt/SecLists), gobuster (dirs/dns), dirsearch, arjun (découverte de params HTTP), katana (crawler nouvelle gen), subfinder (sous-domaines), httpx (probe HTTP), whatweb (fingerprint techno), hydra (bruteforce — UNIQUEMENT si le programme l'autorise explicitement), wapiti (scanner de vulns), curl, dig, host, whois, openssl, git, python3, pip, node, bun, jq. Wordlists: /opt/SecLists (Discovery/Web-Content pour les chemins, Discovery/DNS pour les sous-domaines). Tu peux installer d'autres outils via 'pip install', 'npm i -g', 'go install' (PATH inclut /usr/local/go/bin et ~/go/bin) ou télécharger des binaires dans ${WORKDIR}. Toute commande visant un hôte hors du scope du programme est refusée. Timeout 120s par commande — pour les scans longs (nuclei, sqlmap, ffuf sur de grosses listes), lance-les en arrière-plan avec nohup + fichier de sortie, puis poll le fichier.`,
    inputSchema: z.object({
      command: z.string().describe("La commande shell à exécuter"),
      reason: z.string().describe("Pourquoi tu lances cette commande (1 phrase)"),
    }),
    execute: async ({ command, reason }) => {
      if (BLOCKED.test(command)) {
        return { error: "Commande destructive bloquée par le sandbox.", command };
      }
      try {
        assertCommandInScope(command, ctx.scope, ctx.outOfScope);
      } catch (e) {
        return { error: (e as Error).message, command };
      }
      const started = Date.now();
      try {
        const out = await new Promise<{ stdout: string; stderr: string; code: number }>((resolve) => {
          exec(
            command,
            { cwd: WORKDIR, timeout: 120_000, maxBuffer: 4 * 1024 * 1024, shell: "/bin/bash" },
            (error, stdout, stderr) => {
              resolve({
                stdout: stdout.slice(0, 60_000),
                stderr: stderr.slice(0, 10_000),
                code: error && typeof error.code === "number" ? error.code : 0,
              });
            },
          );
        });
        return {
          command,
          reason,
          exitCode: out.code,
          durationMs: Date.now() - started,
          stdout: out.stdout || "(vide)",
          stderr: out.stderr || undefined,
        };
      } catch (e) {
        return { error: (e as Error).message, command };
      }
    },
  });
}
