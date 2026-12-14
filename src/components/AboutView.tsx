import { ShieldCheck, Sparkles, Tag } from 'lucide-react';
import { PRODUCT_CATEGORIES } from '../data/samples';

export function AboutView() {
  return (
    <div className="space-y-8 max-w-4xl">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
          About LabelLens AI
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
          Know What&apos;s Inside. Choose What&apos;s Right. LabelLens AI helps everyday shoppers decode consumer product packaging, benefits, drawbacks, and ingredient lists across categories without fear-mongering or jargon.
        </p>
      </div>

      <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2.5 shadow-xs">
          <Sparkles className="w-5 h-5 text-emerald-600" aria-hidden="true" />
          <h2 className="font-display text-sm font-semibold text-slate-900">
            Instant Multimodal Understanding
          </h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            Reads product packaging photographs or pasted lists, summarizes product benefits and trade-offs, and explains every chemical term in plain English.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2.5 shadow-xs">
          <ShieldCheck className="w-5 h-5 text-emerald-600" aria-hidden="true" />
          <h2 className="font-display text-sm font-semibold text-slate-900">
            Evidence-Bounded Honesty
          </h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            Separates concrete label facts from AI interpretation, marks blurry sections honestly, and never guarantees universal safety.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2.5 shadow-xs">
          <Tag className="w-5 h-5 text-emerald-600" aria-hidden="true" />
          <h2 className="font-display text-sm font-semibold text-slate-900">
            Personal Cloud Workspace
          </h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            Evaluates products side-by-side against your fragrance, allergen, and formulation preferences with strict user isolation.
          </p>
        </div>
      </section>

      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 shadow-xs">
        <h2 className="font-display text-base font-semibold text-slate-900">
          Supported Consumer Product Categories
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs text-slate-700">
          {PRODUCT_CATEGORIES.map((category) => (
            <div key={category.name} className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
              <p className="font-semibold text-slate-900">{category.name}</p>
              <p className="text-slate-600">{category.description}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-slate-100 border border-slate-200 rounded-xl p-5 text-xs text-slate-600 leading-relaxed space-y-2">
        <p className="font-semibold text-slate-800">Transparency &amp; Safety Notice</p>
        <p>
          LabelLens AI provides general informational clarity based solely on visible label disclosures and standard consumer ingredient references. It is not medical, dermatological, nutritional, or legal advice.
        </p>
      </section>
    </div>
  );
}
