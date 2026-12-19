import {useState} from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  Printer,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type {
  ExpiryStatus,
  MedCheckResult,
  PhotoQuality,
  RedFlagSeverity,
} from '../types/medcheck';

interface ResultCardProps {
  result: MedCheckResult | null;
  checkedAt: string | null;
  isAnalyzing: boolean;
  onReset: () => void;
}

const EXPIRY_META: Record<
  ExpiryStatus,
  {label: string; className: string; icon: typeof CheckCircle2}
> = {
  valid: {
    label: 'Within date',
    className: 'text-emerald-700',
    icon: CheckCircle2,
  },
  expiring_soon: {
    label: 'Expiring soon',
    className: 'text-amber-700',
    icon: AlertTriangle,
  },
  expired: {
    label: 'Expired',
    className: 'text-rose-700',
    icon: ShieldAlert,
  },
  unreadable: {
    label: 'Unreadable',
    className: 'text-amber-700',
    icon: AlertTriangle,
  },
  not_visible: {
    label: 'Not visible',
    className: 'text-slate-500',
    icon: Eye,
  },
};

const QUALITY_META: Record<
  PhotoQuality,
  {label: string; className: string; icon: typeof CheckCircle2}
> = {
  clear: {
    label: 'Clear photo',
    className: 'text-emerald-700',
    icon: CheckCircle2,
  },
  partial: {
    label: 'Partially readable',
    className: 'text-amber-700',
    icon: AlertTriangle,
  },
  poor: {
    label: 'Needs clearer photo',
    className: 'text-rose-700',
    icon: ShieldAlert,
  },
};

const RED_FLAG_META: Record<
  RedFlagSeverity,
  {label: string; className: string; surfaceClass: string; icon: typeof ShieldCheck}
> = {
  none: {
    label: 'No obvious red flags',
    className: 'text-emerald-700',
    surfaceClass: 'bg-emerald-50/50 border-emerald-200/80',
    icon: ShieldCheck,
  },
  low: {
    label: 'Minor gaps noted',
    className: 'text-slate-700',
    surfaceClass: 'bg-slate-50 border-slate-200',
    icon: AlertTriangle,
  },
  moderate: {
    label: 'Needs closer check',
    className: 'text-amber-800',
    surfaceClass: 'bg-amber-50/60 border-amber-200',
    icon: AlertTriangle,
  },
  high: {
    label: 'High concern',
    className: 'text-rose-800',
    surfaceClass: 'bg-rose-50/70 border-rose-200',
    icon: ShieldAlert,
  },
};

function formatSummaryText(result: MedCheckResult, checkedAt: string | null): string {
  const lines = [
    'MedCheck Package Summary',
    checkedAt ? `Checked: ${new Date(checkedAt).toLocaleString()}` : '',
    '',
    `PRODUCT: ${result.product.name}`,
    `Active ingredient: ${result.product.activeIngredients}`,
    `Strength: ${result.product.strength}`,
    result.product.summary,
    '',
    'DETAILS',
    `Expiry date: ${result.details.expiryDate} (${EXPIRY_META[result.details.expiryStatus].label})`,
    `Batch number: ${result.details.batchNumber}`,
    `Manufacturer: ${result.product.manufacturer}`,
    `Registration number: ${result.details.registrationNumber}`,
    '',
    `PHOTO CHECK (${QUALITY_META[result.photoCheck.quality].label})`,
    result.photoCheck.summary,
    `Lighting / framing: ${result.photoCheck.lightingNotes}`,
    '',
    `RED FLAGS (${RED_FLAG_META[result.redFlags.severity].label})`,
    result.redFlags.summary,
    ...result.redFlags.items.map((item) => `- ${item.title}: ${item.detail}`),
    '',
    `NEXT STEP: ${result.nextStep.actionHeadline}`,
    result.nextStep.guidance,
    ...result.nextStep.pharmacistQuestions.map((q) => `- ${q}`),
    '',
    'MedCheck is not medical advice. Always confirm with a pharmacist.',
  ];
  return lines.filter((line, idx, arr) => !(line === '' && arr[idx - 1] === '')).join('\n');
}

function isPlaceholderValue(value: string): boolean {
  const lower = value.trim().toLowerCase();
  return (
    !lower ||
    lower.startsWith('not visible') ||
    lower === 'unreadable' ||
    lower === 'unknown'
  );
}

