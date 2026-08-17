# BugHunter AI — Plan & Progress

## Vision
Agent IA autonome de bug bounty (style HackerOne). L'user donne un scope (domaines autorisés),
l'agent fait recon → scan → test de vulns → PoC → rapport de divulgation responsable prêt à envoyer.

## Décisions (preflight répondu)
- Outils: TOUS — crawler, navigateur headless (Playwright), analyse JS/secrets, fuzzing,
  scans passifs (headers/cookies/TLS/CORS), scan actif (XSS/SQLi/SSRF/IDOR non-destructif)
- Exécution: terminal sandboxé (shell + outils CLI), exécution Python
- Rapport HackerOne auto (titre, CVSS, repro steps, PoC, impact, remédiation)
- Dashboard vulns + gestion programmes/scope
- Modèle: claude-sonnet-4.6 via AI Gateway
- Auth: Better Auth, Google managed + email/password

## Arsenal installé (système, /usr/local/bin + /opt)
- nmap 7.95, naabu 2.3.4 (port scan), nuclei 3.4.7 (+templates), nikto 2.6.1
- sqlmap 1.9.6, dalfox 2.11 (XSS), wapiti 3.3.1, ffuf 2.1, gobuster, dirsearch, arjun (params)
- katana 1.1.3 (crawler), subfinder 2.7.1 (sous-domaines), httpx, whatweb, hydra
- SecLists /opt/SecLists (wordlists), Playwright chromium installé (~/.cache/ms-playwright)
- Go 1.24.5 dans /usr/local/go (PATH ajouté dans ~/.bashrc + /etc/profile.d/gotools.sh)
- Fix dpkg: ca-certificates-java cassé → mkdir /etc/ssl/certs/java

## Progress
- [x] app_init (scaffold bughunter-ai)
- [x] deps + playwright chromium
- [x] design.md
- [x] auth (better-auth + managed google + email/pwd) + schema + db:push
- [x] schema métier (programs/scans/findings/reports) + db:push
- [x] agent tools (shell/python/http/browser/analysis/passive/vuln/findings)
- [x] routes oRPC (programs, scans, findings CRUD)
- [x] chat streaming endpoint /api/agent/messages
- [x] UI pages (landing/login/programs/program-detail/hunt/findings/reports/report-detail)
- [x] arsenal outils pro installé + description shell tool mise à jour
- [x] build + fix erreurs
- [x] run + vérif E2E + deliver

## Réimport (16 août 2026)
- Nouveau scaffold app_init /home/user/bughunter-ai, code métier copié 1:1 depuis github.com/johnghost-j/failldetector-8507
- DB Turso fraîche + db:push, build OK, serveur dev port 4200 OK
- Arsenal réinstallé (Go 1.25 toolchain auto, GOCACHE sur /home car /tmp tmpfs 2Go)
- versions maj: nuclei 3.11.1, subfinder 2.15.0, ffuf 2.1, dalfox 2.13, katana 1.7, naabu latest

## Notes
- Serveur dev: tmux session "bughunter", port 4200
- Scope enforcement: scope.ts (assertInScope sur toutes les tools réseau)
