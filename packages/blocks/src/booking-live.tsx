import { createSiteTranslator, formatDuration, type Locale } from '@marea/i18n';
import {
  bookableDays,
  bookingGuestSchema,
  bookingVersion,
  freeStarts,
  LIMITS,
  type BookingConfig,
  type PhoneCountry,
} from '@marea/schema';
import { canonicalPhone } from '@marea/schema/booking-phone';
import { phoneCountryOfZone } from '@marea/schema/booking-zone-country';
import { useMemo, useRef, useState, type SyntheticEvent } from 'react';
import {
  fieldId,
  GuestFields,
  ServiceAndDay,
  type Field,
  type GuestField,
  type Wrong,
} from './booking-fields.tsx';
import { costText, whenText, zoneText } from './booking-format.ts';
import { readBusy, submitBooking, type BookingProblem } from './booking-submit.ts';
import { BookingTimes, type TimesState } from './booking-times.tsx';
import type { BlockProps } from './types.ts';
import { useVisitorForm, VisitorFormShell } from './visitor-form.tsx';

const own = createSiteTranslator('bookingSend');

const shared = createSiteTranslator('contactSend');

const OWN_PROBLEMS = [
  'booking.unavailable',
  'booking.stale',
  'booking.taken',
  'booking.not_offered',
  'booking.full',
] as const;

const isOwn = (problem: BookingProblem): problem is (typeof OWN_PROBLEMS)[number] =>
  OWN_PROBLEMS.some((candidate) => candidate === problem);

const say = (lang: Locale, problem: BookingProblem) =>
  isOwn(problem) ? own(lang, problem) : shared(lang, problem);

const GONE: readonly BookingProblem[] = ['booking.taken', 'booking.not_offered'];

const ORDER: readonly Field[] = ['day', 'time', 'name', 'phone', 'email'];

const CONTACTS: readonly Field[] = ['phone', 'email'];

type Busy =
  | { day: string; phase: 'loading' }
  | { day: string; phase: 'failed'; problem: BookingProblem }
  | { day: string; phase: 'ready'; cells: readonly number[] };

interface Done {
  status: 'pending' | 'confirmed';
  service: string;
  start: number;
}

type Guest = Record<GuestField, string>;

const BLANK_GUEST: Guest = { name: '', phone: '', email: '' };

const guestOf = (guest: Guest, country: PhoneCountry) => ({
  ...guest,
  phone: canonicalPhone(country, guest.phone),
});

function guestProblems(lang: Locale, guest: Guest, country: PhoneCountry): Wrong {
  const parsed = bookingGuestSchema.safeParse(guestOf(guest, country));
  if (parsed.success) return {};
  const fields = new Set(parsed.error.issues.map((issue) => issue.path[0]));
  const bare = guest.phone.trim() === '' && guest.email.trim() === '';
  const wrong: Wrong = {};
  if (fields.has('name')) wrong.name = own(lang, 'nameMissing');
  if (bare) wrong.phone = own(lang, 'contactMissing');
  else if (guest.phone.trim() !== '' && fields.has('phone')) {
    wrong.phone = own(lang, 'contactInvalid');
  }
  if (guest.email.trim() !== '' && fields.has('email')) wrong.email = own(lang, 'contactInvalid');
  return wrong;
}

type BookingSection = BlockProps<'booking'>['section'];

interface BookingLiveProps {
  section: BookingSection;
  config: BookingConfig;
  theme: BlockProps<'booking'>['site']['theme'];
  lang: Locale;
  frame: string;
}

