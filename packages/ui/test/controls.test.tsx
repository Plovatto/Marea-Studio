import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Button, ChoiceGrid, ColorInput, Field, Segmented, Select, Switch } from '../src/index.ts';

const options = [
  { value: 'sm', label: 'Pequeno' },
  { value: 'lg', label: 'Grande' },
] as const;

afterEach(cleanup);

function ControlledColor({ onChange }: Readonly<{ onChange: (value: string) => void }>) {
  const [value, setValue] = useState('#0E6E78');
  return (
    <>
      <ColorInput
        label="Cor"
        errorMessage="Use #RRGGBB"
        value={value}
        onChange={(next) => {
          setValue(next);
          onChange(next);
        }}
      />
      <Button
        onClick={() => {
          setValue('#112233');
        }}
      >
        trocar
      </Button>
    </>
  );
}

const hexField = () => screen.getByRole<HTMLInputElement>('textbox', { name: 'Cor' });

describe('Button', () => {
  it('does not submit a form unless asked', async () => {
    const submit = vi.fn((event: { preventDefault: () => void }) => {
      event.preventDefault();
    });
    render(
      <form onSubmit={submit}>
        <Button>plain</Button>
        <Button type="submit">send</Button>
      </form>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'plain' }));
    expect(submit).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'send' }));
    expect(submit).toHaveBeenCalledTimes(1);
  });

  it('is reachable and activated by keyboard', async () => {
    const click = vi.fn();
    render(<Button onClick={click}>Salvar</Button>);
    await userEvent.tab();
    await userEvent.keyboard('{Enter}');
    await userEvent.keyboard(' ');
    expect(click).toHaveBeenCalledTimes(2);
  });
});

describe('Field', () => {
  it('is named by its label and reachable by keyboard', async () => {
    render(<Field label="Seu e-mail" />);
    await userEvent.tab();
    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Seu e-mail' }));
    expect(screen.getByRole('textbox').getAttribute('aria-invalid')).toBeNull();
  });

  it('links the error to the input', () => {
    render(<Field label="Título" error="Obrigatório" />);
    const input = screen.getByRole('textbox', { name: 'Título' });
    expect(input.getAttribute('aria-invalid')).toBe('true');
    const described = input.getAttribute('aria-describedby');
    expect(document.getElementById(described ?? '')?.textContent).toBe('Obrigatório');
  });

  it('links the error of a select to it, and has none without an error', () => {
    const { rerender } = render(
      <Select label="Tamanho" value="sm" options={options} onChange={() => undefined} />,
    );
    const select = screen.getByRole('combobox', { name: 'Tamanho' });
    expect(select.getAttribute('aria-invalid')).toBeNull();

    rerender(
      <Select
        label="Tamanho"
        value="sm"
        options={options}
        error="Não cabe"
        onChange={() => undefined}
      />,
    );
    expect(select.getAttribute('aria-invalid')).toBe('true');
    expect(
      document.getElementById(select.getAttribute('aria-describedby') ?? '')?.textContent,
    ).toBe('Não cabe');
  });

  it('links the hint and then the error to the input', () => {
    const { rerender } = render(<Field label="Endereço" hint="Uma vez por mês" />);
    const input = screen.getByRole('textbox', { name: 'Endereço' });
    const texts = () =>
      (input.getAttribute('aria-describedby') ?? '')
        .split(' ')
        .map((id) => document.getElementById(id)?.textContent);

    expect(texts()).toEqual(['Uma vez por mês']);
    rerender(<Field label="Endereço" hint="Uma vez por mês" error="Ocupado" />);
    expect(texts()).toEqual(['Uma vez por mês', 'Ocupado']);
  });

  it('keeps a description given from outside before its own hint and error', () => {
    render(
      <>
        <p id="shared">Medidas do computador</p>
        <Field label="Horizontal" aria-describedby="shared" hint="Passo de 4" error="Inválido" />
      </>,
    );
    const input = screen.getByRole('textbox', { name: 'Horizontal' });
    const texts = (input.getAttribute('aria-describedby') ?? '')
      .split(' ')
      .map((id) => document.getElementById(id)?.textContent);

    expect(texts).toEqual(['Medidas do computador', 'Passo de 4', 'Inválido']);
  });
});

