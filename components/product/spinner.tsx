export default function Spinner({ label = "Loading" }: { label?: string }) {
  return (
    <div role="status" aria-live="polite" className="flex h-64 w-full flex-col items-center justify-center gap-3 text-sm text-slate-600 dark:text-slate-300">
      <div aria-hidden="true" className="h-12 w-12 animate-spin rounded-full border-4 border-yellow-400 border-t-transparent" />
      <span>{label}</span>
    </div>
  );
}
