import { metadataLabel } from '../../i18n/metadata.ts';
import { useEffect, useState } from 'react';
import { useI18n } from '../../i18n/index.tsx';
import { AdminAlert, AdminBadge, AdminButton } from '../../components/AdminPrimitives.tsx';
import { ConfirmDialog } from '../../components/ConfirmDialog.tsx';
import { formatMediaDate } from '../media/library/format.ts';
import { ContactMessageDetails } from './ContactMessageDetails.tsx';
import { bulkContact, exportContactInbox, getContactInbox, getContactSubmission, triageContact, type ContactFormRecord, type ContactSubmissionDetail, type ContactSubmissionSummary, type ContactTriage } from '../../api/contact.ts';
export function ContactInboxPanel({forms,csrfToken,onApiError,onCountChange}:{forms:ContactFormRecord[];csrfToken:string|null;onApiError:(e:unknown)=>void;onCountChange:(n:number)=>void}) {
  const {__}=useI18n();
  const [q,setQ]=useState(''),[status,setStatus]=useState(''),[form,setForm]=useState(''),[offset,setOffset]=useState(0);
  const [items,setItems]=useState<ContactSubmissionSummary[]>([]),[total,setTotal]=useState(0),[selected,setSelected]=useState<number[]>([]);
  const [detail,setDetail]=useState<ContactSubmissionDetail|null>(null),[action,setAction]=useState<ContactTriage|'delete'>('read');
  const [error,setError]=useState(''),[busy,setBusy]=useState(false),[loading,setLoading]=useState(false),[confirm,setConfirm]=useState(false),[revision,setRevision]=useState(0);
  const filter={q,triage_status:status,form_id:form,offset,limit:20};
  const labels={unread:__('Unread'),read:__('Read'),spam:__('Spam'),delete:__('Delete')};
  const report=(e:unknown)=>{setError(e instanceof Error?e.message:__('Could not load the contact inbox.'));onApiError(e);};
  const reload=async()=>{setRevision(n=>n+1);};
  useEffect(()=>{
    const controller=new AbortController();
    setLoading(true);setSelected([]);
    const timer=window.setTimeout(()=>{
      void getContactInbox({q,triage_status:status,form_id:form,offset,limit:20},controller.signal).then(data=>{setItems(data.items);setTotal(data.total);onCountChange(data.total);setError('');}).catch(e=>{if(!controller.signal.aborted)report(e);}).finally(()=>{if(!controller.signal.aborted)setLoading(false);});
    },200);
    return ()=>{controller.abort();window.clearTimeout(timer);};
  },[q,status,form,offset,revision,onCountChange]);
  async function open(item:ContactSubmissionSummary) {
    setBusy(true);setError('');
    try {let data=await getContactSubmission(item.id);setDetail(data);if(data.triage_status==='unread'){await triageContact(csrfToken,item.id,'read');data={...data,triage_status:'read'};setDetail(data);await reload();}}
    catch(e){report(e);}finally{setBusy(false);}
  }
  async function apply() {
    setConfirm(false);setBusy(true);setError('');
    try {await bulkContact(csrfToken,selected,action);if(detail&&selected.includes(detail.id))setDetail(action==='delete'?null:{...detail,triage_status:action});setSelected([]);if(offset>0&&selected.length===items.length)setOffset(Math.max(0,offset-20));await reload();}
    catch(e){report(e);}finally{setBusy(false);}
  }
  async function exportCsv() {
    setBusy(true);setError('');
    try {const blob=await exportContactInbox(filter);const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='contact-submissions.csv';a.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);}
    catch(e){report(e);}finally{setBusy(false);}
  }
  const reply=detail?.reply_to_email;
  return <div className="space-y-4 pt-1" data-testid="contact-inbox">
    {error&&<AdminAlert tone="error" className="flex flex-wrap items-center justify-between gap-2"><span>{error}</span><AdminButton variant="secondary" size="sm" onClick={()=>void reload()}>{__('Retry')}</AdminButton></AdminAlert>}
    <fieldset disabled={busy} className="m-0 min-w-0 flex flex-wrap items-end gap-3 rounded-xl border border-zinc-200 bg-zinc-50/70 p-3.5">
      <label className="flex min-w-[200px] flex-1 flex-col gap-1 text-xs font-medium text-zinc-700"><span>{__('Search messages')}</span><input type="search" className="h-9 w-full min-w-0 rounded-md border border-zinc-300 bg-white px-3 text-sm text-zinc-900 focus-visible:outline-2 focus-visible:outline-od-accent" aria-label={__('Search messages')} maxLength={100} value={q} onChange={e=>{setQ(e.target.value);setOffset(0);}} /></label>
      <label className="flex min-w-[150px] flex-col gap-1 text-xs font-medium text-zinc-700"><span>{__('Status')}</span><select className="h-9 w-full min-w-0 rounded-md border border-zinc-300 bg-white px-2.5 text-sm text-zinc-900 focus-visible:outline-2 focus-visible:outline-od-accent" aria-label={__('Message status')} value={status} onChange={e=>{setStatus(e.target.value);setOffset(0);}}><option value="">{__('All statuses')}</option>{(['unread','read','spam'] as const).map(s=><option key={s} value={s}>{labels[s]}</option>)}</select></label>
      <label className="flex min-w-[160px] flex-col gap-1 text-xs font-medium text-zinc-700"><span>{__('Form')}</span><select className="h-9 w-full min-w-0 rounded-md border border-zinc-300 bg-white px-2.5 text-sm text-zinc-900 focus-visible:outline-2 focus-visible:outline-od-accent" aria-label={__('Contact form filter')} value={form} onChange={e=>{setForm(e.target.value);setOffset(0);}}><option value="">{__('All forms')}</option>{forms.map(f=><option key={f.id} value={f.id}>{metadataLabel(f, 'title', f.title)}</option>)}</select></label>
      <AdminButton variant="secondary" size="md" onClick={()=>void exportCsv()}>{__('Export CSV')}</AdminButton>
    </fieldset>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2"><strong className="text-sm font-semibold text-zinc-950" data-testid="contact-inbox-total">{__('Contact inbox ({{count}})',{count:total})}</strong>{loading&&<span role="status" className="text-xs text-zinc-500">{__('Loading…')}</span>}</div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 text-xs font-medium text-zinc-700"><span>{__('Bulk action')}</span><select aria-label={__('Bulk action')} className="h-9 min-w-[130px] rounded-md border border-zinc-300 bg-white px-2.5 text-sm text-zinc-900 focus-visible:outline-2 focus-visible:outline-od-accent disabled:opacity-50" value={action} disabled={busy} onChange={e=>setAction(e.target.value as typeof action)}>{(['read','unread','spam','delete'] as const).map(s=><option key={s} value={s}>{labels[s]}</option>)}</select></label>
        <AdminButton variant="secondary" size="md" disabled={busy||loading||!selected.length} onClick={()=>action==='delete'?setConfirm(true):void apply()}>{__('Apply')}</AdminButton>
      </div>
    </div>
    <div className="w-full min-w-0 overflow-x-auto [scrollbar-width:thin] rounded-xl border border-zinc-200 bg-white"><table className="w-full min-w-[680px] text-left text-sm"><thead className="border-b border-zinc-200 bg-zinc-50 text-xs font-semibold uppercase tracking-wide text-zinc-500"><tr><th className="w-10 px-3 py-2.5"><input type="checkbox" className="h-4 w-4 rounded border-zinc-300 accent-od-accent focus-visible:outline-2 focus-visible:outline-od-accent" aria-label={__('Select all messages on this page')} disabled={busy||loading||!items.length} checked={items.length>0&&selected.length===items.length} onChange={e=>setSelected(e.target.checked?items.map(i=>i.id):[])} /></th><th className="px-3 py-2.5">{__('Message')}</th><th className="px-3 py-2.5">{__('Form')}</th><th className="px-3 py-2.5">{__('Status')}</th><th className="px-3 py-2.5">{__('Google Sheets')}</th><th className="px-3 py-2.5">{__('Date')}</th></tr></thead><tbody className="divide-y divide-zinc-100">{items.map(item=><tr key={item.id} className="hover:bg-zinc-50/70"><td className="px-3 py-2.5"><input type="checkbox" className="h-4 w-4 rounded border-zinc-300 accent-od-accent focus-visible:outline-2 focus-visible:outline-od-accent" aria-label={__('Select message {{id}}',{id:item.id})} disabled={busy||loading} checked={selected.includes(item.id)} onChange={e=>setSelected(prev=>e.target.checked?[...prev,item.id]:prev.filter(id=>id!==item.id))} /></td><td className="max-w-md px-3 py-2.5"><button type="button" data-testid="contact-open-message" className="text-left font-medium text-od-accent hover:underline focus-visible:outline-2 focus-visible:outline-od-accent" disabled={busy||loading} onClick={()=>void open(item)}>{item.preview_text||item.reply_to_email||`#${item.id}`}</button></td><td className="px-3 py-2.5 text-zinc-700">{item.form_name}</td><td className="px-3 py-2.5 text-zinc-700">{labels[item.triage_status]}</td><td className="px-3 py-2.5"><AdminBadge tone="neutral" data-testid="inbox-sheet-state">{item.sheet_sync_state}</AdminBadge></td><td className="px-3 py-2.5 text-xs text-zinc-600">{formatMediaDate(item.created_at)}</td></tr>)}</tbody></table></div>
    {!loading&&!items.length&&<p className="rounded-xl border border-dashed border-zinc-300 bg-zinc-50/50 p-6 text-center text-sm text-zinc-500">{__('No contact messages yet.')}</p>}
    {total>0&&<div className="flex justify-end gap-2"><AdminButton variant="secondary" size="sm" disabled={busy||loading||offset===0} onClick={()=>setOffset(Math.max(0,offset-20))}>{__('Previous')}</AdminButton><AdminButton variant="secondary" size="sm" disabled={busy||loading||offset+20>=total} onClick={()=>setOffset(offset+20)}>{__('Next')}</AdminButton></div>}
    {detail&&<div className="space-y-3">{reply&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(reply)&&<div><a data-testid="contact-reply-link" href={`mailto:${encodeURIComponent(reply).replace('%40','@')}`} className="inline-flex h-8 items-center rounded-md border border-zinc-300 bg-white px-3 text-xs font-medium text-zinc-800 transition-colors hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-od-accent">{__('Reply by email')}</a></div>}<ContactMessageDetails key={detail.id} selectedSub={detail} csrfToken={csrfToken} onUpdate={setDetail} onChanged={reload} onApiError={onApiError}/></div>}
    <ConfirmDialog open={confirm} title={__('Delete selected messages?')} description={__('Selected contact messages will be permanently deleted.')} confirmLabel={__('Delete')} busy={busy} onCancel={()=>setConfirm(false)} onConfirm={()=>void apply()} testId="confirm-delete-contact-messages" />
  </div>;
}