describe('Select', () => {
  it('is named by its label and emits the chosen option', async () => {
    const change = vi.fn();
    render(<Select label="Tamanho" options={options} value="sm" onChange={change} />);
    await userEvent.tab();
    const select = screen.getByRole('combobox', { name: 'Tamanho' });
    expect(document.activeElement).toBe(select);
    await userEvent.selectOptions(select, 'lg');
    expect(change).toHaveBeenCalledWith('lg');
  });
});

describe('Segmented', () => {
  it('is a radio group with the current option checked that emits the chosen one', async () => {
    const change = vi.fn();
    render(<Segmented label="Tamanho" showLabel options={options} value="sm" onChange={change} />);
    const group = screen.getByRole('group', { name: 'Tamanho' });
    expect(group).toBeTruthy();
    expect(screen.getByRole<HTMLInputElement>('radio', { name: options[0].label }).checked).toBe(
      true,
    );
    await userEvent.click(screen.getByRole('radio', { name: options[1].label }));
    expect(change).toHaveBeenCalledWith(options[1].value);
  });
});

describe('Switch', () => {
  it('is a named switch that reports the opposite of its state', async () => {
    const change = vi.fn();
    render(<Switch label="Setinha" decoration=" →" checked={false} onChange={change} />);
    const control = screen.getByRole('switch', { name: 'Setinha' });
    expect(control.getAttribute('aria-checked')).toBe('false');
    await userEvent.click(control);
    expect(change).toHaveBeenCalledWith(true);
  });
});

describe('ColorInput', () => {
  it.each(['red', '#fff', '#12345g', '#1234567', '123456', 'url(x)', ''])(
    'rejects %j',
    async (typed) => {
      const change = vi.fn();
      render(<ControlledColor onChange={change} />);
      await userEvent.clear(hexField());
      if (typed) await userEvent.paste(typed);
      expect(change).not.toHaveBeenCalled();
      expect(hexField().getAttribute('aria-invalid')).toBe('true');
      expect(screen.getByText('Use #RRGGBB')).toBeDefined();
    },
  );

  it('emits a complete hex and clears the error', async () => {
    const change = vi.fn();
    render(<ControlledColor onChange={change} />);
    await userEvent.clear(hexField());
    await userEvent.type(hexField(), '#AbCdEf');
    expect(change.mock.calls).toEqual([['#ABCDEF']]);
    expect(hexField().value).toBe('#ABCDEF');
    expect(hexField().getAttribute('aria-invalid')).toBeNull();
    expect(screen.queryByText('Use #RRGGBB')).toBeNull();
  });

  it('follows a value changed from outside, dropping an invalid draft', async () => {
    render(<ControlledColor onChange={vi.fn()} />);
    await userEvent.type(hexField(), 'zz');
    await userEvent.click(screen.getByRole('button', { name: 'trocar' }));
    expect(hexField().value).toBe('#112233');
    expect(hexField().getAttribute('aria-invalid')).toBeNull();
  });

  it('names the native picker and reaches both inputs by keyboard', async () => {
    render(<ControlledColor onChange={vi.fn()} />);
    const picker = screen
      .getAllByLabelText<HTMLInputElement>('Cor')
      .find((node) => node.type === 'color');
    await userEvent.tab();
    expect(document.activeElement).toBe(picker);
    await userEvent.tab();
    expect(document.activeElement).toBe(hexField());
  });
});

describe('ChoiceGrid', () => {
  const options = [
    { value: 'a', label: 'Primeiro', preview: <i /> },
    { value: 'b', label: 'Segundo', preview: <i /> },
  ];

  it('reports a pick once and a click on the picked option as a reselect', async () => {
    const change = vi.fn();
    const reselect = vi.fn();
    render(
      <ChoiceGrid
        label="Escolha"
        look="fill"
        value="a"
        options={options}
        onChange={change}
        onReselect={reselect}
      />,
    );
    await userEvent.click(screen.getByLabelText('Segundo'));
    expect(change.mock.calls).toEqual([['b']]);
    expect(reselect).not.toHaveBeenCalled();
    await userEvent.click(screen.getByLabelText('Primeiro'));
    expect(reselect.mock.calls).toEqual([['a']]);
    expect(change).toHaveBeenCalledTimes(1);
  });

  it('works without a reselect handler', async () => {
    render(
      <ChoiceGrid label="Escolha" look="fill" value="a" options={options} onChange={vi.fn()} />,
    );
    await userEvent.click(screen.getByLabelText('Primeiro'));
    expect(screen.getByRole('group', { name: 'Escolha' })).toBeTruthy();
  });
});
