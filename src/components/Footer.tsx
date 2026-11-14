import Logo from '@/components/Logo';

export default function Footer() {
  return (
    <footer className="border-t border-line bg-paper-2/60 py-10 text-ink-muted">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="flex flex-col gap-8 md:flex-row md:items-center md:justify-between">
          <div>
            <Logo size="md" showText={false} variant="ink" className="mb-3" />
            <p className="max-w-sm text-sm text-ink-muted">
              A calm learning studio for guided paths and recall.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:gap-6">
            <a
              href="/privacy"
              className="studio-focus rounded-md text-sm text-ink-muted transition hover:text-ink"
            >
              Privacy Policy
            </a>
            <a
              href="/terms"
              className="studio-focus rounded-md text-sm text-ink-muted transition hover:text-ink"
            >
              Terms of Service
            </a>
            <a
              href="mailto:support@savedtube.com"
              className="studio-focus rounded-md text-sm text-ink-muted transition hover:text-ink"
            >
              Support
            </a>
          </div>
        </div>

        <div className="mt-8 border-t border-line pt-6 text-center">
          <p className="text-sm text-ink-muted">
            © {new Date().getFullYear()} SavedTube. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}
