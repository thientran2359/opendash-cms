import { useI18n } from '../../i18n/index.tsx';
import type { ContactFieldKind, ContactFormField } from '../../api/contact.ts';

interface Props {
  field: ContactFormField;
  idx: number;
  uid: string;
  totalFields: number;
  selectedId: number | null;
  optionBuffer: string | undefined;
  isManualKey: boolean;
  onUpdateField: (idx: number, nextField: ContactFormField) => void;
  onMarkManualKey: (uid: string) => void;
  onRemoveField: (idx: number) => void;
  onMoveField: (from: number, to: number) => void;
  onOptionBufferChange: (uid: string, value: string, opts: string[]) => void;
  deriveAutoKey: (label: string, idx: number, currentKey: string) => string;
}

const PRESET_COL_SPANS = new Set([4, 6, 8, 12]);
const ROW_INPUT_CLASS =
  'h-8 w-full min-w-0 rounded-md border border-zinc-300 bg-white px-2.5 text-xs text-zinc-900 focus-visible:outline-2 focus-visible:outline-od-accent disabled:opacity-50';
const ROW_SELECT_CLASS =
  'h-8 w-full min-w-0 rounded-md border border-zinc-300 bg-white px-2 text-xs text-zinc-900 focus-visible:outline-2 focus-visible:outline-od-accent disabled:opacity-50';

