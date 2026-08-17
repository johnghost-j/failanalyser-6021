// Entry point referenced by index.html — composition only, real bootstrap
// lives in __main.tsx (template-managed).
import { authClient } from "./lib/auth";

await authClient.managedAuth.handleRedirect();

import "./__main";
