import { EmptyState } from '@/components/screen-state';
import { useSession } from '@/lib/session';

/** Placeholder until stage 2 (GET /students/:id/progress). */
export default function ProgressScreen() {
  const { session } = useSession();
  return (
    <EmptyState
      title={`Hej ${session?.user.firstName ?? ''}`}
      text="Dit fremskridt vises her i næste etape."
    />
  );
}
