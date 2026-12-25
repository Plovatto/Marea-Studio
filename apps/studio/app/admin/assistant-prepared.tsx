import { isActionIntent, type AssistantAnswer, type Prepared } from '@marea/apps-kit';
import { createTranslator, panelAssistant, type Locale } from '@marea/i18n';
import { useLocale } from '../components/use-locale.ts';
import { prepare } from './assistant-store.ts';
import { formatDay, formatMoney } from './panel-ui.tsx';
import { CancelForm, ChangePlanForm, ChargeAgainForm, ExtraDaysForm } from './subscriber-forms.tsx';

const ta = createTranslator(panelAssistant);

const CHOICE =
  'min-h-11 rounded-xl border border-line-strong bg-surface px-3 text-start text-sm font-semibold text-ink hover:bg-s2 aria-disabled:opacity-60 motion-reduce:transition-none';

const FORM_KINDS: readonly Prepared['kind'][] = [
  'extra_days',
  'change_plan',
  'cancel',
  'charge_again',
];

const whoIs = ({ name, email }: Readonly<{ name: string; email: string }>) => `${name} · ${email}`;

export function preparedText(locale: Locale, prepared: Prepared) {
  switch (prepared.kind) {
    case 'missing':
      return prepared.searched === undefined
        ? ta(locale, 'preparedMissing')
        : ta(locale, 'preparedMissingCapped', {
            count: new Intl.NumberFormat(locale).format(prepared.searched),
          });
    case 'crowded':
      return ta(locale, 'preparedCrowded');
    case 'forbidden':
      return ta(locale, 'preparedForbidden');
    case 'choose':
      return ta(locale, 'preparedChoose');
    case 'nothing':
      return ta(locale, 'preparedNothing', { person: whoIs(prepared.person) });
    case 'extra_days':
      return ta(locale, 'preparedExtraDays', {
        person: whoIs(prepared.person),
        date: formatDay(locale, prepared.from),
      });
    case 'change_plan':
      return ta(locale, 'preparedChangePlan', { person: whoIs(prepared.person) });
    case 'cancel':
      return ta(locale, 'preparedCancel', { person: whoIs(prepared.person) });
    case 'charge_again':
      return ta(locale, 'preparedChargeAgain', {
        person: whoIs(prepared.person),
        amount: formatMoney(locale, prepared.amountMinor),
        date: formatDay(locale, prepared.dueDate),
      });
  }
}

function Form({ siteId, prepared }: Readonly<{ siteId: string; prepared: Prepared }>) {
  switch (prepared.kind) {
    case 'extra_days':
      return (
        <ExtraDaysForm
          siteId={siteId}
          back="assinantes"
          subscriberId={prepared.person.id}
          from={prepared.from}
        />
      );
    case 'change_plan':
      return (
        <ChangePlanForm
          siteId={siteId}
          back="assinantes"
          subscriberId={prepared.person.id}
          choices={prepared.choices}
        />
      );
    case 'cancel':
      return <CancelForm siteId={siteId} back="assinantes" subscriberId={prepared.person.id} />;
    case 'charge_again':
      return <ChargeAgainForm siteId={siteId} back="cobrancas" paymentId={prepared.paymentId} />;
    default:
      return null;
  }
}

export function PreparedCard({
  siteId,
  answer,
  busy,
}: Readonly<{ siteId: string; answer: AssistantAnswer; busy: boolean }>) {
  const locale = useLocale();
  const { intent, prepared } = answer;
  if (!prepared) return null;
  if (prepared.kind === 'choose' && isActionIntent(intent)) {
    return (
      <ul className="mt-2 grid min-w-0 gap-2" aria-label={ta(locale, 'preparedChoose')}>
        {prepared.people.map((person) => (
          <li key={person.id} className="grid min-w-0">
            <button
              type="button"
              aria-disabled={busy}
              className={CHOICE}
              onClick={() => {
                if (!busy) void prepare(siteId, intent, person.id);
              }}
            >
              <span className="wrap-anywhere">{whoIs(person)}</span>
            </button>
          </li>
        ))}
      </ul>
    );
  }
  if (!FORM_KINDS.includes(prepared.kind)) return null;
  return (
    <div className="mt-2 grid min-w-0 gap-2 rounded-xl border border-line bg-surface p-2 text-ink">
      <Form siteId={siteId} prepared={prepared} />
    </div>
  );
}
