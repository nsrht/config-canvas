import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, fireEvent, act } from '@testing-library/react';
import { NodeCanvas } from '../components/NodeCanvas';

interface MockROInstance {
  callback: ResizeObserverCallback;
  targets: Set<Element>;
}

const roInstances: MockROInstance[] = [];

class ControlledResizeObserver implements ResizeObserver {
  private instance: MockROInstance;

  constructor(callback: ResizeObserverCallback) {
    this.instance = { callback, targets: new Set() };
    roInstances.push(this.instance);
  }

  observe(target: Element): void {
    this.instance.targets.add(target);
  }

  unobserve(target: Element): void {
    this.instance.targets.delete(target);
  }

  disconnect(): void {
    this.instance.targets.clear();
  }
}

function flushResizeObservers() {
  act(() => {
    for (const inst of roInstances) {
      if (inst.targets.size === 0) continue;
      const entries = Array.from(inst.targets).map((target) => ({
        target,
        contentRect: {
          width: 300,
          height: 160,
          x: 0,
          y: 0,
          top: 0,
          left: 0,
          right: 300,
          bottom: 160,
          toJSON: () => ({}),
        },
        borderBoxSize: [],
        contentBoxSize: [],
        devicePixelContentBoxSize: [],
      })) as unknown as ResizeObserverEntry[];
      inst.callback(entries, {} as ResizeObserver);
    }
  });
}

