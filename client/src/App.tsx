import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import { AppShell } from "./components/studio/AppShell";
import Dashboard from "./pages/Dashboard";
import Products from "./pages/Products";
import Create from "./pages/Create";
import Project from "./pages/Project";
import Projects from "./pages/Projects";
import Brand from "./pages/Brand";
import NotFound from "./pages/NotFound";

function Router() {
  return (
    <AppShell>
      <Switch>
        <Route path="/" component={Dashboard} />
        <Route path="/produtos" component={Products} />
        <Route path="/criar" component={Create} />
        <Route path="/projetos" component={Projects} />
        <Route path="/projeto/:id" component={Project} />
        <Route path="/marca" component={Brand} />
        <Route path="/404" component={NotFound} />
        <Route component={NotFound} />
      </Switch>
    </AppShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light">
        <TooltipProvider>
          <Toaster position="top-center" richColors />
          <Router />
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
