import { useEffect, useState } from 'react';
import { listContentTypes } from '../../api/content.ts';
import { AdminButton } from '../../components/AdminPrimitives.tsx';
import { __ } from '../../i18n/index.tsx';

/** This is advisory: DELETE still enforces the authoritative all-entry guard. */
export function ContentTypeEntryBlockers({ typeKey }: { typeKey: string }) {
  const [count, setCount] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setCount(null); setError('');
    void listContentTypes().then(result => {
      if (!controller.signal.aborted) setCount(result.find(item=>item.descriptor.key===typeKey)?.entry_count??null);
    }).catch(cause => {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : __("Could not load entry count."));
    });
    return () => controller.abort();
  }, [typeKey, retry]);
  return <div className="space-y-1.5 text-sm text-zinc-600" role="status">
    <p>{count === null ? error || __("Loading entry count…") : __("Entries blocking deletion: {{count}} (including Trash).", { count })}</p>
    {error && <AdminButton type="button" variant="secondary" size="sm" onClick={() => setRetry(value => value + 1)}>{__("Retry")}</AdminButton>}
    <a className="text-od-accent underline" href={`#/cpt/${encodeURIComponent(typeKey)}`}>
      {__("Manage entries and Trash")}
    </a>
  </div>;
}
