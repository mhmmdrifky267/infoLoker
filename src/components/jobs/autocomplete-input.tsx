"use client";

import { useId, useState } from "react";
import type { FocusEvent, KeyboardEvent } from "react";
import {
  getSearchSuggestions,
  type SearchSuggestion,
} from "@/lib/data/search-suggestions";

type AutocompleteInputProps = {
  id: string;
  name?: string;
  label: string;
  value: string;
  options: readonly SearchSuggestion[];
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  onChange: (value: string) => void;
  onSelect: (option: SearchSuggestion) => void;
};

export function AutocompleteInput({
  id,
  name,
  label,
  value,
  options,
  placeholder,
  disabled = false,
  className = "",
  onChange,
  onSelect,
}: AutocompleteInputProps) {
  const generatedId = useId();
  const listId = `${generatedId}-options`;
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const suggestions = getSearchSuggestions(options, value);

  function choose(option: SearchSuggestion) {
    onSelect(option);
    setIsOpen(false);
    setActiveIndex(-1);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" && suggestions.length > 0) {
      event.preventDefault();
      setIsOpen(true);
      setActiveIndex((index) => (index + 1) % suggestions.length);
    } else if (event.key === "ArrowUp" && suggestions.length > 0) {
      event.preventDefault();
      setIsOpen(true);
      setActiveIndex((index) => (index <= 0 ? suggestions.length - 1 : index - 1));
    } else if (event.key === "Enter" && isOpen && activeIndex >= 0) {
      event.preventDefault();
      choose(suggestions[activeIndex]!);
    } else if (event.key === "Escape") {
      setIsOpen(false);
      setActiveIndex(-1);
    }
  }

  function handleBlur(event: FocusEvent<HTMLDivElement>) {
    if (
      event.relatedTarget instanceof Node &&
      event.currentTarget.contains(event.relatedTarget)
    ) {
      return;
    }
    setIsOpen(false);
    setActiveIndex(-1);
  }

  return (
    <div className={`autocomplete ${className}`.trim()} onBlur={handleBlur}>
      <input
        id={id}
        name={name}
        type="search"
        role="combobox"
        aria-label={label}
        aria-autocomplete="list"
        aria-expanded={isOpen && suggestions.length > 0}
        aria-controls={listId}
        aria-activedescendant={activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined}
        autoComplete="off"
        disabled={disabled}
        placeholder={placeholder}
        value={value}
        onChange={(event) => {
          onChange(event.currentTarget.value);
          setActiveIndex(-1);
          setIsOpen(true);
        }}
        onFocus={() => setIsOpen(true)}
        onKeyDown={handleKeyDown}
      />
      {isOpen && suggestions.length > 0 && (
        <div className="autocomplete__list" id={listId} role="listbox" aria-label={`${label} suggestions`}>
          {suggestions.map((option, index) => (
            <button
              aria-selected={index === activeIndex}
              className="autocomplete__option"
              id={`${listId}-${index}`}
              key={option.value}
              role="option"
              type="button"
              onMouseDown={(event) => event.preventDefault()}
              onMouseEnter={() => setActiveIndex(index)}
              onClick={() => choose(option)}
            >
              <span>{option.label}</span>
              {option.description && <small>{option.description}</small>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
