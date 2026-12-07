import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { useState } from 'react';
import { LosslessNumber } from 'lossless-json';
import { FormNode } from '../components/FormNode';
import { DiffView } from '../components/DiffView';
import App from '../App';
import type { JsonObject, JsonPath, JsonValue } from '../types/json';
import { computeMatchingPathSet, setIn } from '../utils/jsonUtils';

function StatefulFormHarness({
  initial,
  searchQuery = '',
}: {
  initial: JsonValue;
  searchQuery?: string;
}) {
  const [data, setData] = useState<JsonValue>(initial);
  const matchingPaths = computeMatchingPathSet(data, searchQuery);

  const handleChange = (path: JsonPath, nextVal: JsonValue) => {
    setData((prev) => (path.length === 0 ? nextVal : setIn(prev, path, nextVal)));
  };

  return (
    <>
      <FormNode
        path={[]}
        value={data}
        onChange={handleChange}
        isRoot={true}
        matchingPaths={matchingPaths}
      />
      <pre data-testid="json-out">{JSON.stringify(data)}</pre>
    </>
  );
}

describe('FormNode component', () => {
  it('edits dotted keys without corrupting or creating duplicate keys', () => {
    render(<StatefulFormHarness initial={{ 'compiler.options': 'strict' }} />);
    const input = screen.getByLabelText('compiler.options value') as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'relaxed' } });

    const output = JSON.parse(screen.getByTestId('json-out').textContent || '{}') as JsonObject;
    expect(output['compiler.options']).toBe('relaxed');
    expect('options' in output).toBe(false);
  });

  it('allows typing negative and decimal numbers smoothly via local draft state', () => {
    render(<StatefulFormHarness initial={{ ratio: new LosslessNumber('10') }} />);
    const input = screen.getByLabelText('ratio number value') as HTMLInputElement;

    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: '-' } });
    expect(input.value).toBe('-');

    fireEvent.change(input, { target: { value: '-10.' } });
    expect(input.value).toBe('-10.');

    fireEvent.change(input, { target: { value: '-10.5' } });
    expect(input.value).toBe('-10.5');
    fireEvent.blur(input);

    expect(screen.getByTestId('json-out').textContent).toContain('-10.5');
  });

  it('adds a typed field inline without calling window.prompt', () => {
    const promptSpy = vi.spyOn(window, 'prompt');
    render(<StatefulFormHarness initial={{ name: 'app' }} />);

    fireEvent.click(screen.getByRole('button', { name: /add field/i }));
    fireEvent.change(screen.getByLabelText('New field name'), { target: { value: 'enabled' } });
    fireEvent.change(screen.getByLabelText('New field type'), { target: { value: 'boolean' } });
    fireEvent.click(screen.getByRole('button', { name: /^add$/i }));

    expect(promptSpy).not.toHaveBeenCalled();
    const output = JSON.parse(screen.getByTestId('json-out').textContent || '{}') as JsonObject;
    expect(output.enabled).toBe(false);
    promptSpy.mockRestore();
  });

  it('does not leave orphan array action rows when search filters out items', () => {
    render(
      <StatefulFormHarness
        initial={{ tags: ['alpha', 'beta', 'gamma'] }}
        searchQuery="beta"
      />
    );
    expect(screen.getByDisplayValue('beta')).toBeInTheDocument();
    expect(screen.queryByText('[0]')).not.toBeInTheDocument();
    expect(screen.getByText('[1]')).toBeInTheDocument();
    expect(screen.queryByText('[2]')).not.toBeInTheDocument();
  });
});

describe('DiffView component', () => {
  it('switches between Line Diff and Structural Diff and shows last-valid badge', () => {
    render(
      <DiffView
        originalText={'{\n  "port": 8080\n}'}
        currentText={'{\n  "port": 3000\n}'}
        originalData={{ port: new LosslessNumber('8080') }}
        currentData={{ port: new LosslessNumber('3000') }}
        format="json"
        isInvalid={true}
      />
    );

    expect(screen.getByText('Showing last valid state')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /structural/i }));
    expect(screen.getByText('$.port')).toBeInTheDocument();
  });
});

describe('App integration', () => {
  it('toggles theme class on documentElement and switches between Form and Node modes', () => {
    localStorage.clear();
    render(<App />);

    expect(screen.getByText('ConfigCanvas')).toBeInTheDocument();

    // Theme button cycles light -> dark -> system (initial preference is system -> light -> dark)
    const themeBtn = screen.getByRole('button', { name: /switch theme/i });
    fireEvent.click(themeBtn); // system -> light
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    fireEvent.click(themeBtn); // light -> dark
    expect(document.documentElement.classList.contains('dark')).toBe(true);

    // Switch to Node mode button exists and is clickable
    const nodeBtn = screen.getByRole('button', { name: /^node$/i });
    fireEvent.click(nodeBtn);
    expect(nodeBtn.className).toContain('text-indigo-600');
  });
});
