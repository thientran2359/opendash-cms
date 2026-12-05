import { metadataLabel } from '../../i18n/metadata.ts';
import { useRowUids } from '../../components/useRowUids.ts';
import React, { useEffect, useState } from 'react';
import { getEffectiveEditorConfig, type ContentListColumn, type ContentListColumnKind } from '../../api/content.ts';
import type { FieldSpec } from '../../fields/types.ts';
import type { TaxonomyDefinition } from '../../api/taxonomy.ts';
import { AdminAlert, AdminButton } from '../../components/AdminPrimitives.tsx';
import { __, useI18n } from '../../i18n/index.tsx';
const MAX_COLUMNS = 8;
const SELECT_CLASS =
  'h-8 w-full min-w-0 rounded-md border border-zinc-300 bg-white px-2 text-xs text-zinc-900 focus-visible:outline-2 focus-visible:outline-od-accent disabled:opacity-50';
const INPUT_CLASS =
  'h-8 w-full min-w-0 rounded-md border border-zinc-300 bg-white px-2.5 text-xs text-zinc-900 focus-visible:outline-2 focus-visible:outline-od-accent disabled:opacity-50';

interface ContentTypeColumnsEditorProps {
  typeKey: string;
  columns: ContentListColumn[];
  availableTaxonomies: TaxonomyDefinition[];
  hierarchical: boolean;
  disabled: boolean;
  onChange: (next: ContentListColumn[]) => void;
}

