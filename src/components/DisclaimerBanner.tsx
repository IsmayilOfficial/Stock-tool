import { Info } from 'lucide-react';
import { DISCLAIMER_TEXT } from '../data/brokers';

interface DisclaimerBannerProps {
  text?: string;
}

export function DisclaimerBanner({ text = DISCLAIMER_TEXT }: DisclaimerBannerProps) {
  return (
    <div className="flex items-center gap-2.5 rounded-lg bg-[#11161F] border border-[#1E293B] px-3.5 py-2.5 text-xs text-[#94A3B8]">
      <Info className="h-4 w-4 shrink-0 text-[#38BDF8]" aria-hidden="true" />
      <span>{text}</span>
    </div>
  );
}
