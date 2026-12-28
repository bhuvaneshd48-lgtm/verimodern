import React, { useState } from 'react';
import {
  Check,
  AlertTriangle,
  ArrowRight,
  Minus,
  Plus,
  ShieldCheck,
  Activity,
  Terminal,
} from 'lucide-react';
import type { CartItemInput, CheckoutPayload, ParityDiffResult, PluginConfig } from '../types';

interface ShopTwinStorefrontProps {
  plugins: PluginConfig;
  lastCheckout: ParityDiffResult | null;
  isExecuting: boolean;
  onRunCheckout: (payload: CheckoutPayload) => Promise<void>;
  onInspectRuleInGraph: (ruleId: string) => void;
}

const INITIAL_ITEMS: CartItemInput[] = [
  {
    sku: 'SNY-XM5',
    name: 'Sony WH-1000XM5 Wireless Headphones',
    unit_price: 6499.0,
    qty: 1,
    gst_slab: '18% GST',
    image: '/images/headphones.jpg',
  },
  {
    sku: 'KEY-MECH',
    name: 'Keychron K2 Mechanical Keyboard',
    unit_price: 2499.0,
    qty: 1,
    gst_slab: '12% GST',
    image: '/images/keyboard.jpg',
  },
  {
    sku: 'USB-HUB',
    name: 'Anker 7-in-1 USB-C Hub',
    unit_price: 899.0,
    qty: 1,
    gst_slab: '5% GST',
    image: '/images/usbc-hub.jpg',
  },
];

const WATERFALL_ROWS: Array<{ key: string; label: string; ruleId: string }> = [
  { key: 'subtotal', label: 'Cart Subtotal', ruleId: 'SUBTOTAL_01' },
  { key: 'festive_discount', label: 'Festive Coupon (BBD20)', ruleId: 'COUPON_BBD20_02' },
  { key: 'bank_discount', label: 'Stacked Bank Offer (HDFC10)', ruleId: 'BANK_OFFER_03' },
  { key: 'supercoins_discount', label: 'SuperCoins Loyalty Cap', ruleId: 'SUPERCOINS_07' },
  { key: 'gst_total', label: 'Tiered GST Total', ruleId: 'GST_SLAB_04' },
  { key: 'shipping_fee', label: 'Shipping Fee', ruleId: 'SHIPPING_05' },
  { key: 'payable_total', label: 'Payable Total', ruleId: 'SUBTOTAL_01' },
];

