// Einstieg der Oberfläche. Seit B-002 (#41) nur noch Zusammenbau: Sitzung (appSession.ts),
// Anmeldung (account.tsx) und Arbeitsbereich (workspace.tsx) liegen in eigenen Modulen.
import { createRoot } from 'react-dom/client';
import { LoginPage } from './account';
import { useAppSession } from './appSession';
import { Workspace } from './workspace';
import './style.css';

function App() {
  const { account, setAccount, loading, message, endSession } = useAppSession();
  if (loading) return <main className="login-shell"><p role="status">ExpenseFlow wird geladen …</p></main>;
  if (!account) return <LoginPage message={message} onSession={setAccount} />;
  return <Workspace account={account} onSession={setAccount} onEnd={endSession} />;
}

createRoot(document.getElementById('root')!).render(<App />);
