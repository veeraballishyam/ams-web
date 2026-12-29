import { QRCodeSVG } from 'qrcode.react';
import { Printer, ShieldCheck } from 'lucide-react';
import type { AssetEnriched } from '../../types/ams';

/**
 * Printable QR code sticker holding ONLY a stable non-sensitive asset reference.
 * Per AM-10 & Security requirements: NEVER encodes personal/custodian/confidential data.
 */
export function AssetQrSticker({ asset }: { asset: AssetEnriched }) {
  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="card p-5 print-sticker">
      <div className="flex items-center justify-between mb-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">Asset QR Label</h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Scan with AMS Android app
          </p>
        </div>
        <button
          type="button"
          onClick={handlePrint}
          className="no-print btn-secondary !py-1.5 !px-3 !text-xs"
        >
          <Printer className="h-3.5 w-3.5" />
          Print
        </button>
      </div>

      <div className="flex flex-col items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white p-4">
        <QRCodeSVG
          value={asset.qrRef}
          size={148}
          level="M"
          includeMargin={false}
          bgColor="#ffffff"
          fgColor="#0f172a"
        />
        <p className="mt-3 font-mono text-sm font-bold tracking-wider text-slate-900">
          {asset.assetTag}
        </p>
        <p className="text-[11px] text-slate-500 truncate max-w-full">
          {asset.make} {asset.model}
        </p>
        <p className="mt-1 font-mono text-[10px] text-slate-400 break-all text-center">
          {asset.qrRef}
        </p>
      </div>

      <div className="no-print mt-3 flex items-center gap-1.5 text-[11px] text-emerald-700 dark:text-emerald-400">
        <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
        <span>Contains non-sensitive ID only (no personal info).</span>
      </div>
    </div>
  );
}
