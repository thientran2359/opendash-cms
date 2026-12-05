import type { RobotsPolicy } from '../../api/seoAuthoring.ts';
import { __ } from '../../i18n/index.tsx';
export function RobotsFields({ value, onChange, includeNoindex = false, disabled = false }: { value: RobotsPolicy; onChange: (value: RobotsPolicy) => void; includeNoindex?: boolean; disabled?: boolean }) {
  return <fieldset disabled={disabled} className="m-0 min-w-0 space-y-2.5 rounded-lg border border-zinc-200 bg-zinc-50/60 p-3 text-xs text-zinc-700">
    <legend className="sr-only">{__('Advanced robots')}</legend>
    <div className="flex items-center justify-between gap-2">
      <span className="text-xs font-semibold text-zinc-800">{__('Advanced robots')}</span>
      <button type="button" className="text-xs font-medium text-od-accent hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-od-accent" onClick={() => onChange({})}>{__('Use default')}</button>
    </div>
    {(includeNoindex ? ['noindex', 'nofollow', 'nosnippet'] as const : ['nofollow', 'nosnippet'] as const).map(key => <label key={key} className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4 rounded border-zinc-300 accent-od-accent" checked={value[key] === true} onChange={e => { const next = { ...value }; if (e.target.checked) next[key] = true; else delete next[key]; onChange(next); }} /><span>{key}</span></label>)}
    <label className="flex flex-col gap-1 font-medium text-zinc-700">{__('Maximum image preview')}<select className="h-9 rounded-md border border-zinc-300 bg-white px-2.5 text-sm text-zinc-900 focus-visible:outline-2 focus-visible:outline-od-accent" value={value.max_image_preview ?? ''} onChange={e => { const next = { ...value }; if (e.target.value) next.max_image_preview = e.target.value as RobotsPolicy['max_image_preview']; else delete next.max_image_preview; onChange(next); }}><option value="">{__('Use default')}</option><option value="none">{__('None')}</option><option value="standard">{__('Standard')}</option><option value="large">{__('Large')}</option></select></label>
    <p className="text-[11px] text-zinc-500">{__('Inherited restrictions still apply.')}</p>
  </fieldset>;
}
