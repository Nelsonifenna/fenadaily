import type { FAQItem } from "@/football/generate";

export function MatchFAQ({ faqs }: { faqs: FAQItem[] }) {
  if (faqs.length === 0) return null;

  return (
    <div className="border-t border-rule">
      {faqs.map((faq) => (
        <details
          key={faq.question}
          className="group border-b border-rule px-1 py-3.5"
        >
          <summary className="flex min-h-11 cursor-pointer items-center list-none text-sm font-semibold text-white transition-colors marker:content-none hover:text-amber-200">
            <span className="flex w-full items-center justify-between gap-3">
              {faq.question}
              <span className="shrink-0 font-bold text-amber-300 transition-transform group-open:rotate-45">+</span>
            </span>
          </summary>
          <p className="mt-2 pr-6 text-sm leading-relaxed text-zinc-300">{faq.answer}</p>
        </details>
      ))}
    </div>
  );
}
