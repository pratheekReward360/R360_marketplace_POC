import { DsLoader } from "@am92/react-design-system";
import { cn } from "@/lib/utils";

interface SpinnerProps {
  className?: string;
}

export default function Spinner({ className }: SpinnerProps) {
  return (
    <div className={cn("relative", className)}>
      <DsLoader ds-variant="threeDot" position="absolute" backdrop={false} />
    </div>
  );
}
