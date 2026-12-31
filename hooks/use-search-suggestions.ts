"use client";

import { useEffect, useState } from "react";

import type { Product } from "@/types";

type SuggestionResult = {
  products: Product[];
  queries: string[];
};

type SuggestionState = SuggestionResult & {
  query: string;
  loading: boolean;
};

const emptyResult: SuggestionResult = { products: [], queries: [] };

export function useSearchSuggestions(query: string) {
  const [state, setState] = useState<SuggestionState>({ query: "", ...emptyResult, loading: false });

  useEffect(() => {
    const loading = Boolean(query.trim());
    setState({ query, ...emptyResult, loading });
    if (!loading) return;

    const controller = new AbortController();
    // Cancel both waiting and in-flight work as soon as the input changes, not
    // only after the next debounced query is ready to fetch.
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`/api/search/suggestions?q=${encodeURIComponent(query)}`, {
          signal: controller.signal
        });
        if (!response.ok) throw new Error("Failed to load search suggestions");
        const data: SuggestionResult = await response.json();
        if (!controller.signal.aborted) {
          setState({ query, products: data.products, queries: data.queries, loading: false });
        }
      } catch {
        if (!controller.signal.aborted) {
          setState({ query, ...emptyResult, loading: false });
        }
      }
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  // Never expose matches from the previous input, even in the render before
  // the effect clears them or on a render that closes the dropdown.
  if (state.query !== query) return { ...emptyResult, loading: Boolean(query.trim()) };
  return { products: state.products, queries: state.queries, loading: state.loading };
}