export function ResultCard({
  result,
  checkedAt,
  isAnalyzing,
  onReset,
}: ResultCardProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(formatSummaryText(result, checkedAt));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  if (isAnalyzing) {
    return (
      <div
        aria-live="polite"
        aria-busy="true"
        className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8"
      >
        <div className="pb-5 border-b border-slate-100">
          <p className="text-sm font-medium text-teal-700 mb-2">
            Inspecting package photo…
          </p>
          <p className="text-sm text-slate-600">
            Reading visible product details, batch and expiry markings, photo
            clarity, and potential visual red flags.
          </p>
        </div>

        <div className="divide-y divide-slate-100 pt-2">
          {['Product', 'Details', 'Photo check', 'Red flags', 'Next step'].map(
            (section) => (
              <div key={section} className="py-5 space-y-2.5">
                <div className="text-xs font-medium text-slate-400">
                  {section}
                </div>
                <div className="h-4 w-2/3 rounded bg-slate-100 animate-pulse" />
                <div className="h-3.5 w-full rounded bg-slate-100/80 animate-pulse" />
                <div className="h-3.5 w-4/5 rounded bg-slate-100/60 animate-pulse" />
              </div>
            ),
          )}
        </div>
      </div>
    );
  }

  if (!result) {
    const previewSections = [
      {
        title: 'Product',
        desc: 'Name, active ingredient, and strength.',
      },
      {
        title: 'Details',
        desc: 'Expiry date, batch number, manufacturer, and registration number.',
      },
      {
        title: 'Photo check',
        desc: 'Notes if only part of the pack is visible and which sides or strip backs to photograph next.',
      },
      {
        title: 'Red flags',
        desc: 'Only real visible warning signs such as expired dates, spelling errors, damaged print, or mismatched names.',
      },
      {
        title: 'Next step',
        desc: 'Guidance to verify the registration number with your country’s drug regulator and ask a pharmacist if unsure.',
      },
    ];

    return (
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
        <div className="pb-5 border-b border-slate-100">
          <h2 className="text-base font-semibold text-slate-900">
            Inspection report
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Upload a medicine package photo and choose Check package to generate
            your report across five sections.
          </p>
        </div>

        <ol className="divide-y divide-slate-100">
          {previewSections.map((section, idx) => (
            <li key={section.title} className="py-4 flex items-baseline gap-4">
              <span className="font-mono text-xs tabular-nums text-slate-400 shrink-0">
                0{idx + 1}
              </span>
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-slate-800">
                  {section.title}
                </h3>
                <p className="mt-0.5 text-sm text-slate-500 leading-relaxed">
                  {section.desc}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    );
  }

  const expiryMeta = EXPIRY_META[result.details.expiryStatus] ?? EXPIRY_META.not_visible;
  const ExpiryIcon = expiryMeta.icon;
  const qualityMeta = QUALITY_META[result.photoCheck.quality] ?? QUALITY_META.partial;
  const QualityIcon = qualityMeta.icon;
  const redFlagMeta = RED_FLAG_META[result.redFlags.severity] ?? RED_FLAG_META.low;
  const RedFlagIcon = redFlagMeta.icon;

  return (
    <article
      aria-label="MedCheck inspection result"
      className="bg-white border border-slate-200 rounded-xl overflow-hidden print-full"
    >
      {/* Card Header */}
      <div className="px-6 py-4 bg-slate-50/80 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600">
          <span className="font-semibold text-slate-900">MedCheck report</span>
          {checkedAt && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-slate-500">
                {new Date(checkedAt).toLocaleString(undefined, {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                })}
              </span>
            </>
          )}
        </div>
        <div className="flex items-center gap-3 no-print">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                Copied
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                Copy
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            Print
          </button>
        </div>
      </div>

      <div className="divide-y divide-slate-200">
        {/* 1. Product */}
        <section className="px-6 py-6">
          <h3 className="text-xs font-semibold text-slate-500 mb-2">
            01. Product
          </h3>
          <h4 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900 text-balance">
            {result.product.name}
          </h4>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            {result.product.summary}
          </p>

          <dl className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3.5 text-sm">
            <div>
              <dt className="text-xs text-slate-500">Active ingredient</dt>
              <dd
                className={`mt-0.5 font-medium ${
                  isPlaceholderValue(result.product.activeIngredients)
                    ? 'text-slate-400 font-normal'
                    : 'text-slate-900'
                }`}
              >
                {result.product.activeIngredients}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Strength</dt>
              <dd
                className={`mt-0.5 font-mono tabular-nums ${
                  isPlaceholderValue(result.product.strength)
                    ? 'text-slate-400 font-sans'
                    : 'font-medium text-slate-900'
                }`}
              >
                {result.product.strength}
              </dd>
            </div>
          </dl>
        </section>

        {/* 2. Details */}
        <section className="px-6 py-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h3 className="text-xs font-semibold text-slate-500">
              02. Details
            </h3>
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-semibold ${expiryMeta.className}`}
            >
              <ExpiryIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              {expiryMeta.label}
            </span>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 text-sm">
            <div>
              <dt className="text-xs text-slate-500">Expiry date</dt>
              <dd
                className={`mt-0.5 font-mono tabular-nums ${
                  isPlaceholderValue(result.details.expiryDate)
                    ? 'text-slate-400 font-sans'
                    : 'font-semibold text-slate-900'
                }`}
              >
                {result.details.expiryDate}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Batch number</dt>
              <dd
                className={`mt-0.5 font-mono tabular-nums ${
                  isPlaceholderValue(result.details.batchNumber)
                    ? 'text-slate-400 font-sans'
                    : 'font-medium text-slate-900'
                }`}
              >
                {result.details.batchNumber}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Manufacturer</dt>
              <dd
                className={`mt-0.5 font-medium ${
                  isPlaceholderValue(result.product.manufacturer)
                    ? 'text-slate-400 font-normal'
                    : 'text-slate-900'
                }`}
              >
                {result.product.manufacturer}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Registration number</dt>
              <dd
                className={`mt-0.5 font-mono tabular-nums ${
                  isPlaceholderValue(result.details.registrationNumber)
                    ? 'text-slate-400 font-sans'
                    : 'font-medium text-slate-900'
                }`}
              >
                {result.details.registrationNumber}
              </dd>
            </div>
          </dl>
        </section>

        {/* 3. Photo check */}
        <section className="px-6 py-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <h3 className="text-xs font-semibold text-slate-500">
              03. Photo check
            </h3>
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-semibold ${qualityMeta.className}`}
            >
              <QualityIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              {qualityMeta.label}
            </span>
          </div>

          <p className="text-sm text-slate-700 leading-relaxed">
            {result.photoCheck.summary}
          </p>

          {(result.photoCheck.readableElements.length > 0 ||
            result.photoCheck.missingOrUnreadable.length > 0) && (
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-5 text-sm">
              {result.photoCheck.readableElements.length > 0 && (
                <div>
                  <h4 className="text-xs font-medium text-slate-500 mb-2">
                    Readable in photo
                  </h4>
                  <ul className="space-y-1 text-slate-700">
                    {result.photoCheck.readableElements.map((item, idx) => (
                      <li key={idx} className="leading-snug">
                        · {item}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {result.photoCheck.missingOrUnreadable.length > 0 && (
                <div>
                  <h4 className="text-xs font-medium text-slate-500 mb-2">
                    Missing or unreadable
                  </h4>
                  <ul className="space-y-1 text-slate-700">
                    {result.photoCheck.missingOrUnreadable.map((item, idx) => (
                      <li key={idx} className="leading-snug">
                        · {item}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {result.photoCheck.lightingNotes && (
            <p className="mt-4 text-xs text-slate-500 leading-relaxed">
              {result.photoCheck.lightingNotes}
            </p>
          )}
        </section>

        {/* 4. Red flags */}
        <section className={`px-6 py-6 ${redFlagMeta.surfaceClass}`}>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <h3 className="text-xs font-semibold text-slate-600">
              04. Red flags
            </h3>
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-semibold ${redFlagMeta.className}`}
            >
              <RedFlagIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              {redFlagMeta.label}
            </span>
          </div>

          <p className="text-sm text-slate-700 leading-relaxed">
            {result.redFlags.summary}
          </p>

          {result.redFlags.items.length > 0 && (
            <ul className="mt-4 space-y-3">
              {result.redFlags.items.map((flag, idx) => (
                <li key={idx} className="text-sm">
                  <p className="font-semibold text-slate-900">{flag.title}</p>
                  <p className="mt-0.5 text-slate-700 leading-relaxed">
                    {flag.detail}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* 5. Next step */}
        <section className="px-6 py-6">
          <h3 className="text-xs font-semibold text-slate-500 mb-2">
            05. Next step
          </h3>
          <h4 className="text-base font-semibold text-slate-900">
            {result.nextStep.actionHeadline}
          </h4>
          <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
            {result.nextStep.guidance}
          </p>

          {result.nextStep.pharmacistQuestions.length > 0 && (
            <div className="mt-4">
              <p className="text-xs font-medium text-slate-500 mb-2">
                Questions to ask a pharmacist
              </p>
              <ul className="space-y-1.5 text-sm text-slate-700">
                {result.nextStep.pharmacistQuestions.map((question, idx) => (
                  <li key={idx} className="leading-snug">
                    · {question}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>

      {/* Required notice inside the result card */}
      <footer className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-xs text-slate-600 leading-relaxed">
          MedCheck is not medical advice. Always confirm with a pharmacist.
        </p>
        <button
          type="button"
          onClick={onReset}
          className="no-print text-xs font-semibold text-teal-700 hover:text-teal-800 transition-colors whitespace-nowrap shrink-0 text-left sm:text-right cursor-pointer"
        >
          Check another photo
        </button>
      </footer>
    </article>
  );
}
