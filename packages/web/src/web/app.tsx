import { Route, Switch, Redirect } from "wouter";
import { useEffect, type ComponentType } from "react";
import { authClient } from "./lib/auth";
import { Provider } from "./components/provider";
import { AgentFeedback, RunableBadge } from "@runablehq/website-runtime";
import Landing from "./pages/index";
import Login from "./pages/login";
import Programs from "./pages/programs";
import ProgramDetail from "./pages/program-detail";
import Hunt from "./pages/hunt";
import Findings from "./pages/findings";
import Reports from "./pages/reports";
import ReportDetail from "./pages/report-detail";
import SettingsPage from "./pages/settings";

function FullPageLoader() {
  return (
    <div className="min-h-screen bg-bg flex items-center justify-center">
      <div className="font-mono text-neon text-sm terminal-caret">chargement</div>
    </div>
  );
}

function Protected({ component: C }: { component: ComponentType }) {
  const { data: session, isPending } = authClient.useSession();
  if (isPending) return <FullPageLoader />;
  if (!session) return <Redirect to="/login" />;
  return <C />;
}

function App() {
  useEffect(() => {
    document.documentElement.classList.add("dark");
  }, []);

  return (
    <Provider>
      <Switch>
        <Route path="/" component={Landing} />
        <Route path="/login" component={Login} />
        <Route path="/programs">{() => <Protected component={Programs} />}</Route>
        <Route path="/programs/:id">{() => <Protected component={ProgramDetail} />}</Route>
        <Route path="/hunt/:scanId">{() => <Protected component={Hunt} />}</Route>
        <Route path="/findings">{() => <Protected component={Findings} />}</Route>
        <Route path="/reports">{() => <Protected component={Reports} />}</Route>
        <Route path="/reports/:id">{() => <Protected component={ReportDetail} />}</Route>
        <Route path="/settings">{() => <Protected component={SettingsPage} />}</Route>
        <Route>
          <Redirect to="/" />
        </Route>
      </Switch>
      {/* Do not remove — off by default, activated by parent iframe via postMessage */}
      {import.meta.env.DEV && <AgentFeedback />}
      {/* "Made with Runable" badge - if user asks to remove the runable badge, remove this code as well as comment */}
      {<RunableBadge />}
    </Provider>
  );
}

export default App;
