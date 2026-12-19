"use client";

import { Check, ChevronDown } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

import { ScrollArea } from "@/components/ui/scroll-area";

interface ComboboxProps {
  name?: string;
  options: readonly string[];
  value?: string;
  defaultValue?: string;
  placeholder?: string;
  size?: "default" | "compact";
  className?: string;
  onChange?: (value: string) => void;
}

/**
 * Editable listbox: residents can type any value or pick from the suggestions.
 * Matches the custom Select styling so dropdowns stay inside overlays.
 */
export function Combobox({
  name,
  options,
  value: controlledValue,
  defaultValue = "",
  placeholder = "Type or select",
  size = "default",
  className = "",
  onChange,
}: ComboboxProps) {
  const generatedId = useId();
  const inputId = `${generatedId}-input`;
  const listboxId = `${generatedId}-listbox`;

  const [open, setOpen] = useState(false);
  const [internalValue, setInternalValue] = useState(defaultValue);
  const [activeIndex, setActiveIndex] = useState(-1);

  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const value = controlledValue ?? internalValue;
  const compact = size === "compact";
  const normalized = value.trim().toLowerCase();
  const isExactMatch = options.some(
    (option) => option.toLowerCase() === normalized,
  );
  const filtered =
    !normalized || isExactMatch
      ? options
      : options.filter((option) =>
          option.toLowerCase().includes(normalized),
        );

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }

    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [open]);

  useEffect(() => {
    if (!open) setActiveIndex(-1);
  }, [open]);

  function update(next: string) {
    if (controlledValue === undefined) setInternalValue(next);
    onChange?.(next);
  }

  function choose(option: string) {
    update(option);
    setOpen(false);
  }

  function move(delta: number) {
    if (!filtered.length) return;
    setActiveIndex((current) => {
      if (current < 0) return delta > 0 ? 0 : filtered.length - 1;
      return (current + delta + filtered.length) % filtered.length;
    });
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!open) setOpen(true);
      else move(1);
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) setOpen(true);
      else move(-1);
      return;
    }
    if (event.key === "Home" && open) {
      event.preventDefault();
      setActiveIndex(0);
      return;
    }
    if (event.key === "End" && open) {
      event.preventDefault();
      setActiveIndex(filtered.length - 1);
      return;
    }
    if (event.key === "Enter" && open && activeIndex >= 0) {
      event.preventDefault();
      const option = filtered[activeIndex];
      if (option) choose(option);
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
    }
  }

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <input
        id={inputId}
        name={name}
        type="text"
        role="combobox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-autocomplete="list"
        aria-activedescendant={
          open && activeIndex >= 0
            ? `${listboxId}-option-${activeIndex}`
            : undefined
        }
        value={value}
        placeholder={placeholder}
        autoComplete="off"
        maxLength={60}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onChange={(event) => {
          update(event.target.value);
          setOpen(true);
          setActiveIndex(-1);
        }}
        onKeyDown={handleKeyDown}
        className={
          compact
            ? "mt-1 h-8 w-full rounded-lg border border-ink/15 bg-white px-2.5 pr-7 text-[0.75rem] text-ink outline-none transition-colors placeholder:text-ink/30 focus:border-clay focus:ring-2 focus:ring-clay/15"
            : "w-full rounded-lg border border-ink/12 bg-white px-2.5 py-2 pr-8 text-[0.8125rem] text-ink outline-none transition-colors placeholder:text-ink/35 focus:border-clay/50 focus:ring-2 focus:ring-clay/20"
        }
      />
      <ChevronDown
        aria-hidden="true"
        strokeWidth={1.7}
        className={`pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-ink/45 transition-transform duration-200 ${
          compact ? "h-3 w-3" : "h-4 w-4"
        } ${open ? "rotate-180" : ""}`}
      />

      {open && (
        <div
          className={`absolute z-30 w-full border border-ink/15 bg-white shadow-[0_16px_40px_-12px_rgba(20,30,25,0.25)] ${
            compact ? "mt-1 rounded-lg p-1" : "mt-1 rounded-lg p-1.5"
          }`}
        >
          <ScrollArea className="max-h-60">
            <ul
              ref={listRef}
              id={listboxId}
              role="listbox"
              aria-labelledby={inputId}
              tabIndex={-1}
              className="outline-none"
            >
              {filtered.length === 0 && (
                <li className="px-3 py-4 text-center text-[0.75rem] leading-relaxed text-ink/45">
                  No match. Keep typing to use your own breed.
                </li>
              )}

              {filtered.map((option, index) => {
                const isSelected = option.toLowerCase() === normalized;
                const isActive = index === activeIndex;
                return (
                  <li
                    key={option}
                    id={`${listboxId}-option-${index}`}
                    role="option"
                    aria-selected={isSelected}
                    onPointerEnter={() => setActiveIndex(index)}
                    onPointerDown={(event) => event.preventDefault()}
                    onClick={() => choose(option)}
                    className={`flex cursor-pointer items-center justify-between gap-3 rounded-lg transition-colors ${
                      compact
                        ? "px-2 py-1 text-[0.75rem]"
                        : "px-3 py-2 text-[0.875rem]"
                    } ${isActive ? "bg-ink/[0.05] text-ink" : "text-ink/75"} ${
                      isSelected ? "font-medium text-ink" : ""
                    }`}
                  >
                    <span className="truncate">{option}</span>
                    {isSelected && (
                      <Check
                        aria-hidden="true"
                        strokeWidth={2}
                        className="h-3.5 w-3.5 shrink-0 text-clay"
                      />
                    )}
                  </li>
                );
              })}
            </ul>
          </ScrollArea>
        </div>
      )}
    </div>
  );
}
