import { useId, useMemo, useState } from 'react';
import type { TagMeta } from '../lib/types';

/** Search-and-add for tags, grouped by category; selected tags are removed from the options. */
export default function TagPicker({ tags, selected, max, onAdd }: {
  tags: TagMeta[];
  selected: string[];
  max: number;
  onAdd: (tag: string) => void;
}) {
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const listId = useId();
  const full = selected.length >= max;

  const options = useMemo(() => {
    const q = text.trim().toLowerCase();
    return tags
      .filter((t) => !selected.includes(t.tag) && (!q || t.tag.includes(q) || t.category.toLowerCase().includes(q)))
      .sort((a, b) => b.share12m - a.share12m);
  }, [tags, selected, text]);

  const choose = (tag: string) => {
    onAdd(tag);
    setText('');
    setActive(0);
    setOpen(false);
  };

  return (
    <div className="relative w-full sm:w-72">
      <label htmlFor="tag-search" className="sr-only">
        Add a tag
      </label>
      <input
        id="tag-search"
        role="combobox"
        aria-expanded={open && options.length > 0}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && options[active] ? `${listId}-${active}` : undefined}
        className="field"
        placeholder={full ? `Remove a tag to add another` : 'Add a tag, e.g. rust'}
        disabled={full}
        autoComplete="off"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setOpen(true);
            setActive((a) => Math.min(a + 1, options.length - 1));
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActive((a) => Math.max(a - 1, 0));
          } else if (e.key === 'Enter' && open && options[active]) {
            e.preventDefault();
            choose(options[active].tag);
          } else if (e.key === 'Escape') {
            setOpen(false);
          }
        }}
      />
      {open && !full && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Tags"
          className="absolute z-20 mt-1 max-h-72 w-full overflow-auto rounded-card border border-slate-200 bg-white py-1 shadow-lg dark:border-slate-700 dark:bg-slate-900"
        >
          {options.length === 0 && <li className="muted px-3 py-2 text-sm">No tracked tag matches.</li>}
          {options.map((t, i) => (
            <li
              key={t.tag}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => {
                e.preventDefault();
                choose(t.tag);
              }}
              onMouseEnter={() => setActive(i)}
              className={`flex cursor-pointer items-baseline justify-between gap-3 px-3 py-2 text-sm ${i === active ? 'bg-primary-soft dark:bg-indigo-500/15' : ''}`}
            >
              <span className="font-medium text-slate-900 dark:text-white">{t.tag}</span>
              <span className="muted text-xs">{t.category}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
