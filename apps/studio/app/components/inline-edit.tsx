import { Button, Field } from '@marea/ui';
import {
  useEffect,
  useRef,
  useState,
  type InputHTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
  type SyntheticEvent,
} from 'react';

interface Problem {
  message: string;
  link?: { href: string; label: string };
}

export type SaveResult = { type: 'saved'; value: string } | ({ type: 'failed' } & Problem);

interface InlineEditProps {
  value: string;
  text: { label: string; open: string; save: string; cancel: string; saved: string };
  input?: Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>;
  show: (value: string) => ReactNode;
  check: (draft: string) => { value: string } | { error: string };
  save: (value: string) => Promise<SaveResult>;
  normalize?: (typed: string) => string;
  hint?: string;
}

export function InlineEdit(props: Readonly<InlineEditProps>) {
  const { value, text, input, show, check, save, normalize, hint } = props;
  const [saved, setSaved] = useState(value);
  const [draft, setDraft] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem>();
  const [notice, setNotice] = useState('');
  const [alert, setAlert] = useState('');
  const opener = useRef<HTMLButtonElement>(null);
  const editing = draft !== undefined;

  const restoreFocus = useRef(false);

  useEffect(() => {
    if (!editing && restoreFocus.current) {
      restoreFocus.current = false;
      opener.current?.focus({ preventScroll: true });
    }
  }, [editing]);

  const close = () => {
    restoreFocus.current = true;
    setDraft(undefined);
    setProblem(undefined);
  };

  const submit = async (event: SyntheticEvent) => {
    event.preventDefault();
    const checked = check(draft ?? '');
    if ('error' in checked) {
      setProblem({ message: checked.error });
      return;
    }
    if (checked.value === saved) {
      close();
      return;
    }
    setBusy(true);
    setAlert('');
    const result = await save(checked.value);
    setBusy(false);
    if (result.type === 'saved') {
      setSaved(result.value);
      setNotice(text.saved);
      close();
    } else {
      setProblem(result);
      setAlert(result.message);
    }
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') close();
  };

  return (
    <div className="grid gap-2">
      {editing ? (
        <form onSubmit={(event) => void submit(event)} onKeyDown={onKeyDown} className="grid gap-2">
          <Field
            {...input}
            label={text.label}
            value={draft}
            error={problem?.message}
            hint={hint}
            autoFocus
            onChange={(event) => {
              setDraft(normalize ? normalize(event.target.value) : event.target.value);
            }}
          />
          {problem?.link ? (
            <a href={problem.link.href} className="text-sm underline">
              {problem.link.label}
            </a>
          ) : null}
          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={busy}>
              {text.save}
            </Button>
            <Button type="button" size="sm" variant="secondary" onClick={close}>
              {text.cancel}
            </Button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          {show(saved)}
          <Button
            ref={opener}
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => {
              setNotice('');
              setDraft(saved);
            }}
          >
            {text.open}
          </Button>
        </div>
      )}
      <p aria-live="polite" className="text-sm">
        {notice}
      </p>
      <p role="alert" className="sr-only">
        {alert}
      </p>
    </div>
  );
}
