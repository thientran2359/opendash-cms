import { metadataLabel } from '../../i18n/metadata.ts';
import { ContactInboxPanel } from './ContactInboxPanel.tsx';
import { ContactFieldRowEditor } from './ContactFieldRowEditor.tsx';
import { ContactFormSheetPanel } from './ContactFormSheetPanel.tsx';
import { snakeKeyFromLabel, uniqueFieldKey, moveArrayItem } from '../field-groups/fieldBuilderHelpers.ts';
import { slugFromTitle } from '../editor/singleEditHelpers.ts';
import { useRowUids } from '../../components/useRowUids.ts';
import { __, useI18n } from '../../i18n/index.tsx';
import { useEffect, useState } from 'react';
import {
  createContactForm,
  deleteContactForm,
  listContactForms,
  updateContactForm,
  type ContactFormField,
  type ContactFormRecord,
} from '../../api/contact.ts';
import { AdminAlert, AdminButton, AdminTabPanel, AdminTabs } from '../../components/AdminPrimitives.tsx';
import { ConfirmDialog } from '../../components/ConfirmDialog.tsx';
type ContactTabId = 'forms' | 'inbox';

interface Props {
  onDirtyChange?: (dirty: boolean) => void;
  csrfToken: string | null;
  initialTab?: ContactTabId;
  onApiError: (error: unknown) => void;
}

function defaultFields(): ContactFormField[] {
  return [
  { key: 'name', label: __("Full name"), kind: 'text', required: true },
  { key: 'email', label: __("Email"), kind: 'email', required: true },
  { key: 'message', label: __("Message"), kind: 'textarea', required: true },
  ];
}

function normalizeContactField(f: ContactFormField): ContactFormField {
  const placeholder = f.kind !== 'checkbox' && f.placeholder?.trim() ? f.placeholder.trim() : undefined;
  const default_value = f.default_value?.trim() ? f.default_value.trim() : undefined;
  const col_span = f.col_span != null && f.col_span >= 1 && f.col_span < 12 ? f.col_span : undefined;
  return {
    key: f.key,
    label: f.label,
    kind: f.kind,
    required: f.required,
    ...(f.options !== undefined ? { options: f.options } : {}),
    ...(placeholder !== undefined ? { placeholder } : {}),
    ...(default_value !== undefined ? { default_value } : {}),
    ...(col_span !== undefined ? { col_span } : {}),
  };
}

