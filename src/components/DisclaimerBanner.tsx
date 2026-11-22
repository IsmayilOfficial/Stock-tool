import { Info } from 'lucide-react';
import { DISCLAIMER_TEXT } from '../data/brokers';

interface DisclaimerBannerProps {
  text?: string;
}

export function DisclaimerBanner({ text = DISCLAIMER_TEXT }: DisclaimerBannerProps) {
  return (
    <div className="flex items-center gap-2.5 rounded-lg bg-[#F7F8FA] border border-[#E2E6EA] px-3.5 py-2.5 text-xs text-[#5A6573]">
      <Info className="h-4 w-4 shrink-0 text-[#5A6573]" aria-hidden="true" />
      <span>{text}</span>
    </div>
  );
}
