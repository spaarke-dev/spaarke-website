/**
 * What a tab shows the moment it is clicked, while its content loads (investor
 * tab speed, 2026-12-16). The workspace shell, navigation and stage card stay
 * in place; the tab's underline moves at once, and this skeleton fills the
 * view, so a click never looks ignored. Tabs the browser has already loaded
 * in the background skip it.
 */
export default function InvestorLoading() {
  return (
    <div role="status" aria-live="polite" className="animate-pulse pt-8">
      <span className="sr-only">Loading</span>
      <div className="h-3 w-40 rounded-full bg-black/10" />
      <div className="mt-4 h-9 w-[min(520px,80%)] rounded-lg bg-black/10" />
      <div className="mt-4 h-4 w-[min(760px,95%)] rounded-full bg-black/[0.07]" />
      <div className="mt-2 h-4 w-[min(620px,85%)] rounded-full bg-black/[0.07]" />
      <div className="mt-10 grid gap-4 sm:grid-cols-2">
        <div className="h-44 rounded-2xl bg-black/[0.06]" />
        <div className="h-44 rounded-2xl bg-black/[0.06]" />
      </div>
      <div className="mt-4 h-64 rounded-2xl bg-black/[0.05]" />
    </div>
  );
}
