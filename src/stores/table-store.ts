"use client";

import { create } from "zustand";

export type TableOrder = "asc" | "desc";

export type TableFilters = Record<string, string>;

export interface TablePageResult<T> {
  rows: T[];
  total_pages: number;
  total?: number;
}

export interface TableActionRequest {
  url: string;
  body?: BodyInit | null;
  headers?: HeadersInit;
}

export interface TableActionMessages {
  success: string;
  failure: string;
  server_error?: boolean;
}

export interface TableActionResult {
  ok: boolean;
  message: string;
}

interface TableStoreConfig<T, F extends TableFilters> {
  endpoint: string;
  per_page_param?: string;
  initial_order?: TableOrder;
  initial_per_page?: number;
  initial_filters?: F;
  parse: (data: unknown, state: TableState<T, F>) => TablePageResult<T>;
}

export interface TableState<T, F extends TableFilters> {
  rows: T[];
  total_pages: number;
  total: number;
  page: number;
  per_page: number;
  order: string;
  search: string;
  filters: F;
  loading: boolean;
  failed: boolean;
  saving: boolean;
  removing: string;
  load: () => Promise<void>;
  reload: () => Promise<void>;
  create: (request: TableActionRequest, messages: TableActionMessages) => Promise<TableActionResult>;
  update: (request: TableActionRequest, messages: TableActionMessages) => Promise<TableActionResult>;
  remove: (request: TableActionRequest, messages: TableActionMessages) => Promise<TableActionResult>;
  set_page: (value: number | ((page: number) => number)) => void;
  set_per_page: (per_page: number) => void;
  set_order: (order: string) => void;
  set_search: (search: string) => void;
  set_filter: <K extends keyof F & string>(key: K, value: F[K]) => void;
  reset_filters: () => void;
}

export function create_table_store<T, F extends TableFilters = TableFilters>(
  config: TableStoreConfig<T, F>,
) {
  let request_id = 0;
  const initial_filters = config.initial_filters ?? ({} as F);
  const per_page_param = config.per_page_param ?? "per_page";

  return create<TableState<T, F>>((set, get) => {
    const send = async (
      method: string,
      request: TableActionRequest,
      messages: TableActionMessages,
    ): Promise<TableActionResult> => {
      set({ saving: true, removing: method === "DELETE" ? request.url : "" });

      try {
        const response = await fetch(request.url, {
          method,
          body: request.body ?? null,
          headers: request.headers,
        });
        const data = (await response.json().catch(() => null)) as {
          ok?: boolean;
          message?: string;
        } | null;
        const server_message = typeof data?.message === "string" ? data.message : "";
        const accepted = response.ok && data?.ok !== false;

        if (!accepted) {
          const message =
            data?.ok === false || messages.server_error
              ? server_message || messages.failure
              : messages.failure;
          await get().load();
          return { ok: false, message };
        }

        await get().load();
        return { ok: true, message: server_message || messages.success };
      } catch {
        await get().load();
        return { ok: false, message: messages.failure };
      } finally {
        set({ saving: false, removing: "" });
      }
    };

    const load = async (): Promise<void> => {
      const state = get();
      const id = ++request_id;
      set({ loading: true, failed: false });

      const params = new URLSearchParams({
        page: String(state.page),
        [per_page_param]: String(state.per_page),
        order: state.order,
      });
      const search = state.search.trim();
      if (search) params.set("search", search);
      for (const [key, value] of Object.entries(state.filters)) {
        if (value) params.set(key, value);
      }

      try {
        const response = await fetch(`${config.endpoint}?${params.toString()}`);
        if (!response.ok) throw new Error(`Failed to fetch ${config.endpoint}`);
        const data: unknown = await response.json();
        if (id !== request_id) return;
        const result = config.parse(data, get());
        const total_pages = Math.max(1, result.total_pages);
        const page = Math.min(state.page, total_pages);
        set({
          rows: result.rows,
          total_pages,
          total: result.total ?? 0,
          page,
          loading: false,
          failed: false,
        });
        if (page !== state.page) void get().load();
      } catch {
        if (id !== request_id) return;
        set({ rows: [], total_pages: 1, total: 0, loading: false, failed: true });
      }
    };

    return {
      rows: [],
      total_pages: 1,
      total: 0,
      page: 1,
      per_page: config.initial_per_page ?? 10,
      order: config.initial_order ?? "desc",
      search: "",
      filters: { ...initial_filters },
      loading: true,
      failed: false,
      saving: false,
      removing: "",
      load,
      reload: load,
      create: (request, messages) => send("POST", request, messages),
      update: (request, messages) => send("PUT", request, messages),
      remove: (request, messages) => send("DELETE", request, messages),
      set_page: (value) => {
        const page = typeof value === "function" ? value(get().page) : value;
        if (page === get().page) return;
        set({ page });
        void load();
      },
      set_per_page: (per_page) => {
        if (per_page === get().per_page && get().page === 1) return;
        set({ per_page, page: 1 });
        void load();
      },
      set_order: (order) => {
        if (order === get().order && get().page === 1) return;
        set({ order, page: 1 });
        void load();
      },
      set_search: (search) => {
        if (search === get().search && get().page === 1) return;
        set({ search, page: 1 });
        void load();
      },
      set_filter: (key, value) => {
        if (get().filters[key] === value && get().page === 1) return;
        set((state) => ({ filters: { ...state.filters, [key]: value }, page: 1 }));
        void load();
      },
      reset_filters: () => {
        set({ filters: { ...initial_filters }, page: 1 });
        void load();
      },
    };
  });
}