export function ContactPanel({ csrfToken, initialTab = 'forms', onDirtyChange, onApiError }: Props) {
  const { __, _x } = useI18n();
  const [optionBuffers, setOptionBuffers] = useState<Record<string, string>>({});
  const [forms, setForms] = useState<ContactFormRecord[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [slug, setSlug] = useState(() => __("contact"));
  const [title, setTitle] = useState(__("Contact"));
  const [status, setStatus] = useState<'active' | 'disabled'>('active');
  const [fields, setFields] = useState<ContactFormField[]>(defaultFields);
  const [replyToField, setReplyToField] = useState<string>('email');
  const [inboxCount,setInboxCount]=useState(0);
  const [slugEdited,setSlugEdited]=useState(false);
  const [manualKeys,setManualKeys]=useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [activeTab, setActiveTab] = useState<ContactTabId>(initialTab);
  const [confirmDeleteFormOpen, setConfirmDeleteFormOpen] = useState(false);
  const [sheetDirty, setSheetDirty] = useState(false);

  const fieldUids = useRowUids(fields);
  const normFieldsJson = JSON.stringify(fields.map(normalizeContactField));
  const formDirty = Boolean(selectedId ? (() => { const saved = forms.find(f => f.id === selectedId); return saved && (slug !== saved.slug || title !== saved.title || status !== saved.status || normFieldsJson !== JSON.stringify(saved.schema.fields.map(normalizeContactField)) || replyToField !== (saved.schema.reply_to_field ?? '')); })() : slug !== __('contact') || title !== __('Contact') || status !== 'active' || replyToField !== 'email' || normFieldsJson !== JSON.stringify(defaultFields().map(normalizeContactField)));
  useEffect(() => { onDirtyChange?.(formDirty || sheetDirty); }, [formDirty, sheetDirty, onDirtyChange]);
  useEffect(() => () => onDirtyChange?.(false), [onDirtyChange]);

  const reportError = (err: unknown, fallback: string) => {
    setErrorMessage(err instanceof Error ? err.message : fallback);
    onApiError(err);
  };

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const selectForm = (form: ContactFormRecord | null) => {
    setOptionBuffers({});
    setSlugEdited(false); setManualKeys(new Set());
    setErrorMessage('');
    if (!form) {
      setSelectedId(null);
      setSheetDirty(false);
      setSlug(__("contact"));
      setTitle(__("Contact"));
      setStatus('active');
      setFields(defaultFields());
      setReplyToField('email');
      return;
    }
    setSelectedId(form.id);
    setSlug(form.slug);
    setTitle(form.title);
    setStatus(form.status);
    setFields(form.schema.fields); setOptionBuffers({});
    setReplyToField(form.schema.reply_to_field ?? '');
  };

  const loadAll = async (_filterFormId?: number, autoSelectFirst = false) => {
    try {
      setErrorMessage('');
      const formList=await listContactForms();
      setForms(formList);
      if (autoSelectFirst && formList.length > 0) {
        selectForm(formList[0]);
      }
    } catch (err) {
      reportError(err, __("Could not load contact forms."));
    }
  };

  useEffect(() => {
    void loadAll(undefined, true);
  }, []);

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setNotice('');
    try {
      const payload = {
        slug: slug.trim(),
        title: title.trim(),
        status,
        schema: {
          version: 1,
          fields: fields.map(normalizeContactField),
          reply_to_field: replyToField.trim() || null,
        },
      };
      if (selectedId == null) {
        const created = await createContactForm(csrfToken, payload);
        selectForm(created);
        setNotice(__("Contact form created."));
      } else {
        const current = forms.find((f) => f.id === selectedId);
        if (!current) return;
        const updated = await updateContactForm(csrfToken, selectedId, current.version, payload);
        selectForm(updated);
        setNotice(__("Contact form updated."));
      }
      await loadAll();
    } catch (err) {
      reportError(err, __("Could not save contact form."));
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteForm = async () => {
    if (selectedId == null) return;
    const current = forms.find((f) => f.id === selectedId);
    if (!current) return;
    setBusy(true);
    setNotice('');
    setErrorMessage('');
    try {
      await deleteContactForm(csrfToken, current.id, current.version);
      selectForm(null);
      setNotice(__("Contact form deleted."));
      await loadAll(undefined, true);
    } catch (err) {
      reportError(err, __("Could not delete contact form."));
    } finally {
      setBusy(false);
    }
  };

  const handleAddField = () => {
    if (fields.length >= 20) return;
    setFields([
      ...fields,
      { key: `field_${fields.length + 1}`, label: __("Field {{value1}}", { value1: fields.length + 1 }), kind: 'text', required: false },
    ]);
  };

  return (
    <section id="contact-forms-panel" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-zinc-950">{__("Contact forms & inbox")}</h2>
          <p className="mt-0.5 text-sm text-zinc-600">{__("Design safe contact forms (no public JavaScript) and view incoming messages.")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href="#/settings/smtp"
            data-testid="contact-smtp-link"
            className="inline-flex h-8 items-center rounded-md border border-zinc-300 bg-white px-2.5 text-xs font-medium text-zinc-800 no-underline transition-colors hover:border-zinc-400 hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-od-accent"
          >{__("Email notifications")}</a>
          <AdminButton
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => {
              selectForm(null);
              setActiveTab('forms');
            }}
          >{__("+ New form")}</AdminButton>
        </div>
      </div>

      {errorMessage && <AdminAlert tone="error">{errorMessage}</AdminAlert>}
      {notice && <AdminAlert tone="success">{notice}</AdminAlert>}

      <AdminTabs
        tabs={[
          { id: 'forms', label: __("Forms"), badge: forms.length },
          { id: 'inbox', label: __("Inbox"), badge: inboxCount },
        ]}
        activeId={activeTab}
        onChange={setActiveTab}
        ariaLabel={__("Contact forms and inbox sections")}
        testId="contact-tabs"
        idPrefix="contact"
      />

      <AdminTabPanel
        active={activeTab === 'forms'}
        id="contact-panel-forms"
        labelledBy="contact-tab-forms"
        className="space-y-6"
      >
        <div className="space-y-4 pt-1">
          {forms.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {forms.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => selectForm(f)}
                  className={`inline-flex h-8 items-center rounded-md px-3 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-od-accent ${
                    selectedId === f.id
                      ? 'bg-od-accent text-white shadow-2xs'
                      : 'border border-zinc-300 bg-white text-zinc-700 hover:border-zinc-400 hover:bg-zinc-50'
                  }`}
                >
                  {metadataLabel(f, 'title', f.title)} (#{f.id})
                </button>
              ))}
            </div>
          )}

          <form onSubmit={handleSaveForm} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block text-xs font-medium text-zinc-700">{__("Slug")}<input
                  type="text"
                  value={slug}
                  onChange={(e) => {setSlug(e.target.value);setSlugEdited(true);}}
                  className="mt-1 h-9 w-full min-w-0 rounded-md border border-zinc-300 bg-white px-3 text-sm text-zinc-900 focus-visible:outline-2 focus-visible:outline-od-accent"
                  required
                />
              </label>
              <label className="block text-xs font-medium text-zinc-700">{__("Title")}<input
                  type="text"
                  value={title}
                  onChange={(e) => {setTitle(e.target.value);if(selectedId===null&&!slugEdited)setSlug(slugFromTitle(e.target.value));}}
                  className="mt-1 h-9 w-full min-w-0 rounded-md border border-zinc-300 bg-white px-3 text-sm text-zinc-900 focus-visible:outline-2 focus-visible:outline-od-accent"
                  required
                />
              </label>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block text-xs font-medium text-zinc-700">{__("Status")}<select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as 'active' | 'disabled')}
                  className="mt-1 h-9 w-full min-w-0 rounded-md border border-zinc-300 bg-white px-2.5 text-sm text-zinc-900 focus-visible:outline-2 focus-visible:outline-od-accent"
                >
                  <option value="active">{_x("Active", "feature.contact")}</option>
                  <option value="disabled">{_x("Disabled", "feature.contact")}</option>
                </select>
              </label>
              <label className="block text-xs font-medium text-zinc-700">{__("Reply-To field (optional)")}
                <select value={replyToField} onChange={e=>setReplyToField(e.target.value)} className="mt-1 h-9 w-full min-w-0 rounded-md border border-zinc-300 bg-white px-2.5 text-sm text-zinc-900 focus-visible:outline-2 focus-visible:outline-od-accent">
                  <option value="">{__("None")}</option>{fields.filter(f=>f.kind==='email').map(f=><option key={f.key} value={f.key}>{metadataLabel(f, 'label', f.label)}</option>)}
                </select>
              </label>
            </div>

            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-zinc-700">{__("Fields ({{count}}/20)", { count: fields.length })}</span>
                <AdminButton
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={handleAddField}
                  disabled={fields.length >= 20}
                >{_x("+ Add field", "feature.contact")}</AdminButton>
              </div>
              <div className="hidden grid-cols-12 items-center gap-2 px-2 text-[11px] font-semibold uppercase tracking-wide text-zinc-500 sm:grid">
                <span className="col-span-3">{__("Key")}</span>
                <span className="col-span-4">{__("Label")}</span>
                <span className="col-span-3">{__("Type")}</span>
                <span className="col-span-1 text-center">{__("Required")}</span>
                <span className="col-span-1 text-right sr-only">{__("Remove")}</span>
              </div>
              {fields.map((f, idx) => (
                <ContactFieldRowEditor
                  key={fieldUids[idx]}
                  field={f}
                  idx={idx}
                  uid={fieldUids[idx]}
                  totalFields={fields.length}
                  selectedId={selectedId}
                  optionBuffer={optionBuffers[fieldUids[idx]]}
                  isManualKey={manualKeys.has(fieldUids[idx])}
                  onUpdateField={(rowIdx, nextField) => {
                    const prevKey = fields[rowIdx]?.key;
                    const next = [...fields];
                    next[rowIdx] = nextField;
                    if (prevKey && replyToField === prevKey && nextField.key !== prevKey) {
                      setReplyToField(nextField.key);
                    }
                    setFields(next);
                  }}
                  onMarkManualKey={(uid) => setManualKeys((prev) => new Set(prev).add(uid))}
                  onRemoveField={(rowIdx) => {
                    const removedKey = fields[rowIdx]?.key;
                    setFields(fields.filter((_, i) => i !== rowIdx));
                    if (removedKey && replyToField === removedKey) setReplyToField('');
                  }}
                  onMoveField={(from, to) => setFields(moveArrayItem(fields, from, to))}
                  onOptionBufferChange={(uid, rawVal, opts) => {
                    setOptionBuffers((prev) => ({ ...prev, [uid]: rawVal }));
                    const next = [...fields];
                    const cur = next[idx];
                    const nextDef =
                      cur.default_value && opts.includes(cur.default_value)
                        ? cur.default_value
                        : undefined;
                    next[idx] = { ...cur, options: opts, default_value: nextDef };
                    setFields(next);
                  }}
                  deriveAutoKey={(labelVal, rowIdx) =>
                    uniqueFieldKey(
                      snakeKeyFromLabel(labelVal),
                      fields.filter((_, i) => i !== rowIdx),
                    )
                  }
                />
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2">
              <AdminButton
                type="submit"
                variant="primary"
                size="md"
                loading={busy}
                disabled={busy}
              >
                {selectedId == null ? __("Create form") : __("Save form")}
              </AdminButton>
              {selectedId != null && (
                <AdminButton
                  type="button"
                  variant="danger"
                  size="md"
                  disabled={busy}
                  onClick={() => setConfirmDeleteFormOpen(true)}
                >{__("Delete form")}</AdminButton>
              )}
            </div>
          </form>
        </div>

        {selectedId != null ? (
          <ContactFormSheetPanel
            key={selectedId}
            formId={selectedId}
            csrfToken={csrfToken}
            onDirtyChange={setSheetDirty}
            onApiError={onApiError}
          />
        ) : (
          <div className="rounded-xl border border-dashed border-zinc-300 bg-zinc-50/60 p-4 text-xs text-zinc-600">
            {__("Save this contact form first to connect Google Sheets sync.")}
          </div>
        )}
      </AdminTabPanel>

      <AdminTabPanel
        active={activeTab === 'inbox'}
        id="contact-panel-inbox"
        labelledBy="contact-tab-inbox"
      >
        {activeTab === 'inbox' && <ContactInboxPanel forms={forms} csrfToken={csrfToken} onApiError={onApiError} onCountChange={setInboxCount} />}
      </AdminTabPanel>

      <ConfirmDialog
        open={confirmDeleteFormOpen}
        title={__("Delete contact form?")}
        description={__("Delete contact form “{{title}}” (#{{id}})? Existing public submissions using this slug will stop working.", { title, id: selectedId ?? '' })}
        confirmLabel={busy ? __("Deleting…") : __("Delete form")}
        busy={busy}
        testId="confirm-delete-contact-form-dialog"
        onCancel={() => setConfirmDeleteFormOpen(false)}
        onConfirm={() => {
          setConfirmDeleteFormOpen(false);
          void handleDeleteForm();
        }}
      />


    </section>
  );
}
