import Image from 'next/image';
import { Button, EmptyState } from '@/components/ui';

export default function NotFound() {
  return (
    <div className="container-edge py-16">
      <EmptyState
        icon={
          <span className="relative block size-12">
            <Image src="/EdgeRewards3.0/assets/icons/tab_plane.svg" alt="" fill sizes="48px" />
          </span>
        }
        title="This page took a different route"
        body="The link may be old, or the page has moved. Try one of these instead."
        action={
          <div className="flex w-[min(320px,calc(100vw-5rem))] flex-col gap-3 sm:w-auto sm:flex-row sm:justify-center">
            <Button href="/" full className="sm:w-auto">
              Go to Home
            </Button>
            <Button href="/search" variant="secondary" full className="sm:w-auto">
              Search EDGE
            </Button>
            <Button href="/aha" variant="secondary" full className="sm:w-auto">
              Ask AHA!
            </Button>
          </div>
        }
      />
    </div>
  );
}
