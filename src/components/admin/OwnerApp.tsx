import { useState } from 'react';
import { install, isInstalled, isIOS, testAlert, turnOffAlerts, turnOnAlerts, useAlertState, useCanInstall } from '../../lib/pwa';
import { toast } from '../../lib/toast';
import { Icon } from '../Icon';

/** Ready when the app is on the home screen and alerts are on. Until then the dashboard shows this near the top. */
export function useOwnerAppReady(): boolean {
  const alerts = useAlertState();
  return isInstalled() && alerts === 'on';
}

/**
 * "On this phone": install the owner app and turn on alerts for new orders and chats.
 * Two rows, one button each, and only the step that is still to do.
 */
export function OwnerApp() {
  const canInstall = useCanInstall();
  const alerts = useAlertState();
  const [busy, setBusy] = useState(false);
  const installed = isInstalled();
  const secure = typeof window !== 'undefined' && window.isSecureContext;

  const onAlerts = async () => {
    setBusy(true);
    const problem = alerts === 'on' ? (await turnOffAlerts(), null) : await turnOnAlerts();
    setBusy(false);
    if (problem) toast(problem);
    else if (alerts !== 'on') toast('Alerts are on', { detail: 'You’ll get one for each new order and chat.' });
  };

  const row = 'flex items-center justify-between gap-4 py-3.5';
  const button = 'shrink-0 rounded-full bg-ink px-4 py-2 text-xs font-bold text-white disabled:bg-line disabled:text-muted-2';

  return (
    <section>
      <h2 className="mb-1 text-[13px] font-extrabold">On this phone</h2>
      {!secure ? (
        <p className="text-[13px] leading-relaxed text-muted-2">Installing the app and alerts work on the shop’s secure (https) address, not on this test link.</p>
      ) : (
        <div className="divide-y divide-line border-y border-line">
          <div className={row}>
            <span className="min-w-0">
              <span className="flex items-center gap-2 text-[13px] font-semibold">
                <Icon name="grid" size={15} stroke={2} className="text-muted-2" /> The owner app
              </span>
              {/* Only when there's no Install button: then she needs to know how to add it herself. */}
              {installed || canInstall ? null : (
                <span className="block text-xs text-muted-2">
                  {isIOS() ? 'In Safari: tap Share, then Add to Home Screen.' : 'In Chrome: open the menu (⋮), then Install app or Add to home screen.'}
                </span>
              )}
            </span>
            {!installed && canInstall ? (
              <button type="button" onClick={() => install()} className={button}>
                Install
              </button>
            ) : installed ? (
              <Icon name="check" size={18} stroke={2.4} className="shrink-0 text-ok" />
            ) : null}
          </div>

          <div className={row}>
            <span className="min-w-0">
              <span className="flex items-center gap-2 text-[13px] font-semibold">
                <Icon name="receipt" size={15} stroke={2} className="text-muted-2" /> Alerts for new orders and chats
              </span>
              {/* Only when there's something to do or to know; "off" with its Turn on button needs no words. */}
              {alerts === 'off' ? null : (
                <span className="block text-xs text-muted-2">
                  {alerts === 'on' ? (
                    <button type="button" onClick={() => testAlert()} className="font-semibold text-accent">
                      Send a test
                    </button>
                  ) : alerts === 'needs-install' ? (
                    'Add the app to your home screen first, then turn alerts on from there.'
                  ) : alerts === 'blocked' ? (
                    'Blocked. Allow notifications for this site in the phone’s settings, then come back.'
                  ) : (
                    'This browser can’t show alerts. Try Chrome.'
                  )}
                </span>
              )}
            </span>
            {alerts === 'on' || alerts === 'off' ? (
              <button type="button" onClick={onAlerts} disabled={busy} className={alerts === 'on' ? 'shrink-0 px-1 text-xs font-semibold text-muted-2' : button}>
                {alerts === 'on' ? 'Turn off' : 'Turn on'}
              </button>
            ) : null}
          </div>
        </div>
      )}
    </section>
  );
}
