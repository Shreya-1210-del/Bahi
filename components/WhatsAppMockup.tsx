/** Static phone-frame mock of the real WhatsApp flow. Demo copy only — not a live chat. */
export default function WhatsAppMockup() {
  return (
    <div className="mx-auto w-full max-w-[280px]" aria-label="WhatsApp flow preview">
      <div className="overflow-hidden rounded-[28px] border-2 border-ink bg-white">
        {/* status bar */}
        <div className="flex items-center justify-between bg-[#075E54] px-4 py-2 text-xs text-white">
          <span>Bahi</span>
          <span>online</span>
        </div>
        <div className="space-y-2 bg-[#ECE5DD] p-3 text-sm" style={{ minHeight: 340 }}>
          {/* owner sends photo */}
          <div className="flex justify-end">
            <div className="max-w-[85%] rounded-md rounded-tr-none bg-[#DCF8C6] px-3 py-2 text-ink">
              <div className="mb-1 h-16 w-28 rounded border border-line bg-canvas" aria-hidden />
              <div className="text-xs text-slate">Bill photo · 28 Nov</div>
            </div>
          </div>
          {/* Bahi confirm */}
          <div className="flex justify-start">
            <div className="max-w-[90%] rounded-md rounded-tl-none bg-white px-3 py-2 text-ink">
              <p className="font-semibold">Gupta Steel</p>
              <p>₹12,400 incl. GST</p>
              <p className="text-slate">28 Nov · Correct?</p>
              <div className="mt-2 flex gap-2">
                <span className="rounded border border-teal px-2 py-1 text-xs font-semibold text-teal">Yes</span>
                <span className="rounded border border-line px-2 py-1 text-xs font-semibold text-slate">Fix</span>
              </div>
            </div>
          </div>
          {/* owner taps Yes */}
          <div className="flex justify-end">
            <div className="max-w-[70%] rounded-md rounded-tr-none bg-[#DCF8C6] px-3 py-2 text-ink">
              Yes
            </div>
          </div>
          {/* Bahi saved */}
          <div className="flex justify-start">
            <div className="max-w-[90%] rounded-md rounded-tl-none bg-white px-3 py-2 text-ink">
              Saved. Original bill is linked to this entry.
            </div>
          </div>
        </div>
        <div className="border-t border-line bg-white px-3 py-2 text-center text-xs text-slate">
          Preview of the real flow · Demo copy
        </div>
      </div>
    </div>
  );
}
