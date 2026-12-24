import { ArrowLeft } from 'lucide-react';
import { LokBrandLogo } from '../branding/LokBrandMark';
import { ThemeToggle } from '../ThemeToggle';
import { PasswordGeneratorView } from './PasswordGeneratorView';

/** No auth, sync, telemetry, or persistence. The route is a separate document
 * so previously loaded public analytics cannot access the generated secret. */
export function PublicGeneratorPage() {
  return <div className="min-h-screen bg-white dark:bg-[#050505] text-[#090909] dark:text-white">
    <header className="flex items-center justify-between gap-4 border-b border-current/10 px-5 py-4 sm:px-12">
      <a href="/" className="flex items-center gap-4" aria-label="L.O.K home"><LokBrandLogo size="md" /><span className="flex items-center gap-2 text-sm"><ArrowLeft size={14}/> Home</span></a>
      <ThemeToggle/>
    </header>
    <main className="mx-auto max-w-3xl px-3 sm:px-8 py-5">
      <div className="px-6 pt-3 sm:px-12"><p className="text-sm opacity-80">Generate a password or passphrase on this device. No account, tracking, or network request is needed to generate it.</p></div>
      <PasswordGeneratorView/>
    </main>
  </div>;
}
