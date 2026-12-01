"use client";

import { useEffect, useRef } from "react";
import type { StoreApi, UseBoundStore } from "zustand";
import type { TableFilters, TableState } from "@/stores/table-store";

export function use_table_url<T, F extends TableFilters>(
  store: UseBoundStore<StoreApi<TableState<T, F>>>,
  key: string,
): void {
  const initial_per_page = useRef(store.getState().per_page);
  const initial_order = useRef(store.getState().order);
  const initialized = useRef(false);
  const page = store((state) => state.page);
  const per_page = store((state) => state.per_page);
  const order = store((state) => state.order);
  const search = store((state) => state.search);
  const filters = store((state) => state.filters);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const read_positive = (name: string, fallback: number) => {
      const value = Number(params.get(`${key}_${name}`));
      return Number.isFinite(value) && value > 0 ? value : fallback;
    };
    const next: Partial<TableState<T, F>> = {
      page: read_positive("page", store.getState().page),
      per_page: read_positive("per_page", store.getState().per_page),
    };

    const stored_order = params.get(`${key}_order`);
    if (stored_order) next.order = stored_order;

    const stored_search = params.get(`${key}_search`);
    if (stored_search !== null) next.search = stored_search;

    const next_filters = { ...store.getState().filters };
    let has_filters = false;
    for (const filter_key of Object.keys(next_filters)) {
      const value = params.get(`${key}_${filter_key}`);
      if (value !== null) {
        (next_filters as Record<string, string>)[filter_key] = value;
        has_filters = true;
      }
    }
    if (has_filters) next.filters = next_filters;

    store.setState(next);
    void store.getState().load();
  }, [store, key]);

  useEffect(() => {
    if (!initialized.current) {
      initialized.current = true;
      return;
    }

    const params = new URLSearchParams(window.location.search);
    const write = (name: string, value: string | null) => {
      const param = `${key}_${name}`;
      if (value) params.set(param, value);
      else params.delete(param);
    };

    write("page", page > 1 ? String(page) : null);
    write("per_page", per_page !== initial_per_page.current ? String(per_page) : null);
    write("order", order !== initial_order.current ? order : null);
    write("search", search.trim() || null);
    for (const [filter_key, value] of Object.entries(filters)) {
      write(filter_key, value || null);
    }

    const query = params.toString();
    const next_url = `${window.location.pathname}${query ? `?${query}` : ""}`;
    const current_url = `${window.location.pathname}${window.location.search}`;
    if (next_url !== current_url) window.history.replaceState(null, "", next_url);
  }, [key, page, per_page, order, search, filters]);
}
