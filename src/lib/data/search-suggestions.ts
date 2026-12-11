export type SearchSuggestion = {
  value: string;
  label: string;
  description?: string;
  searchText?: string;
};

export function normalizeSearchText(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("id-ID")
    .trim();
}

export function getSearchSuggestions(
  options: readonly SearchSuggestion[],
  query: string,
  limit = 8,
): SearchSuggestion[] {
  if (limit < 1) return [];

  const normalizedQuery = normalizeSearchText(query);
  const matches = options
    .map((option) => {
      const label = normalizeSearchText(option.label);
      const metadata = [option.description ?? "", option.searchText ?? ""]
        .map(normalizeSearchText);
      let rank = 0;

      if (normalizedQuery) {
        if (label === normalizedQuery) rank = 0;
        else if (label.startsWith(normalizedQuery)) rank = 1;
        else if (label.includes(normalizedQuery)) rank = 2;
        else if (metadata.includes(normalizedQuery)) rank = 3;
        else if (metadata.some((text) => text.startsWith(normalizedQuery))) rank = 4;
        else if (metadata.some((text) => text.includes(normalizedQuery))) rank = 5;
        else rank = Number.POSITIVE_INFINITY;
      }
      return { option, rank };
    })
    .filter(({ rank }) => Number.isFinite(rank))
    .sort((left, right) =>
      left.rank - right.rank ||
      left.option.label.localeCompare(right.option.label, "id-ID"),
    );

  return matches.slice(0, limit).map(({ option }) => option);
}