export function ContactFieldRowEditor({
  field,
  idx,
  uid,
  totalFields,
  selectedId,
  optionBuffer,
  isManualKey,
  onUpdateField,
  onMarkManualKey,
  onRemoveField,
  onMoveField,
  onOptionBufferChange,
  deriveAutoKey,
}: Props) {
  const { __, _x } = useI18n();
  const hasCustomSpan = field.col_span != null && !PRESET_COL_SPANS.has(field.col_span);
  const currentSpan = field.col_span ?? 12;

  return (
    <div className="grid grid-cols-1 items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50/60 p-3 sm:grid-cols-12">
      <div className="min-w-0 sm:col-span-3">
        <span className="mb-1 block text-[11px] font-medium text-zinc-500 sm:hidden">{__('Key')}</span>
        <input
          type="text"
          value={field.key}
          aria-label={__('Field key {{value1}}', { value1: idx + 1 })}
          onChange={(e) => {
            onMarkManualKey(uid);
            onUpdateField(idx, { ...field, key: e.target.value });
          }}
          className={ROW_INPUT_CLASS}
        />
      </div>
      <div className="min-w-0 sm:col-span-4">
        <span className="mb-1 block text-[11px] font-medium text-zinc-500 sm:hidden">{__('Label')}</span>
        <input
          type="text"
          value={field.label}
          aria-label={__('Field label {{value1}}', { value1: idx + 1 })}
          onChange={(e) => {
            const nextKey =
              selectedId === null && !isManualKey
                ? deriveAutoKey(e.target.value, idx, field.key)
                : field.key;
            onUpdateField(idx, { ...field, label: e.target.value, key: nextKey });
          }}
          className={ROW_INPUT_CLASS}
        />
      </div>
      <div className="min-w-0 sm:col-span-3">
        <span className="mb-1 block text-[11px] font-medium text-zinc-500 sm:hidden">{__('Type')}</span>
        <select
          value={field.kind}
          aria-label={__('Field type {{value1}}', { value1: idx + 1 })}
          onChange={(e) => {
            const kind = e.target.value as ContactFieldKind;
            const options = kind === 'select' ? field.options ?? [__('Option 1')] : undefined;
            const nextDefault =
              kind === 'checkbox'
                ? field.default_value === 'true' || field.default_value === 'false'
                  ? field.default_value
                  : undefined
                : kind === 'select'
                  ? field.default_value && options?.includes(field.default_value)
                    ? field.default_value
                    : undefined
                  : kind === 'email' && field.default_value && !field.default_value.includes('@')
                    ? undefined
                    : field.kind === 'checkbox'
                      ? undefined
                      : field.default_value;
            onUpdateField(idx, {
              ...field,
              kind,
              options,
              placeholder: kind === 'checkbox' ? undefined : field.placeholder,
              default_value: nextDefault,
            });
          }}
          className={ROW_SELECT_CLASS}
        >
          <option value="text">{_x('Text', 'feature.contact')}</option>
          <option value="email">{__('Email')}</option>
          <option value="textarea">{__('Text area')}</option>
          <option value="select">{__('Select')}</option>
          <option value="checkbox">{__('Checkbox')}</option>
        </select>
      </div>
      <div className="flex items-center justify-between gap-2 sm:col-span-2 sm:grid sm:grid-cols-2">
        <label className="flex items-center gap-1.5 text-xs text-zinc-700 sm:justify-center" title={__('Required')}>
          <input
            type="checkbox"
            checked={field.required}
            aria-label={__('Required field {{value1}}', { value1: idx + 1 })}
            onChange={(e) => onUpdateField(idx, { ...field, required: e.target.checked })}
            className="h-4 w-4 rounded border-zinc-300 accent-od-accent focus-visible:outline-2 focus-visible:outline-od-accent"
          />
          <span className="sm:hidden">{__('Required')}</span>
        </label>
        <button
          type="button"
          onClick={() => onRemoveField(idx)}
          disabled={totalFields <= 1}
          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-rose-200 bg-rose-50 text-xs font-medium text-rose-700 transition-colors hover:bg-rose-100 disabled:border-zinc-200 disabled:bg-zinc-100 disabled:text-zinc-400 disabled:opacity-100 focus-visible:outline-2 focus-visible:outline-od-accent sm:mx-auto"
          title={_x('Remove field', 'feature.contact')}
          aria-label={__('Remove field {{value1}}', { value1: idx + 1 })}
        >
          ×
        </button>
      </div>

      <div className="col-span-full grid grid-cols-1 gap-2 pt-1 sm:grid-cols-12">
        {field.kind !== 'checkbox' && (
          <input
            type="text"
            value={field.placeholder ?? ''}
            aria-label={__('Placeholder {{value1}}', { value1: idx + 1 })}
            placeholder={__('Placeholder text')}
            onChange={(e) =>
              onUpdateField(idx, {
                ...field,
                placeholder: e.target.value.trim() ? e.target.value : undefined,
              })
            }
            className={`${ROW_INPUT_CLASS} sm:col-span-4`}
          />
        )}
        {field.kind === 'checkbox' ? (
          <select
            value={field.default_value ?? ''}
            aria-label={__('Default value {{value1}}', { value1: idx + 1 })}
            onChange={(e) =>
              onUpdateField(idx, {
                ...field,
                default_value: e.target.value ? e.target.value : undefined,
              })
            }
            className={`${ROW_SELECT_CLASS} sm:col-span-8`}
          >
            <option value="">{__('None')}</option>
            <option value="true">{__('Checked')}</option>
            <option value="false">{__('Unchecked')}</option>
          </select>
        ) : field.kind === 'select' ? (
          <select
            value={field.default_value ?? ''}
            aria-label={__('Default value {{value1}}', { value1: idx + 1 })}
            onChange={(e) =>
              onUpdateField(idx, {
                ...field,
                default_value: e.target.value ? e.target.value : undefined,
              })
            }
            className={`${ROW_SELECT_CLASS} sm:col-span-4`}
          >
            <option value="">{__('None')}</option>
            {(field.options ?? []).map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        ) : (
          <input
            type={field.kind === 'email' ? 'email' : 'text'}
            value={field.default_value ?? ''}
            aria-label={__('Default value {{value1}}', { value1: idx + 1 })}
            placeholder={__('Default value')}
            onChange={(e) =>
              onUpdateField(idx, {
                ...field,
                default_value: e.target.value.trim() ? e.target.value : undefined,
              })
            }
            className={`${ROW_INPUT_CLASS} sm:col-span-4`}
          />
        )}
        <select
          value={String(currentSpan)}
          aria-label={__('Field width {{value1}}', { value1: idx + 1 })}
          onChange={(e) => {
            const val = Number(e.target.value);
            onUpdateField(idx, {
              ...field,
              col_span: Number.isFinite(val) && val >= 1 && val < 12 ? val : undefined,
            });
          }}
          className={`${ROW_SELECT_CLASS} sm:col-span-4`}
        >
          <option value="12">{__('Full width (12/12)')}</option>
          <option value="6">{__('1/2 width (6/12)')}</option>
          <option value="4">{__('1/3 width (4/12)')}</option>
          <option value="8">{__('2/3 width (8/12)')}</option>
          {hasCustomSpan && (
            <option value={String(currentSpan)}>
              {__('{{cols}}/12 width', { cols: currentSpan })}
            </option>
          )}
        </select>
      </div>

      {field.kind === 'select' && (
        <input
          type="text"
          value={optionBuffer ?? (field.options ?? []).join(', ')}
          aria-label={__('Field options {{value1}}', { value1: idx + 1 })}
          onChange={(e) => {
            const opts = e.target.value
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean);
            onOptionBufferChange(uid, e.target.value, opts);
          }}
          placeholder={__('Option 1, Option 2')}
          className={`${ROW_INPUT_CLASS} col-span-full`}
        />
      )}

      <div className="col-span-full flex gap-2 pt-0.5">
        <button
          type="button"
          disabled={idx === 0}
          onClick={() => onMoveField(idx, idx - 1)}
          className="inline-flex h-7 items-center rounded-md border border-zinc-300 bg-white px-2 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-od-accent disabled:pointer-events-none disabled:opacity-45"
        >
          {__('Move up')}
        </button>
        <button
          type="button"
          disabled={idx === totalFields - 1}
          onClick={() => onMoveField(idx, idx + 1)}
          className="inline-flex h-7 items-center rounded-md border border-zinc-300 bg-white px-2 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-od-accent disabled:pointer-events-none disabled:opacity-45"
        >
          {__('Move down')}
        </button>
      </div>
    </div>
  );
}