export const ContentTypeColumnsEditor: React.FC<ContentTypeColumnsEditorProps> = ({
  typeKey,
  columns,
  availableTaxonomies,
  hierarchical,
  disabled,
  onChange,
}) => {
  useI18n();
  const [liveStatus, setLiveStatus] = useState('');
  const [fields, setFields] = useState<FieldSpec[]>([]);
  const [fieldsError, setFieldsError] = useState('');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let current = true;
    setFields([]); setFieldsError('');
    void getEffectiveEditorConfig(typeKey).then(config => {
      if (current) setFields(Object.values(config.effective_fields)
        .filter(field => field.effective_status === 'active').map(field => field.definition));
    }).catch(error => {
      if (current) setFieldsError(error instanceof Error ? error.message : __("Could not load available fields."));
    });
    return () => { current = false; };
  }, [typeKey, retry]);

  const rowUids = useRowUids(columns);
  const addColumn = () => {
    if (columns.length >= MAX_COLUMNS) return;
    onChange([...columns, { kind: 'field', key: '', label: null }]);
    setLiveStatus(__("Added list column slot."));
  };

  const updateColumn = (index: number, patch: Partial<ContentListColumn>) => {
    onChange(columns.map((col, idx) => (idx === index ? { ...col, ...patch } : col)));
  };

  const removeColumn = (index: number) => {
    onChange(columns.filter((_, idx) => idx !== index));
    setLiveStatus(__("Removed column {{value1}}.", { value1: index + 1 }));
  };

  const moveColumn = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= columns.length) return;
    const next = [...columns];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    onChange(next);
    setLiveStatus(__("Moved column to position {{value1}}.", { value1: target + 1 }));
  };

  return (
    <div className="space-y-3 rounded-lg border border-zinc-200 bg-zinc-50/50 p-4">
      <h4 className="text-xs font-semibold uppercase tracking-wide text-zinc-700">
        {__("Admin table columns (list_columns)")} ({columns.length}/{MAX_COLUMNS})
      </h4>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-zinc-500">
          {__("Configure extra columns shown in the Entry List table (Private field columns are filtered by role).")}
        </p>
        <AdminButton
          type="button"
          variant="secondary"
          size="sm"
          disabled={disabled || columns.length >= MAX_COLUMNS}
          onClick={addColumn}
        >
          {__("+ Add column")}
        </AdminButton>
      </div>

      {fieldsError && (
        <AdminAlert tone="error" className="flex flex-wrap items-center justify-between gap-2">
          <span>{fieldsError}</span>
          <AdminButton type="button" variant="secondary" size="sm" disabled={disabled} onClick={() => setRetry(value => value + 1)}>
            {__("Retry")}
          </AdminButton>
        </AdminAlert>
      )}
      <span className="sr-only" aria-live="polite">{liveStatus}</span>

      {columns.length === 0 ? (
        <p className="rounded border border-dashed border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-500">
          {__("No extra list columns configured yet.")}
        </p>
      ) : (
        <ul className="space-y-2">
          {columns.map((col, idx) => (
            <li
              key={rowUids[idx]}
              className="grid grid-cols-1 gap-2 rounded-md border border-zinc-200 bg-white p-2.5 sm:grid-cols-[140px_1fr_1fr_auto]"
            >
              <select
                aria-label={__("Column {{value1}} type", { value1: idx + 1 })}
                className={SELECT_CLASS}
                value={col.kind}
                disabled={disabled}
                onChange={e => {
                  const kind = e.target.value as ContentListColumnKind;
                  const defaultKey =
                    kind === 'taxonomy'
                      ? (availableTaxonomies[0]?.key ?? 'category')
                      : kind === 'menu_order'
                        ? 'menu_order'
                        : kind === 'parent'
                          ? 'parent_id'
                          : '';
                  updateColumn(idx, { kind, key: defaultKey });
                }}
              >
                <option value="field">{__("Custom field")}</option>
                <option value="taxonomy">{__("Taxonomy")}</option>
                <option value="menu_order">{__("Menu order")}</option>
                {hierarchical && <option value="parent">{__("Parent entry")}</option>}
              </select>

              {col.kind === 'taxonomy' ? (
                <select
                  aria-label={__("Column {{value1}} taxonomy key", { value1: idx + 1 })}
                  className={SELECT_CLASS}
                  value={col.key}
                  disabled={disabled}
                  onChange={e => updateColumn(idx, { key: e.target.value })}
                >
                  {availableTaxonomies.map(tax => (
                    <option key={tax.key} value={tax.key}>
                      {metadataLabel(tax, 'label', tax.label)} ({tax.key})
                    </option>
                  ))}
                  {col.key && !availableTaxonomies.some(t => t.key === col.key) && (
                    <option value={col.key}>{col.key}</option>
                  )}
                </select>
              ) : col.kind === 'field' ? (
                <select
                  aria-label={__("Column {{value1}} field key", { value1: idx + 1 })}
                  className={SELECT_CLASS} value={col.key} disabled={disabled}
                  onChange={e => updateColumn(idx, { key: e.target.value })}
                >
                  <option value="">{__("Choose a field")}</option>
                  {fields.map(field => <option key={field.key} value={field.key}>{metadataLabel(field, 'label', field.label)} ({field.key})</option>)}
                  {col.key && !fields.some(field => field.key === col.key) && <option value={col.key}>{col.key} — {__("Unavailable field")}</option>}
                </select>
              ) : (
                <input
                  type="text"
                  readOnly
                  aria-label={__("System column key")}
                  className={`${INPUT_CLASS} bg-zinc-100 font-mono text-zinc-500`}
                  value={col.kind === 'parent' ? 'parent_id' : 'menu_order'}
                />
              )}

              <input
                type="text"
                aria-label={__("Column {{value1}} display label", { value1: idx + 1 })}
                className={INPUT_CLASS}
                placeholder={__("Optional heading override")}
                value={col.label ?? ''}
                disabled={disabled}
                maxLength={100}
                onChange={e => updateColumn(idx, { label: e.target.value || null })}
              />

              <div className="flex items-center justify-end gap-1">
                <button
                  type="button"
                  disabled={disabled || idx === 0}
                  aria-label={__("Move column {{value1}} up", { value1: idx + 1 })}
                  onClick={() => moveColumn(idx, -1)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-zinc-300 bg-white text-xs text-zinc-700 transition-colors hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-od-accent disabled:opacity-40"
                >
                  ↑
                </button>
                <button
                  type="button"
                  disabled={disabled || idx === columns.length - 1}
                  aria-label={__("Move column {{value1}} down", { value1: idx + 1 })}
                  onClick={() => moveColumn(idx, 1)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-zinc-300 bg-white text-xs text-zinc-700 transition-colors hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-od-accent disabled:opacity-40"
                >
                  ↓
                </button>
                <button
                  type="button"
                  disabled={disabled}
                  aria-label={__("Remove column {{value1}}", { value1: idx + 1 })}
                  onClick={() => removeColumn(idx)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-rose-200 bg-rose-50 text-xs font-medium text-rose-700 transition-colors hover:bg-rose-100 focus-visible:outline-2 focus-visible:outline-od-accent disabled:opacity-40"
                >
                  ×
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
