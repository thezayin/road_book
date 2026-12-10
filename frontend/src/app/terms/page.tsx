import Link from "next/link";

export default function TermsPage() {
  return (
    <main className="min-h-screen bg-[#f3f5f4] text-slate-900 px-6 py-12">
      <div className="max-w-3xl mx-auto rounded-3xl border border-white/90 bg-white/85 backdrop-blur-xl p-8 shadow-sm space-y-6">
        <div className="flex items-center justify-between gap-4 border-b border-slate-200/80 pb-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
              Roadbook · Legal
            </p>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-1">
              Terms of Service
            </h1>
          </div>
          <Link
            href="/dashboard"
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            Back to dashboard
          </Link>
        </div>

        <div className="space-y-4 text-sm text-slate-700 leading-relaxed">
          <p>
            Roadbook provides freight dispatch, document tracking, invoicing,
            and settlement tools for authorized operators. Dispatchers remain
            responsible for verifying extracted load details, broker rates, and
            compliance records before external billing or carrier payouts.
          </p>
          <p>
            Accounts are governed by active workspace session policies and may
            be closed via two-step account deletion in Settings.
          </p>
        </div>

        <div className="pt-2 border-t border-slate-200/80 flex items-center gap-4 text-xs font-semibold text-emerald-800">
          <Link href="/privacy" className="hover:underline">
            Privacy Policy
          </Link>
          <Link href="/login" className="hover:underline">
            Sign in
          </Link>
        </div>
      </div>
    </main>
  );
}