export function BookingLive({ section, config, lang, frame, theme }: Readonly<BookingLiveProps>) {
  const { id, content } = section;
  const [serviceId, setServiceId] = useState(() => config.services[0]?.id ?? '');
  const [day, setDay] = useState('');
  const [start, setStart] = useState<number | undefined>(undefined);
  const [guest, setGuest] = useState<Guest>(BLANK_GUEST);
  const [country, setCountry] = useState<PhoneCountry>(() => phoneCountryOfZone(config.timeZone));
  const [wrong, setWrong] = useState<Wrong>({});
  const [busy, setBusy] = useState<Busy | undefined>(undefined);
  const [now, setNow] = useState(() => Date.now());
  const [done, setDone] = useState<Done | undefined>(undefined);
  const ticket = useRef(0);
  const version = useMemo(() => bookingVersion(config), [config]);
  const form = useVisitorForm<BookingProblem>(
    frame,
    lang,
    fieldId(id, config.services.length > 1 ? 'service' : 'day'),
  );
  const { timeZone } = config;

  const days = useMemo(
    () =>
      bookableDays(config, now).filter(
        (candidate) => freeStarts({ config, serviceId, day: candidate, now, busy: [] }).length > 0,
      ),
    [config, serviceId, now],
  );
  const chosenDay = days.includes(day) ? day : '';
  const starts = useMemo(
    () =>
      busy?.phase === 'ready' && busy.day === chosenDay
        ? freeStarts({ config, serviceId, day: chosenDay, now, busy: busy.cells })
        : [],
    [busy, chosenDay, config, serviceId, now],
  );
  const chosen = start !== undefined && starts.includes(start) ? start : undefined;

  const clear = (field: Field) => {
    setWrong((before) => ({ ...before, [field]: undefined }));
  };

  const load = async (target: string) => {
    ticket.current += 1;
    const mine = ticket.current;
    setBusy({ day: target, phase: 'loading' });
    const result = await readBusy(frame, version, target);
    if (mine !== ticket.current) return;
    setNow(Date.now());
    setBusy(
      'busy' in result
        ? { day: target, phase: 'ready', cells: result.busy }
        : { day: target, phase: 'failed', problem: result.problem },
    );
  };

  const chooseDay = (value: string) => {
    setDay(value);
    setStart(undefined);
    clear('day');
    clear('time');
    if (value === '') {
      ticket.current += 1;
      setBusy(undefined);
    } else void load(value);
  };

  const timesState = (): TimesState | undefined => {
    if (chosenDay === '' || busy?.day !== chosenDay) return undefined;
    if (busy.phase === 'ready') return { phase: 'ready', starts };
    return busy;
  };
  const times = timesState();

  const problemsOf = (): Wrong => {
    const wrongs = guestProblems(lang, guest, country);
    if (chosenDay === '') return { ...wrongs, day: own(lang, 'dayMissing') };
    if (chosen === undefined) return { ...wrongs, time: own(lang, 'timeMissing') };
    return wrongs;
  };

  const submit = async (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    const secret = form.secret();
    if (secret === undefined) return;
    const problems = problemsOf();
    setWrong(problems);
    const first = ORDER.find((field) => problems[field] !== undefined);
    if (first !== undefined) {
      document.getElementById(fieldId(id, first))?.focus();
      return;
    }
    const clean = bookingGuestSchema.safeParse(guestOf(guest, country));
    const service = config.services.find((candidate) => candidate.id === serviceId);
    if (!clean.success || service === undefined || chosen === undefined) return;
    await form.deliver(JSON.stringify({ serviceId, chosen, ...clean.data }), async (requestId) => {
      const outcome = await submitBooking(frame, {
        requestId,
        form: version,
        serviceId,
        start: chosen,
        phoneCountry: country,
        ...clean.data,
        token: secret,
      });
      if ('sent' in outcome) {
        const cost = costText(service, lang);
        setDone({
          status: outcome.status,
          service: `${outcome.serviceName} (${cost})`,
          start: chosen,
        });
        return { sent: true };
      }
      if (GONE.includes(outcome.problem)) {
        setStart(undefined);
        void load(chosenDay);
      }
      return outcome;
    });
  };

  const when = done ? whenText(lang, timeZone, done.start) : '';
  const confirmed = done?.status === 'confirmed';
  const params = {
    service: done?.service ?? '',
    when,
    duration: formatDuration(lang, 'hour', LIMITS.bookingPendingHours),
  };
  const message = form.problem && say(lang, form.problem);
  const notice = {
    title: own(lang, confirmed ? 'confirmedTitle' : 'pendingTitle'),
    text: confirmed ? own(lang, 'confirmedText', params) : own(lang, 'pendingText', params),
    another: own(lang, 'another'),
    onAnother: () => {
      form.again(() => {
        setDone(undefined);
        setDay('');
        setStart(undefined);
        setGuest(BLANK_GUEST);
        setWrong({});
        setBusy(undefined);
        setNow(Date.now());
      });
    },
  };

  return (
    <VisitorFormShell
      form={form}
      lang={lang}
      theme={theme}
      button={content.button}
      message={message}
      onSubmit={submit}
      sent={notice}
    >
      {days.length === 0 ? (
        <p className="mb-contact-note" role="status">
          {own(lang, 'daysNone')}
        </p>
      ) : (
        <fieldset className="mb-contact-fields" disabled={form.sending}>
          <ServiceAndDay
            sectionId={id}
            lang={lang}
            services={config.services}
            serviceId={serviceId}
            days={days}
            day={chosenDay}
            error={wrong.day}
            onService={(value) => {
              setServiceId(value);
              setStart(undefined);
              clear('time');
            }}
            onDay={chooseDay}
          />
          {times ? (
            <BookingTimes
              id={fieldId(id, 'time')}
              lang={lang}
              timeZone={timeZone}
              state={times}
              chosen={chosen}
              disabled={form.sending}
              error={wrong.time}
              say={(problem) => say(lang, problem)}
              onChoose={(value) => {
                setStart(value);
                clear('time');
              }}
              onRetry={() => {
                void load(chosenDay);
              }}
            />
          ) : null}
          <p className="mb-contact-note">
            {own(lang, 'zoneNote', { zone: zoneText(lang, timeZone, now) })}
          </p>
          <GuestFields
            sectionId={id}
            lang={lang}
            values={guest}
            country={country}
            wrong={wrong}
            onChange={(field, value) => {
              setGuest((before) => ({ ...before, [field]: value }));
              for (const cleared of field === 'name' ? ['name' as const] : CONTACTS) clear(cleared);
            }}
            onCountry={(value) => {
              setCountry(value);
              for (const cleared of CONTACTS) clear(cleared);
            }}
          />
        </fieldset>
      )}
    </VisitorFormShell>
  );
}
