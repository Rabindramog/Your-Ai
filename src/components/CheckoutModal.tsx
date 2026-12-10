import { useState } from 'react';
import { Check, CreditCard, Landmark, Smartphone, X } from 'lucide-react';
import { formatPlanPrice, getPlanById, PLANS } from '../data/plans';
import type { BillingCycle, CurrencyCode, PlanId } from '../types';

interface CheckoutModalProps {
  open: boolean;
  initialPlan: PlanId;
  billingCycle: BillingCycle;
  currency: CurrencyCode;
  customerName: string;
  customerEmail: string;
  onClose: () => void;
  onConfirmPlan: (
    plan: PlanId,
    cycle: BillingCycle,
    name: string,
    email: string
  ) => void;
}

export function CheckoutModal({
  open,
  initialPlan,
  billingCycle: initialCycle,
  currency,
  customerName,
  customerEmail,
  onClose,
  onConfirmPlan,
}: CheckoutModalProps) {
  const [selectedPlan, setSelectedPlan] = useState<PlanId>(initialPlan);
  const [cycle, setCycle] = useState<BillingCycle>(initialCycle);
  const [paymentMethod, setPaymentMethod] = useState<'upi' | 'card' | 'netbanking'>('upi');
  const [name, setName] = useState(customerName);
  const [email, setEmail] = useState(customerEmail);

  if (!open) return null;

  const planDef = getPlanById(selectedPlan);
  const priceDisplay = formatPlanPrice(planDef, cycle, currency);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onConfirmPlan(selectedPlan, cycle, name, email);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="max-w-lg w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h3 className="text-base font-semibold text-slate-950 dark:text-white">
            Activate Subscription
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close checkout"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-950 dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {/* Plan Picker */}
          <div className="space-y-2">
            <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Select Plan
            </span>
            <div className="grid grid-cols-3 gap-2">
              {PLANS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedPlan(p.id)}
                  className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                    selectedPlan === p.id
                      ? 'border-blue-600 bg-blue-600/10 dark:bg-blue-500/15'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="text-sm font-semibold text-slate-950 dark:text-white">
                    {p.name}
                  </div>
                  <div className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400 mt-0.5">
                    {formatPlanPrice(p, cycle, currency)}/mo
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Billing Cadence */}
          {selectedPlan !== 'free' && (
            <div className="grid grid-cols-2 gap-2">
              {(['monthly', 'annual'] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCycle(c)}
                  className={`py-2 px-3 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                    cycle === c
                      ? 'border-blue-600 bg-blue-600/10 text-blue-700 dark:text-blue-400'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {c === 'monthly' ? 'Monthly Billing' : 'Annual Billing (20% Off)'}
                </button>
              ))}
            </div>
          )}

          {/* Account Info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label
                htmlFor="checkout-name"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Account Name
              </label>
              <input
                id="checkout-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0F17] text-sm text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
              />
            </div>
            <div className="space-y-1">
              <label
                htmlFor="checkout-email"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Billing Email
              </label>
              <input
                id="checkout-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0F17] text-sm text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          {/* Payment Method */}
          {selectedPlan !== 'free' && (
            <div className="space-y-2">
              <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Payment Method
              </span>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'upi' as const, label: 'UPI / QR', icon: Smartphone },
                  { id: 'card' as const, label: 'Card', icon: CreditCard },
                  { id: 'netbanking' as const, label: 'Bank', icon: Landmark },
                ].map((m) => {
                  const Icon = m.icon;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setPaymentMethod(m.id)}
                      className={`flex items-center justify-center gap-1.5 py-2.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                        paymentMethod === m.id
                          ? 'border-blue-600 bg-blue-600/10 text-blue-700 dark:text-blue-400'
                          : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{m.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Summary */}
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 flex items-center justify-between text-sm">
            <div>
              <div className="font-medium text-slate-900 dark:text-white">
                YourAI {planDef.name}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Instant local subscription preview
              </div>
            </div>
            <div className="text-lg font-semibold font-mono tabular-nums text-slate-950 dark:text-white">
              {priceDisplay}/mo
            </div>
          </div>

          <button
            type="submit"
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 transition-colors cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>
              {selectedPlan === 'free'
                ? 'Switch to Free Plan'
                : `Activate ${planDef.name} Subscription`}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
}