export const ShopTwinStorefront: React.FC<ShopTwinStorefrontProps> = ({
  plugins,
  lastCheckout,
  isExecuting,
  onRunCheckout,
  onInspectRuleInGraph,
}) => {
  const [items, setItems] = useState<CartItemInput[]>(INITIAL_ITEMS);
  const [selectedCoupons, setSelectedCoupons] = useState<string[]>(['BBD20', 'HDFC10']);
  const [useSupercoins, setUseSupercoins] = useState(true);
  const [pincode, setPincode] = useState('560064');
  const [paymentMethod, setPaymentMethod] = useState<'UPI' | 'COD'>('UPI');

  const updateQty = (sku: string, delta: number) => {
    setItems((prev) =>
      prev.map((it) => (it.sku === sku ? { ...it, qty: Math.max(0, it.qty + delta) } : it))
    );
  };

  const toggleCoupon = (code: string) => {
    setSelectedCoupons((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  };

  const handleCheckout = () => {
    onRunCheckout({
      items: items.filter((i) => i.qty > 0),
      coupons: selectedCoupons,
      use_supercoins: useSupercoins,
      supercoins_balance: 500,
      pincode,
      payment_method: paymentMethod,
      customer_name: 'Aditi Sharma',
      customer_phone: '+91-9876543210',
      customer_email: 'aditi.sharma@example.com',
      shipping_address: '42 Indiranagar 100ft Rd, Bengaluru',
    });
  };

  const legOut = lastCheckout?.legacy_output ?? {};
  const modOut = lastCheckout?.modern_output ?? {};
  const pluginMeta = (modOut.plugin_metadata as Record<string, Record<string, unknown>> | undefined) ?? {};
  const diffsByField = new Map((lastCheckout?.field_diffs ?? []).map((d) => [d.field, d]));

  return (
    <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
      {/* Left 60% — Clean Flipkart-inspired Storefront */}
      <div className="lg:col-span-7 overflow-y-auto p-6 border-r border-[#E4E4E0] bg-[#FFFFFF] space-y-6">
        <div className="flex items-center justify-between border-b border-[#E4E4E0] pb-4">
          <div>
            <div className="font-mono text-[11px] uppercase tracking-wider text-[#52525B]">
              ShopTwin Cart • Flipkart-Style Checkout
            </div>
            <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-[#111111]">
              Order Cart & Policy Controls
            </h2>
          </div>
          <span className="font-mono text-[11px] px-2.5 py-1 rounded-md border border-[#A7F3D0] bg-[#ECFDF5] text-[#047857] flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[#047857] animate-pulse" />
            DUAL RUN: ON
          </span>
        </div>

        {/* Product List */}
        <div className="border border-[#E4E4E0] rounded-md divide-y divide-[#E4E4E0]">
          {items.map((item) => (
            <div key={item.sku} className="p-4 flex items-center justify-between gap-4 hover:bg-[#F9F9F8] transition-colors duration-150">
              <div className="flex items-center gap-3.5 min-w-0">
                {item.image && (
                  <img
                    src={item.image}
                    alt={item.name}
                    className="w-14 h-14 rounded-md object-cover border border-[#E4E4E0] bg-[#F9F9F8] shrink-0"
                  />
                )}
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[14px] font-medium text-[#111111] truncate">
                      {item.name}
                    </span>
                    <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#F2F2EF] border border-[#E4E4E0] text-[#52525B] shrink-0">
                      {item.gst_slab}
                    </span>
                  </div>
                  <div className="font-mono text-[12px] text-[#52525B]">
                    ₹{item.unit_price.toFixed(2)} • SKU {item.sku}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => updateQty(item.sku, -1)}
                  className="w-7 h-7 rounded border border-[#E4E4E0] bg-[#F2F2EF] hover:bg-[#E4E4E0] flex items-center justify-center"
                  aria-label={`Decrease ${item.name} quantity`}
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="font-mono text-[13px] w-6 text-center tabular-nums">
                  {item.qty}
                </span>
                <button
                  type="button"
                  onClick={() => updateQty(item.sku, 1)}
                  className="w-7 h-7 rounded border border-[#E4E4E0] bg-[#F2F2EF] hover:bg-[#E4E4E0] flex items-center justify-center"
                  aria-label={`Increase ${item.name} quantity`}
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Coupons, SuperCoins, Pincode, Payment */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 rounded-md border border-[#E4E4E0] bg-[#F9F9F8] space-y-3">
            <div className="font-mono text-[11px] uppercase tracking-wider text-[#52525B]">
              Promo & Bank Coupons
            </div>
            <div className="flex flex-wrap gap-2">
              {['BBD20', 'HDFC10', 'EXPIRED19'].map((code) => {
                const active = selectedCoupons.includes(code);
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => toggleCoupon(code)}
                    className={`font-mono text-[11.5px] px-2.5 py-1.5 rounded-md border transition-colors duration-150 ${
                      active
                        ? 'bg-[#111111] text-[#FFFFFF] border-[#111111]'
                        : 'bg-[#FFFFFF] text-[#52525B] border-[#E4E4E0] hover:border-[#CFCFC9]'
                    }`}
                  >
                    {code}
                  </button>
                );
              })}
            </div>
            <label className="flex items-center gap-2 text-[13px] text-[#111111] pt-1 cursor-pointer">
              <input
                type="checkbox"
                checked={useSupercoins}
                onChange={(e) => setUseSupercoins(e.target.checked)}
                className="rounded border-[#CFCFC9]"
              />
              <span>Redeem SuperCoins (500 bal, capped at 5%)</span>
            </label>
          </div>

          <div className="p-4 rounded-md border border-[#E4E4E0] bg-[#F9F9F8] space-y-3">
            <div className="font-mono text-[11px] uppercase tracking-wider text-[#52525B]">
              Delivery & Payment
            </div>
            <div className="flex items-center gap-2">
              <label className="text-[12px] text-[#52525B] w-16">Pincode</label>
              <input
                type="text"
                value={pincode}
                onChange={(e) => setPincode(e.target.value)}
                className="flex-1 h-8 px-2.5 rounded border border-[#E4E4E0] bg-[#FFFFFF] font-mono text-[12px]"
                placeholder="560064 or 999999"
              />
            </div>
            <div className="flex items-center gap-4 pt-1 text-[13px]">
              {(['UPI', 'COD'] as const).map((pm) => (
                <label key={pm} className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="pmt"
                    checked={paymentMethod === pm}
                    onChange={() => setPaymentMethod(pm)}
                  />
                  <span className="font-mono text-[12px]">{pm}</span>
                </label>
              ))}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleCheckout}
          disabled={isExecuting}
          className="w-full h-11 rounded-md bg-[#111111] hover:bg-[#27272A] text-[#FFFFFF] text-[13px] font-medium flex items-center justify-center gap-2 transition-colors duration-150 disabled:opacity-60"
        >
          <Terminal className="w-4 h-4" />
          <span>{isExecuting ? 'Executing Legacy & Modern Engines…' : 'Place Order (Dual Run Active)'}</span>
        </button>
      </div>

      {/* Right 40% — Live Dual-Execution Telemetry Drawer */}
      <div className="lg:col-span-5 overflow-y-auto p-6 bg-[#F9F9F8] space-y-5">
        {/* Moving Dual-Execution Bus Animation */}
        <div className="p-3.5 rounded-md border border-[#E4E4E0] bg-[#FFFFFF] space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] uppercase tracking-wider text-[#52525B] flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-[#1D4ED8]" />
              Shadow-Traffic Execution Bus
            </span>
            {lastCheckout && (
              <span className="font-mono text-[11px] text-[#52525B]">
                Legacy {lastCheckout.legacy_latency_ms}ms vs Modern {lastCheckout.modern_latency_ms}ms
              </span>
            )}
          </div>
          <div className="space-y-1.5">
            <div className="relative h-5 rounded bg-[#F2F2EF] border border-[#E4E4E0] overflow-hidden flex items-center px-2">
              <span className="font-mono text-[10px] text-[#52525B] z-10">ShopLegacy v1</span>
              <span
                className={`absolute left-24 w-2 h-2 rounded-sm bg-[#52525B] ${
                  isExecuting ? 'animate-packet-slide-fast' : 'animate-packet-slide'
                }`}
              />
              <span className="absolute left-24 w-2 h-2 rounded-sm bg-[#9CA3AF] animate-packet-slide-delay-1" />
            </div>
            <div className="relative h-5 rounded bg-[#ECFDF5] border border-[#A7F3D0] overflow-hidden flex items-center px-2">
              <span className="font-mono text-[10px] text-[#047857] z-10">ShopModern v2</span>
              <span
                className={`absolute left-24 w-2 h-2 rounded-full bg-[#047857] ${
                  isExecuting ? 'animate-packet-slide-fast' : 'animate-packet-slide'
                }`}
              />
              <span className="absolute left-24 w-2 h-2 rounded-full bg-[#1D4ED8] animate-packet-slide-delay-1" />
              <span className="absolute left-24 w-2 h-2 rounded-full bg-[#047857] animate-packet-slide-delay-2" />
            </div>
          </div>
        </div>

        {/* Step-by-Step Waterfall Comparison */}
        <div className="rounded-md border border-[#E4E4E0] bg-[#FFFFFF] overflow-hidden">
          <div className="px-4 py-3 border-b border-[#E4E4E0] bg-[#F2F2EF] flex items-center justify-between">
            <span className="text-[13px] font-semibold text-[#111111]">
              Waterfall Parity Comparison
            </span>
            {lastCheckout && (
              <span
                className={`font-mono text-[11px] px-2 py-0.5 rounded border ${
                  lastCheckout.status === 'strict_match'
                    ? 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]'
                    : lastCheckout.status === 'intentional_delta'
                    ? 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]'
                    : 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]'
                }`}
              >
                {lastCheckout.status.toUpperCase()}
              </span>
            )}
          </div>

          {!lastCheckout ? (
            <div className="p-6 text-center text-[13px] text-[#52525B]">
              Click <strong>Place Order (Dual Run Active)</strong> to execute both engines live.
            </div>
          ) : (
            <div className="divide-y divide-[#E4E4E0]">
              {WATERFALL_ROWS.map((row) => {
                const diff = diffsByField.get(row.key);
                const lVal = Number(legOut[row.key] ?? 0);
                const mVal = Number(modOut[row.key] ?? 0);
                const delta = Math.abs(lVal - mVal);
                return (
                  <div
                    key={row.key}
                    className={`px-4 py-2.5 flex items-center justify-between gap-2 text-[12px] ${
                      diff ? 'bg-[#FEF2F2]' : ''
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-[#111111]">{row.label}</div>
                      {diff && (
                        <button
                          type="button"
                          onClick={() => onInspectRuleInGraph(diff.rule_id)}
                          className="font-mono text-[11px] text-[#B91C1C] hover:underline inline-flex items-center gap-1 mt-0.5"
                        >
                          <span>Δ ₹{delta.toFixed(2)} • Inspect in Diff Graph</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                    <div className="flex items-center gap-3 font-mono tabular-nums shrink-0">
                      <span className="text-[#52525B]">₹{lVal.toFixed(2)}</span>
                      <span className="text-[#9CA3AF]">/</span>
                      <span className={diff ? 'text-[#B91C1C] font-semibold' : 'text-[#111111]'}>
                        ₹{mVal.toFixed(2)}
                      </span>
                      {diff ? (
                        <AlertTriangle className="w-3.5 h-3.5 text-[#B91C1C]" />
                      ) : (
                        <Check className="w-3.5 h-3.5 text-[#9CA3AF]" />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Active Day-2 Plugin Strip */}
        <div className="rounded-md border border-[#E4E4E0] bg-[#FFFFFF] p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] uppercase tracking-wider text-[#52525B]">
              ShopModern v2 — Active Day-2 Plugins
            </span>
            <ShieldCheck className="w-4 h-4 text-[#047857]" />
          </div>
          <div className="flex flex-wrap gap-2">
            {plugins.fraud_scorer_enabled && (
              <span className="font-mono text-[11px] px-2 py-1 rounded border border-[#E4E4E0] bg-[#F2F2EF] text-[#111111]">
                {String(pluginMeta.fraud?.risk_badge ?? 'Fraud Scorer: Ready')}
              </span>
            )}
            {plugins.pii_redactor_enabled && (
              <span className="font-mono text-[11px] px-2 py-1 rounded border border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]">
                PII Redacted ({String(pluginMeta.pii?.customer_phone ?? '***')})
              </span>
            )}
            {plugins.async_invoice_enabled && (
              <span className="font-mono text-[11px] px-2 py-1 rounded border border-[#E4E4E0] bg-[#F2F2EF] text-[#1D4ED8]">
                {String(pluginMeta.invoice?.status ?? 'Async Invoice Queued')}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
