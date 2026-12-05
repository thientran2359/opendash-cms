import { useEffect, useState } from 'react';
import { ApiClientError } from '../../api/client.ts';
import {
  getContactFormSheet,
  testContactFormSheet,
  updateContactFormSheet,
  type ContactFormSheetConfigPublic,
  type SheetSecretUpdateMode,
} from '../../api/contactSheets.ts';
import { AdminAlert, AdminButton } from '../../components/AdminPrimitives.tsx';
import { useI18n } from '../../i18n/index.tsx';
import { rebaseSettingsDraft } from '../shared/settingsDraft.ts';

interface Props {
  formId: number;
  csrfToken: string | null;
  onDirtyChange?: (dirty: boolean) => void;
  onApiError: (error: unknown) => void;
}

function generateSharedSecret(): string {
  const bytes = new Uint8Array(24);
  window.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function buildAppsScriptCode(secretExpr: string): string {
  return [
    '// OpenDash Contact Form -> Google Sheets Web App',
    `const OPENDASH_SECRET = ${secretExpr};`,
    '',
    'function doPost(e) {',
    '  try {',
    "    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');",
    '    if (OPENDASH_SECRET && body.secret !== OPENDASH_SECRET) {',
    "      return jsonOut({ ok: false, error: 'invalid_secret' });",
    '    }',
    '    const ss = SpreadsheetApp.getActiveSpreadsheet();',
    "    const tabName = (body.sheet_name || '').trim();",
    '    const sheet = tabName ? (ss.getSheetByName(tabName) || ss.insertSheet(tabName)) : ss.getSheets()[0];',
    "    if (!sheet) return jsonOut({ ok: false, error: 'sheet_not_found' });",
    "    if (body.event === 'test') {",
    "      return jsonOut({ ok: true, mode: 'test', sheet: sheet.getName() });",
    '    }',
    '    const sub = body.submission || {};',
    '    const headers = Array.isArray(sub.row_headers) ? sub.row_headers : [];',
    '    const row = Array.isArray(sub.row_values) ? sub.row_values : [];',
    '    if (sheet.getLastRow() === 0 && headers.length > 0) {',
    '      sheet.appendRow(headers);',
    '    }',
    '    if (row.length > 0) {',
    '      sheet.appendRow(row);',
    '    }',
    '    return jsonOut({ ok: true, submission_id: sub.id || null });',
    '  } catch (err) {',
    "    return jsonOut({ ok: false, error: 'script_exception' });",
    '  }',
    '}',
    '',
    'function jsonOut(obj) {',
    '  return ContentService.createTextOutput(JSON.stringify(obj))',
    '    .setMimeType(ContentService.MimeType.JSON);',
    '}',
  ].join('\n');
}

export function ContactFormSheetPanel({ formId, csrfToken, onDirtyChange, onApiError }: Props) {
  const { __ } = useI18n();
  const [config, setConfig] = useState<ContactFormSheetConfigPublic | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [webhookUrl, setWebhookUrl] = useState('');
  const [sheetName, setSheetName] = useState('');
  const [secretMode, setSecretMode] = useState<SheetSecretUpdateMode>('keep');
  const [secretValue, setSecretValue] = useState('');
  const [secretVisible, setSecretVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [conflict, setConflict] = useState(false);
  const [copied, setCopied] = useState(false);

  const dirty = Boolean(
    config &&
      (enabled !== config.enabled ||
        webhookUrl !== config.webhook_url ||
        sheetName !== config.sheet_name ||
        secretMode !== 'keep' ||
        secretValue.length > 0),
  );
  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);
  useEffect(() => () => onDirtyChange?.(false), [onDirtyChange]);

  const applyConfig = (data: ContactFormSheetConfigPublic) => {
    setConfig(data);
    setEnabled(data.enabled);
    setWebhookUrl(data.webhook_url);
    setSheetName(data.sheet_name);
    setSecretMode('keep');
    setSecretValue('');
    setSecretVisible(false);
  };

  const reportError = (err: unknown, fallback: string) => {
    setErrorMessage(err instanceof Error ? err.message : fallback);
    onApiError(err);
  };

  const load = async (signal?: AbortSignal) => {
    try {
      setErrorMessage('');
      applyConfig(await getContactFormSheet(formId, signal));
    } catch (err) {
      if (!signal?.aborted) {
        reportError(err, __("Could not load Google Sheets settings."));
      }
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [formId]);

  const secretExpr =
    secretMode === 'replace' && secretValue
      ? JSON.stringify(secretValue)
      : config?.has_secret && secretMode === 'keep'
        ? "'PASTE_YOUR_SECRET_HERE'"
        : "''";
  const appsScriptCode = buildAppsScriptCode(secretExpr);

  const reviewLatest = async () => {
    if (!config) return;
    setBusy(true);
    try {
      const latest = await getContactFormSheet(formId);
      const editable = (c: ContactFormSheetConfigPublic) => ({
        enabled: c.enabled,
        webhookUrl: c.webhook_url,
        sheetName: c.sheet_name,
      });
      const merged = rebaseSettingsDraft(
        editable(config),
        { enabled, webhookUrl, sheetName },
        editable(latest),
      );
      setEnabled(merged.enabled);
      setWebhookUrl(merged.webhookUrl);
      setSheetName(merged.sheetName);
      setConfig(latest);
      setConflict(false);
      setErrorMessage('');
      setNotice(__("Latest Google Sheets settings loaded. Review your changes before saving."));
    } catch (err) {
      reportError(err, __("Could not load Google Sheets settings."));
    } finally {
      setBusy(false);
    }
  };

  const handleSave = async (sendTest: boolean) => {
    if (!config) return;
    setBusy(true);
    setNotice('');
    setErrorMessage('');
    try {
      const updated = await updateContactFormSheet(csrfToken, formId, config.version, {
        enabled,
        webhook_url: webhookUrl,
        sheet_name: sheetName,
        secret_update:
          secretMode === 'replace'
            ? { mode: 'replace', value: secretValue }
            : { mode: secretMode },
      });
      applyConfig(updated);
      setConflict(false);
      if (sendTest) {
        await testContactFormSheet(csrfToken, formId);
        setNotice(__("Google Sheets connection succeeded."));
      } else {
        setNotice(__("Google Sheets settings saved."));
      }
    } catch (err) {
      setConflict(err instanceof ApiClientError && (err.status === 409 || err.status === 412));
      reportError(
        err,
        sendTest
          ? __("Could not connect to Google Sheets.")
          : __("Could not save Google Sheets settings."),
      );
    } finally {
      setBusy(false);
    }
  };

  const handleCopyScript = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(appsScriptCode);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      id="contact-form-sheets-panel"
      data-testid="contact-form-sheets-panel"
      className="space-y-4 rounded-xl border border-zinc-200 bg-zinc-50/50 p-4 sm:p-5"
    >
      <div>
        <h3 className="text-sm font-semibold text-zinc-950">{__("Google Sheets sync (Apps Script)")}</h3>
        <p className="mt-0.5 text-xs text-zinc-600">
          {__("Optionally forward new submissions to a Google Sheet via your own Google Apps Script Web App URL.")}
        </p>
      </div>

      {errorMessage && (
        <AdminAlert tone="error" className="flex flex-wrap items-center justify-between gap-2">
          <span>{errorMessage}</span>
          <div className="flex flex-wrap gap-2">
            {!config && (
              <AdminButton variant="secondary" size="sm" onClick={() => void load()} disabled={busy}>{__("Retry")}</AdminButton>
            )}
            {conflict && (
              <AdminButton variant="secondary" size="sm" onClick={() => void reviewLatest()} disabled={busy}>
                {__("Review latest settings and keep changes")}
              </AdminButton>
            )}
          </div>
        </AdminAlert>
      )}
      {notice && <AdminAlert tone="success">{notice}</AdminAlert>}

      <fieldset disabled={busy || !config} className="m-0 min-w-0 space-y-3 border-0 p-0">
        <label className="flex items-center gap-2 text-sm font-medium text-zinc-800">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
            className="h-4 w-4 rounded border-zinc-300 accent-od-accent focus-visible:outline-2 focus-visible:outline-od-accent"
          />
          {__("Enable Google Sheets sync for this form")}
        </label>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="block text-xs font-medium text-zinc-700 sm:col-span-2">
            {__("Apps Script Web App URL")}
            <input
              type="url"
              value={webhookUrl}
              onChange={(e) => setWebhookUrl(e.target.value)}
              placeholder="https://script.google.com/macros/s/.../exec"
              className="mt-1 h-9 w-full min-w-0 rounded-md border border-zinc-300 bg-white px-3 text-sm text-zinc-900 focus-visible:outline-2 focus-visible:outline-od-accent disabled:opacity-50"
            />
          </label>
          <label className="block text-xs font-medium text-zinc-700">
            {__("Sheet tab name (optional)")}
            <input
              type="text"
              value={sheetName}
              onChange={(e) => setSheetName(e.target.value)}
              placeholder="Sheet1"
              className="mt-1 h-9 w-full min-w-0 rounded-md border border-zinc-300 bg-white px-3 text-sm text-zinc-900 focus-visible:outline-2 focus-visible:outline-od-accent disabled:opacity-50"
            />
          </label>
        </div>

        <div className="space-y-2.5 rounded-lg border border-zinc-200 bg-white p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-zinc-700">
              {__("Shared secret (optional)")} ·{' '}
              <strong>{config?.has_secret ? __("Configured") : __("Not set")}</strong>
            </span>
            <AdminButton
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                setSecretMode('replace');
                setSecretValue(generateSharedSecret());
                setSecretVisible(true);
              }}
            >
              {__("Generate secret")}
            </AdminButton>
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <select
              aria-label={__("Shared secret action")}
              value={secretMode}
              onChange={(e) => setSecretMode(e.target.value as SheetSecretUpdateMode)}
              className="h-9 w-full min-w-0 rounded-md border border-zinc-300 bg-white px-2.5 text-sm text-zinc-900 focus-visible:outline-2 focus-visible:outline-od-accent disabled:opacity-50"
            >
              <option value="keep">{__("Keep current secret")}</option>
              <option value="replace">{__("Set a new secret")}</option>
              <option value="clear">{__("Clear secret")}</option>
            </select>
            {secretMode === 'replace' && (
              <div className="flex items-center gap-2">
                <input
                  type={secretVisible ? 'text' : 'password'}
                  aria-label={__("New shared secret")}
                  value={secretValue}
                  onChange={(e) => setSecretValue(e.target.value)}
                  placeholder={__("Enter shared secret")}
                  className="h-9 w-full min-w-0 rounded-md border border-zinc-300 bg-white px-3 text-sm text-zinc-900 focus-visible:outline-2 focus-visible:outline-od-accent disabled:opacity-50"
                />
                <AdminButton
                  type="button"
                  variant="secondary"
                  size="md"
                  onClick={() => setSecretVisible((v) => !v)}
                >
                  {secretVisible ? __("Hide") : __("Show")}
                </AdminButton>
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <AdminButton type="button" variant="primary" size="md" disabled={busy} onClick={() => void handleSave(false)}>
            {__("Save Google Sheets settings")}
          </AdminButton>
          <AdminButton
            type="button"
            variant="secondary"
            size="md"
            disabled={busy || !webhookUrl.trim()}
            onClick={() => void handleSave(true)}
          >
            {__("Save & test connection")}
          </AdminButton>
        </div>
      </fieldset>

      <details className="rounded-lg border border-zinc-200 bg-white p-3.5 text-xs text-zinc-700">
        <summary className="cursor-pointer font-semibold text-zinc-900">
          {__("Setup guide & Apps Script code (3 steps)")}
        </summary>
        <ol className="mt-2 list-decimal space-y-1 pl-5">
          <li>{__("Open your Google Sheet, choose Extensions -> Apps Script, paste the code below into Code.gs, and save.")}</li>
          <li>{__("Click Deploy -> New deployment -> Web app, set Execute as: Me, Who has access: Anyone, and authorize.")}</li>
          <li>{__("Copy the /exec Web App URL, paste it into Apps Script Web App URL above, and click Save & test connection.")}</li>
        </ol>
        <div className="mt-2.5 flex items-center justify-between gap-2">
          <span className="font-medium text-zinc-800">Code.gs</span>
          <AdminButton
            type="button"
            variant="secondary"
            size="sm"
            data-testid="copy-apps-script-btn"
            onClick={() => void handleCopyScript()}
          >
            {copied ? __("Copied Apps Script code") : __("Copy Apps Script")}
          </AdminButton>
        </div>
        <pre
          data-testid="apps-script-snippet"
          className="mt-2 overflow-x-auto rounded border border-zinc-200 bg-white p-2.5 text-[11px] leading-relaxed text-zinc-900"
        >
          {appsScriptCode}
        </pre>
      </details>
    </div>
  );
}