describe('NodeCanvas visibility stability', () => {
  const originalResizeObserver = globalThis.ResizeObserver;
  const originalDOMMatrixReadOnly = globalThis.DOMMatrixReadOnly;
  const originalOffsetWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetWidth');
  const originalOffsetHeight = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight');
  const originalGetBoundingClientRect = HTMLElement.prototype.getBoundingClientRect;

  beforeEach(() => {
    roInstances.length = 0;
    globalThis.ResizeObserver = ControlledResizeObserver;
    globalThis.DOMMatrixReadOnly = class DOMMatrixReadOnly {
      m22 = 1;
      m11 = 1;
      m41 = 0;
      m42 = 0;
      constructor(transform?: string) {
        if (transform && transform !== 'none') {
          const match = transform.match(/scale\(([^)]+)\)/);
          if (match) {
            const s = Number(match[1]) || 1;
            this.m11 = s;
            this.m22 = s;
          }
        }
      }
    } as unknown as typeof DOMMatrixReadOnly;

    Object.defineProperty(HTMLElement.prototype, 'offsetWidth', {
      configurable: true,
      get() {
        if ((this as HTMLElement).classList?.contains('react-flow')) return 1200;
        return 300;
      },
    });
    Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
      configurable: true,
      get() {
        if ((this as HTMLElement).classList?.contains('react-flow')) return 800;
        return 160;
      },
    });
    HTMLElement.prototype.getBoundingClientRect = function () {
      const isFlow = (this as HTMLElement).classList?.contains('react-flow');
      const width = isFlow ? 1200 : 300;
      const height = isFlow ? 800 : 160;
      return {
        x: 0,
        y: 0,
        top: 0,
        left: 0,
        right: width,
        bottom: height,
        width,
        height,
        toJSON: () => ({}),
      };
    };
  });

  afterEach(() => {
    globalThis.ResizeObserver = originalResizeObserver;
    globalThis.DOMMatrixReadOnly = originalDOMMatrixReadOnly;
    if (originalOffsetWidth) {
      Object.defineProperty(HTMLElement.prototype, 'offsetWidth', originalOffsetWidth);
    }
    if (originalOffsetHeight) {
      Object.defineProperty(HTMLElement.prototype, 'offsetHeight', originalOffsetHeight);
    }
    HTMLElement.prototype.getBoundingClientRect = originalGetBoundingClientRect;
  });

  it('keeps all nodes visible without flickering hidden when dragging or selecting a node', async () => {
    const sampleData = {
      app: 'demo',
      server: { host: 'localhost', port: 8080 },
      db: { name: 'main' },
    };

    const { container } = render(
      <div style={{ width: 1200, height: 800 }}>
        <NodeCanvas
          data={sampleData}
          isValid={true}
          isDarkTheme={false}
          matchingPaths={null}
          rootSchema={null}
          onChangeValue={vi.fn()}
          onDeleteNode={vi.fn()}
          onReplaceRoot={vi.fn()}
        />
      </div>
    );

    // Trigger initial ReactFlow ResizeObserver measurement
    flushResizeObservers();

    const getNodes = () =>
      Array.from(container.querySelectorAll<HTMLElement>('.react-flow__node'));

    const initialNodes = getNodes();
    expect(initialNodes.length).toBe(3);
    for (const el of initialNodes) {
      expect(el.style.visibility).toBe('visible');
    }

    // Select and drag the second node without firing a new ResizeObserver cycle
    const targetNode = initialNodes[1];
    const transformBefore = targetNode.style.transform;
    fireEvent.mouseDown(targetNode, { button: 0, clientX: 100, clientY: 100, view: window });
    fireEvent.mouseMove(document.body, { button: 0, clientX: 160, clientY: 140, view: window });
    fireEvent.mouseMove(document.body, { button: 0, clientX: 220, clientY: 180, view: window });

    // Confirm the node actually moved
    expect(targetNode.style.transform).not.toBe(transformBefore);

    // Every single node MUST remain visible during drag (no visibility: hidden flicker)
    const nodesDuringDrag = getNodes();
    expect(nodesDuringDrag.length).toBe(3);
    for (const el of nodesDuringDrag) {
      expect(el.style.visibility).toBe('visible');
    }

    fireEvent.mouseUp(targetNode, { button: 0, clientX: 220, clientY: 180, view: window });
    for (const el of getNodes()) {
      expect(el.style.visibility).toBe('visible');
    }

    // Allow d3-drag's post-drag click suppressor (setTimeout 0) to clear
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    // Clicking Auto-Layout should reset position back to layout without hiding any node
    const layoutBtn = container.querySelector('button[title="Auto-arrange all nodes"]');
    expect(layoutBtn).toBeTruthy();
    fireEvent.click(layoutBtn!);
    expect(targetNode.style.transform).toBe(transformBefore);
    for (const el of getNodes()) {
      expect(el.style.visibility).toBe('visible');
    }
  });

  it('keeps existing nodes visible when JSON data updates (e.g. editing a field)', () => {
    const initialData = {
      app: 'demo',
      server: { host: 'localhost', port: 8080 },
    };

    const { container, rerender } = render(
      <div style={{ width: 1200, height: 800 }}>
        <NodeCanvas
          data={initialData}
          isValid={true}
          isDarkTheme={false}
          matchingPaths={null}
          rootSchema={null}
          onChangeValue={vi.fn()}
          onDeleteNode={vi.fn()}
          onReplaceRoot={vi.fn()}
        />
      </div>
    );

    flushResizeObservers();
    const nodesBefore = Array.from(container.querySelectorAll<HTMLElement>('.react-flow__node'));
    expect(nodesBefore.length).toBe(2);
    for (const el of nodesBefore) {
      expect(el.style.visibility).toBe('visible');
    }

    // Update a scalar field without firing ResizeObserver again
    rerender(
      <div style={{ width: 1200, height: 800 }}>
        <NodeCanvas
          data={{
            app: 'demo-updated',
            server: { host: '127.0.0.1', port: 8080 },
          }}
          isValid={true}
          isDarkTheme={false}
          matchingPaths={null}
          rootSchema={null}
          onChangeValue={vi.fn()}
          onDeleteNode={vi.fn()}
          onReplaceRoot={vi.fn()}
        />
      </div>
    );

    const nodesAfter = Array.from(container.querySelectorAll<HTMLElement>('.react-flow__node'));
    expect(nodesAfter.length).toBe(2);
    for (const el of nodesAfter) {
      expect(el.style.visibility).toBe('visible');
    }
  });
});
