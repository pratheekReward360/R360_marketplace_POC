import { ShoppingBag } from 'lucide-react';
import { Button, Card } from '@/components/ui';

/** The one "What's next" rail for success states (order placed, items cancelled, return booked). */
export function WhatsNext({ note }: { note?: string }) {
  return (
    <Card className="p-5 lg:p-6">
      <p className="t-eyebrow text-ink-3">What’s next</p>
      {note && <p className="mt-2 t-body-s text-ink-2">{note}</p>}
      <div className="mt-4 grid gap-2.5">
        <Button href="/store" transitionTypes={['nav-back']} full leading={<ShoppingBag className="size-4" />}>
          Keep shopping
        </Button>
        <Button href="/orders" variant="secondary" full>
          My orders
        </Button>
        <Button href="/points/history" variant="secondary" full>
          Points history
        </Button>
      </div>
    </Card>
  );
}
