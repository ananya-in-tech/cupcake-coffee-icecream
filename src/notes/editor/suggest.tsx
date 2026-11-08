import { computePosition, flip, offset, shift } from "@floating-ui/dom";
import { ReactRenderer } from "@tiptap/react";
import type { SuggestionKeyDownProps, SuggestionProps } from "@tiptap/suggestion";
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";

export interface SuggestItem {
  key: string;
  title: string;
  hint?: string;
  icon?: string;
  group?: string;
}

interface ListProps {
  items: SuggestItem[];
  command: (item: SuggestItem) => void;
  empty?: string;
}

export interface ListHandle {
  onKeyDown: (e: KeyboardEvent) => boolean;
}

/** The list that pops up for /, @ and [[. Arrow keys move, Enter or Tab picks. */
export const SuggestList = forwardRef<ListHandle, ListProps>(function SuggestList({ items, command, empty }, ref) {
  const [active, setActive] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => setActive(0), [items]);
  useEffect(() => {
    box.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
  }, [active]);

  useImperativeHandle(ref, () => ({
    onKeyDown(e) {
      if (!items.length) return false;
      if (e.key === "ArrowDown") setActive((i) => (i + 1) % items.length);
      else if (e.key === "ArrowUp") setActive((i) => (i - 1 + items.length) % items.length);
      else if (e.key === "Enter" || e.key === "Tab") command(items[active]);
      else return false;
      return true;
    },
  }));

  if (!items.length) return empty ? <div className="suggest"><div className="suggest-empty">{empty}</div></div> : null;
  let group: string | undefined;
  return (
    <div className="suggest" ref={box} role="listbox">
      {items.map((it, i) => {
        const head = it.group && it.group !== group ? it.group : null;
        group = it.group;
        return (
          <div key={it.key}>
            {head && <div className="suggest-group">{head}</div>}
            <button
              type="button"
              role="option"
              aria-selected={i === active}
              onMouseEnter={() => setActive(i)}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => command(it)}
            >
              {it.icon && <span className="suggest-icon" aria-hidden="true">{it.icon}</span>}
              <span className="suggest-title">{it.title}</span>
              {it.hint && <span className="suggest-hint">{it.hint}</span>}
            </button>
          </div>
        );
      })}
    </div>
  );
});

/** Wires a suggestion trigger to the pop-up list. */
export function suggestRender<T extends SuggestItem>(empty?: string) {
  return () => {
    let renderer: ReactRenderer<ListHandle, ListProps> | null = null;
    const place = (props: SuggestionProps<T>) => {
      const el = renderer?.element as HTMLElement | undefined;
      const rect = props.clientRect?.();
      if (!el || !rect) return;
      void computePosition({ getBoundingClientRect: () => rect }, el, {
        placement: "bottom-start",
        strategy: "fixed",
        middleware: [offset(6), flip(), shift({ padding: 8 })],
      }).then(({ x, y }) => {
        el.style.left = `${x}px`;
        el.style.top = `${y}px`;
      });
    };
    const close = () => {
      renderer?.element.remove();
      renderer?.destroy();
      renderer = null;
    };
    return {
      onStart(props: SuggestionProps<T>) {
        renderer = new ReactRenderer(SuggestList, {
          props: { items: props.items, command: props.command as (i: SuggestItem) => void, empty },
          editor: props.editor,
        });
        const el = renderer.element as HTMLElement;
        el.classList.add("suggest-host");
        document.body.appendChild(el);
        place(props);
      },
      onUpdate(props: SuggestionProps<T>) {
        renderer?.updateProps({ items: props.items, command: props.command as (i: SuggestItem) => void, empty });
        place(props);
      },
      onKeyDown(props: SuggestionKeyDownProps) {
        if (props.event.key === "Escape") {
          close();
          return true;
        }
        return renderer?.ref?.onKeyDown(props.event) ?? false;
      },
      onExit: close,
    };
  };
}

export { fuzzyScore } from "../../store/fuzzy";
