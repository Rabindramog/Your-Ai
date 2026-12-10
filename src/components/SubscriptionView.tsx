import { Check } from 'lucide-react';
import { formatPlanPrice, PLANS } from '../data/plans';
import type {
  BillingCycle,
  CurrencyCode,
  PlanId,
  SubscriptionState,
  UsageMetrics,
} from '../types';

interface SubscriptionViewProps {
  subscription: SubscriptionState;
  usage: UsageMetrics;
  onChangeCurrency: (currency: CurrencyCode) => void;
  onChangeBillingCycle: (cycle: BillingCycle) => void;
  onSelectPlanForCheckout: (planId: PlanId) => void;
}

const COMPARISON_ROWS: Array<{
  feature: string;
  free: string;
  plus: string;
  pro: string;
}> = [
  {
    feature: 'Fast Chat AI (4.0)',
    free: '20 messages / day',
    plus: 'Unlimited',
    pro: 'Unlimited',
  },
  {
    feature: 'Pro Reasoning Chat',
    free: 'Locked',
    plus: '200 turns / month',
    pro: 'Unlimited',
  },
  {
    feature: 'Image Studio Quota',
    free: 'Locked',
    plus: '50 images / month',
    pro: '250 images / month',
  },
  {
    feature: 'Image Resolution & Edit',
    free: 'Locked',
    plus: 'Up to 1K · Edit enabled',
    pro: '1K, 2K & 4K · Edit enabled',
  },
  {
    feature: 'Video AI Studio',
    free: 'Locked',
    plus: 'Locked',
    pro: '20 videos / month',
  },
  {
    feature: 'Max Video Output',
    free: 'Locked',
    plus: 'Locked',
    pro: 'Up to 15s · 1080p HD',
  },
];

export function SubscriptionView({
  subscription,
  usage,
  onChangeCurrency,
  onChangeBillingCycle,
  onSelectPlanForCheckout,
}: SubscriptionViewProps) {
  const { plan: activePlanId, billingCycle, currency, renewsAt } = subscription;

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-6xl mx-auto p-4 sm:p-8 space-y-10">
        {/* Header & Billing Controls */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-950 dark:text-white text-balance">
              Subscription plans for Chat, Image, and Video AI.
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Start free with daily Chat AI. Upgrade to Plus for Image Studio, or Pro for full cinematic Video AI and 4K image rendering.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Billing Cycle Switcher */}
            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => onChangeBillingCycle('monthly')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  billingCycle === 'monthly'
                    ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Monthly
              </button>
              <button
                type="button"
                onClick={() => onChangeBillingCycle('annual')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  billingCycle === 'annual'
                    ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Annual · Save 20%
              </button>
            </div>

            {/* Currency Switcher */}
            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              {(['INR', 'USD'] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => onChangeCurrency(code)}
                  className={`px-3 py-1.5 rounded-md text-xs font-mono font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    currency === code
                      ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {code === 'INR' ? 'INR ₹' : 'USD $'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Active Usage Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622]">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Active Plan</div>
            <div className="text-base font-semibold text-slate-950 dark:text-white capitalize mt-0.5">
              {activePlanId}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Chat Used Today</div>
            <div className="text-base font-mono tabular-nums font-semibold text-slate-950 dark:text-white mt-0.5">
              {usage.chatMessagesToday}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Images This Month</div>
            <div className="text-base font-mono tabular-nums font-semibold text-slate-950 dark:text-white mt-0.5">
              {usage.imagesMonth}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {renewsAt ? 'Renews On' : 'Videos This Month'}
            </div>
            <div className="text-base font-mono tabular-nums font-semibold text-slate-950 dark:text-white mt-0.5">
              {renewsAt ?? usage.videosMonth}
            </div>
          </div>
        </div>

        {/* 3 Tier Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
          {PLANS.map((plan) => {
            const isCurrent = activePlanId === plan.id;
            const isHighlighted = plan.id === 'pro';
            const priceLabel = formatPlanPrice(plan, billingCycle, currency);

            return (
              <div
                key={plan.id}
                className={`rounded-xl p-6 flex flex-col justify-between gap-6 border ${
                  isHighlighted
                    ? 'border-blue-600 dark:border-blue-500 bg-white dark:bg-[#111622]'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622]'
                }`}
              >
                <div className="space-y-5">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg font-semibold text-slate-950 dark:text-white">
                        {plan.name}
                      </h3>
                      {isCurrent && (
                        <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                          Current Plan
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {plan.audience}
                    </p>
                  </div>

                  <div className="flex items-baseline gap-1.5">
                    <span className="text-3xl font-semibold font-mono tabular-nums text-slate-950 dark:text-white">
                      {priceLabel}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      / month{billingCycle === 'annual' && plan.id !== 'free' ? ' billed annually' : ''}
                    </span>
                  </div>

                  <ul className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                    {plan.highlights.map((item) => (
                      <li
                        key={item}
                        className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300"
                      >
                        <Check className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  disabled={isCurrent}
                  onClick={() => onSelectPlanForCheckout(plan.id)}
                  className={`w-full py-2.5 px-4 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                    isCurrent
                      ? 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 cursor-default'
                      : isHighlighted
                      ? 'bg-blue-600 text-white hover:bg-blue-700 cursor-pointer'
                      : 'bg-slate-900 dark:bg-white text-white dark:text-slate-950 hover:opacity-90 cursor-pointer'
                  }`}
                >
                  {isCurrent
                    ? 'Active Plan'
                    : plan.id === 'free'
                    ? 'Switch to Free'
                    : `Upgrade to ${plan.name}`}
                </button>
              </div>
            );
          })}
        </div>

        {/* Comparison Matrix */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <h3 className="text-sm font-semibold text-slate-950 dark:text-white">
              Plan Entitlements & Quotas
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-5 font-medium">Capability</th>
                  <th className="py-3 px-5 font-medium">Free</th>
                  <th className="py-3 px-5 font-medium">Plus</th>
                  <th className="py-3 px-5 font-medium">Pro</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {COMPARISON_ROWS.map((row) => (
                  <tr
                    key={row.feature}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/30 transition-colors"
                  >
                    <td className="py-3 px-5 font-medium text-slate-900 dark:text-slate-100">
                      {row.feature}
                    </td>
                    <td className="py-3 px-5 font-mono tabular-nums text-xs text-slate-600 dark:text-slate-400">
                      {row.free}
                    </td>
                    <td className="py-3 px-5 font-mono tabular-nums text-xs text-slate-700 dark:text-slate-300">
                      {row.plus}
                    </td>
                    <td className="py-3 px-5 font-mono tabular-nums text-xs text-slate-950 dark:text-white font-medium">
                      {row.pro}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
