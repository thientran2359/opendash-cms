import { enumLabel } from '../../i18n/enumLabels.ts';
import { metadataLabel } from '../../i18n/metadata.ts';
import { useEffect, useState } from 'react';
import { useI18n } from '../../i18n/index.tsx';
import { AdminAlert, AdminButton } from '../../components/AdminPrimitives.tsx';
import { getContactSubmission, type ContactSubmissionDetail } from '../../api/contact.ts';
import { getContactFormSheet, syncContactSubmissionSheet } from '../../api/contactSheets.ts';
import { notifyContactSubmission } from '../../api/smtp.ts';
import { mailProviderDisplayLabel } from './EmailProviderFields.tsx';

export function ContactMessageDetails({
  selectedSub,
  csrfToken,
  onUpdate,
  onChanged,
  onApiError,
}: {
  selectedSub: ContactSubmissionDetail;
  csrfToken: string | null;
  onUpdate: (v: ContactSubmissionDetail) => void;
  onChanged: () => Promise<void>;
  onApiError: (e: unknown) => void;
}) {
  const { __ } = useI18n();
  const [busy, setBusy] = useState(false);
  const [ackDupRisk, setAckDupRisk] = useState(false);
  const [error, setError] = useState('');

  const [sheetBusy, setSheetBusy] = useState(false);
  const [ackSheetDupRisk, setAckSheetDupRisk] = useState(false);
  const [sheetError, setSheetError] = useState('');
  const [formHasSheetUrl, setFormHasSheetUrl] = useState(false);

  useEffect(() => {
    if (selectedSub.sheet_delivery_attempts.length > 0) {
      return;
    }
    const controller = new AbortController();
    void getContactFormSheet(selectedSub.form_id, controller.signal)
      .then((cfg) => {
        if (!controller.signal.aborted) {
          setFormHasSheetUrl(Boolean(cfg.webhook_url.trim()));
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setFormHasSheetUrl(false);
        }
      });
    return () => controller.abort();
  }, [selectedSub.form_id, selectedSub.sheet_delivery_attempts.length]);

  const reportError = (e: unknown, fallback: string) => {
    setError(e instanceof Error ? e.message : fallback);
    onApiError(e);
  };
  const reportSheetError = (e: unknown, fallback: string) => {
    setSheetError(e instanceof Error ? e.message : fallback);
    onApiError(e);
  };

  const latestEmail =
    selectedSub.notification_attempts[selectedSub.notification_attempts.length - 1];
  const canRetryEmail = Boolean(
    latestEmail &&
      latestEmail.state !== 'sent' &&
      latestEmail.state !== 'sending' &&
      latestEmail.attempt_number < 3,
  );

  const latestSheet =
    selectedSub.sheet_delivery_attempts[selectedSub.sheet_delivery_attempts.length - 1];
  const canRetrySheet = latestSheet
    ? latestSheet.state !== 'sent' &&
      latestSheet.state !== 'sending' &&
      latestSheet.attempt_number < 3
    : formHasSheetUrl;

  return (
    <div className="space-y-3">
      {error && <AdminAlert tone="error">{error}</AdminAlert>}
      {sheetError && <AdminAlert tone="error">{sheetError}</AdminAlert>}

      <div className="mt-3 rounded-xl border border-zinc-200 bg-zinc-50/60 p-4 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <strong className="text-zinc-900">
            {__("Message details #{{id}}", { id: selectedSub.id })}
          </strong>
          <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-500">
            <span>{__("Email delivery status: {{state}}", { state: enumLabel(selectedSub.notification_state) })}</span>
            <span>{__("Google Sheets sync: {{state}}", { state: enumLabel(selectedSub.sheet_sync_state) })}</span>
          </div>
        </div>

        <dl className="mt-2 space-y-1.5">
          {selectedSub.schema_snapshot.fields.map((field) => (
            <div key={field.key} className="grid grid-cols-1 gap-1 sm:grid-cols-3 sm:gap-2">
              <dt className="font-medium text-zinc-700">{metadataLabel(field, 'label', field.label)}</dt>
              <dd className="whitespace-pre-wrap break-words text-zinc-900 sm:col-span-2">
                {String(selectedSub.values[field.key] ?? '')}
              </dd>
            </div>
          ))}
        </dl>

        {selectedSub.notification_attempts.length > 0 && (
          <div className="mt-3 border-t border-zinc-200 pt-2">
            <p className="text-xs font-semibold text-zinc-700">{__("Email notification history")}</p>
            <ul className="mt-1 list-none space-y-1 pl-0 text-xs text-zinc-600">
              {selectedSub.notification_attempts.map((att) => (
                <li key={att.id}>
                  {__("Attempt #{{attempt}} ({{provider}}): {{state}}", {
                    attempt: att.attempt_number,
                    provider: mailProviderDisplayLabel(att.provider),
                    state: enumLabel(att.state),
                  })}
                  {att.diagnostic_code ? ` (${att.diagnostic_code})` : ''}
                </li>
              ))}
            </ul>
            {canRetryEmail && latestEmail && (
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {latestEmail.state === 'unknown' && (
                  <label className="flex items-center gap-1.5 text-xs text-amber-800">
                    <input
                      type="checkbox"
                      checked={ackDupRisk}
                      onChange={(e) => setAckDupRisk(e.target.checked)}
                      className="h-4 w-4 rounded border-zinc-300 accent-od-accent focus-visible:outline-2 focus-visible:outline-od-accent"
                    />
                    {__("Acknowledge duplicate delivery risk (unknown)")}
                  </label>
                )}
                <AdminButton
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={busy || (latestEmail.state === 'unknown' && !ackDupRisk)}
                  onClick={async () => {
                    setBusy(true);
                    setError('');
                    try {
                      await notifyContactSubmission(csrfToken, selectedSub.id, latestEmail.version, ackDupRisk);
                      const refreshed = await getContactSubmission(selectedSub.id);
                      onUpdate(refreshed);
                      setAckDupRisk(false);
                      await onChanged();
                    } catch (err) {
                      reportError(err, __("Could not resend email notification."));
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  {__("Resend email notification")}
                </AdminButton>
              </div>
            )}
          </div>
        )}

        <div className="mt-3 border-t border-zinc-200 pt-2" data-testid="contact-sheet-history">
          <p className="text-xs font-semibold text-zinc-700">{__("Google Sheets sync history")}</p>
          {selectedSub.sheet_delivery_attempts.length > 0 ? (
            <ul className="mt-1 list-none space-y-1 pl-0 text-xs text-zinc-600">
              {selectedSub.sheet_delivery_attempts.map((att) => (
                <li key={att.id}>
                  {__("Attempt #{{attempt}}: {{state}}", {
                    attempt: att.attempt_number,
                    state: enumLabel(att.state),
                  })}
                  {att.diagnostic_code ? ` (${att.diagnostic_code})` : ''}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-xs text-zinc-500">
              {formHasSheetUrl
                ? __("Not synced yet.")
                : __("Google Sheets sync is not configured for this form.")}
            </p>
          )}
          {canRetrySheet && (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {latestSheet?.state === 'unknown' && (
                <label className="flex items-center gap-1.5 text-xs text-amber-800">
                  <input
                    type="checkbox"
                    checked={ackSheetDupRisk}
                    onChange={(e) => setAckSheetDupRisk(e.target.checked)}
                    className="h-4 w-4 rounded border-zinc-300 accent-od-accent focus-visible:outline-2 focus-visible:outline-od-accent"
                  />
                  {__("Acknowledge duplicate Google Sheets row risk (unknown)")}
                </label>
              )}
              <AdminButton
                type="button"
                variant="secondary"
                size="sm"
                data-testid="contact-sync-sheet-btn"
                disabled={sheetBusy || (latestSheet?.state === 'unknown' && !ackSheetDupRisk)}
                onClick={async () => {
                  setSheetBusy(true);
                  setSheetError('');
                  try {
                    await syncContactSubmissionSheet(
                      csrfToken,
                      selectedSub.id,
                      latestSheet?.version ?? 0,
                      ackSheetDupRisk,
                    );
                    const refreshed = await getContactSubmission(selectedSub.id);
                    onUpdate(refreshed);
                    setAckSheetDupRisk(false);
                    await onChanged();
                  } catch (err) {
                    reportSheetError(err, __("Could not sync submission to Google Sheets."));
                  } finally {
                    setSheetBusy(false);
                  }
                }}
              >
                {latestSheet ? __("Retry Google Sheets sync") : __("Sync to Google Sheets")}
              </AdminButton>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
