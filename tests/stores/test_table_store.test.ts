import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { create_table_store } from "@/stores/table-store";

interface Row {
  id: number;
}

interface Filters extends Record<string, string> {
  status: string;
  is_active: string;
}

function json_response(body: unknown): Response {
  return {
    ok: true,
    json: async () => body,
  } as Response;
}

function create_store() {
  return create_table_store<Row, Filters>({
    endpoint: "/admin/api/rows",
    initial_order: "asc",
    initial_filters: { status: "", is_active: "" },
    parse: (data, state) => {
      const payload = (data ?? {}) as { rows?: Row[]; total_pages?: number; total?: number };
      const total = Number(payload.total ?? 0);
      return {
        rows: Array.isArray(payload.rows) ? payload.rows : [],
        total_pages: payload.total_pages ?? Math.max(1, Math.ceil(total / state.per_page)),
        total,
      };
    },
  });
}

function requested_url(fetch_mock: ReturnType<typeof vi.fn>, index = 0): URL {
  return new URL(String(fetch_mock.mock.calls[index][0]), "http://localhost");
}

function action_response(body: unknown, ok = true): Response {
  return {
    ok,
    json: async () => body,
  } as Response;
}

function route_by_method(posts: Response, lists: Response) {
  return (input: RequestInfo | URL, init?: RequestInit) =>
    Promise.resolve(init?.method && init.method !== "GET" ? posts : lists);
}

describe("create_table_store", () => {
  const fetch_mock = vi.fn();

  beforeEach(() => {
    fetch_mock.mockReset();
    vi.stubGlobal("fetch", fetch_mock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("loads rows with the default query", async () => {
    fetch_mock.mockResolvedValue(json_response({ rows: [{ id: 1 }], total_pages: 3 }));
    const store = create_store();

    await store.getState().load();

    const url = requested_url(fetch_mock);
    expect(url.pathname).toBe("/admin/api/rows");
    expect(url.searchParams.get("page")).toBe("1");
    expect(url.searchParams.get("per_page")).toBe("10");
    expect(url.searchParams.get("order")).toBe("asc");
    expect(url.searchParams.has("search")).toBe(false);
    expect(store.getState().rows).toEqual([{ id: 1 }]);
    expect(store.getState().total_pages).toBe(3);
    expect(store.getState().loading).toBe(false);
    expect(store.getState().failed).toBe(false);
  });

  it("resets the page and sends the trimmed search", async () => {
    fetch_mock.mockResolvedValue(json_response({ rows: [], total_pages: 1 }));
    const store = create_store();

    store.getState().set_page(4);
    await store.getState().load();
    store.getState().set_search("  hello  ");
    await Promise.resolve();

    const url = requested_url(fetch_mock, fetch_mock.mock.calls.length - 1);
    expect(store.getState().page).toBe(1);
    expect(url.searchParams.get("page")).toBe("1");
    expect(url.searchParams.get("search")).toBe("hello");
  });

  it("sends only the filters that have a value", async () => {
    fetch_mock.mockResolvedValue(json_response({ rows: [], total_pages: 1 }));
    const store = create_store();

    store.getState().set_filter("status", "shipped");
    await Promise.resolve();
    store.getState().set_filter("is_active", "");

    const url = requested_url(fetch_mock, 0);
    expect(url.searchParams.get("status")).toBe("shipped");
    expect(url.searchParams.has("is_active")).toBe(false);
    expect(store.getState().page).toBe(1);
  });

  it("clears the rows and flags the failure", async () => {
    fetch_mock.mockResolvedValue({ ok: false, json: async () => ({}) } as Response);
    const store = create_store();

    await store.getState().load();

    expect(store.getState().rows).toEqual([]);
    expect(store.getState().failed).toBe(true);
    expect(store.getState().loading).toBe(false);
  });

  it("ignores a stale response that resolves after a newer one", async () => {
    let resolve_first: (value: Response) => void = () => {};
    let resolve_second: (value: Response) => void = () => {};
    const first = new Promise<Response>((resolve) => {
      resolve_first = resolve;
    });
    const second = new Promise<Response>((resolve) => {
      resolve_second = resolve;
    });
    fetch_mock.mockReturnValueOnce(first).mockReturnValueOnce(second);
    const store = create_store();

    const first_load = store.getState().load();
    const second_load = store.getState().load();
    resolve_second(json_response({ rows: [{ id: 2 }], total_pages: 1 }));
    await second_load;
    resolve_first(json_response({ rows: [{ id: 1 }], total_pages: 1 }));
    await first_load;

    expect(store.getState().rows).toEqual([{ id: 2 }]);
  });

  it("computes total pages from the parse callback and state", async () => {
    fetch_mock.mockResolvedValue(json_response({ rows: [{ id: 1 }, { id: 2 }], total: 21 }));
    const store = create_store();

    await store.getState().load();

    expect(store.getState().total).toBe(21);
    expect(store.getState().total_pages).toBe(3);
  });

  it("does not refetch when the page is unchanged", async () => {
    fetch_mock.mockResolvedValue(json_response({ rows: [], total_pages: 1 }));
    const store = create_store();

    store.getState().set_page(1);

    expect(fetch_mock).not.toHaveBeenCalled();
  });

  it("keeps the search and order when reloading", async () => {
    fetch_mock.mockResolvedValue(json_response({ rows: [{ id: 5 }], total_pages: 1 }));
    const store = create_store();
    store.setState({ search: "trip", order: "desc", page: 2 });

    await store.getState().reload();

    const url = requested_url(fetch_mock);
    expect(url.searchParams.get("search")).toBe("trip");
    expect(url.searchParams.get("order")).toBe("desc");
    expect(url.searchParams.get("page")).toBe("2");
    expect(store.getState().rows).toEqual([{ id: 5 }]);
  });

  it("clamps to the last page after a response shrinks the page count", async () => {
    fetch_mock
      .mockResolvedValueOnce(json_response({ rows: [{ id: 3 }], total_pages: 1 }))
      .mockResolvedValueOnce(json_response({ rows: [{ id: 1 }], total_pages: 1 }));
    const store = create_store();
    store.setState({ page: 3 });

    await store.getState().load();
    await Promise.resolve();

    expect(store.getState().page).toBe(1);
    expect(fetch_mock).toHaveBeenCalledTimes(2);
    expect(store.getState().rows).toEqual([{ id: 1 }]);
    const url = requested_url(fetch_mock, 1);
    expect(url.searchParams.get("page")).toBe("1");
  });

  it("creates a record with POST and reloads the table", async () => {
    fetch_mock.mockImplementation(
      route_by_method(
        action_response({ ok: true, message: "Row created." }),
        json_response({ rows: [{ id: 7 }], total_pages: 1 }),
      ),
    );
    const store = create_store();
    store.setState({ rows: [{ id: 1 }], total_pages: 1 });

    const result = await store.getState().create(
      { url: "/admin/api/rows", body: "payload" },
      { success: "Created.", failure: "Failed to create." },
    );

    expect(fetch_mock.mock.calls[0][1]).toMatchObject({ method: "POST", body: "payload" });
    expect(result).toEqual({ ok: true, message: "Row created." });
    expect(store.getState().rows).toEqual([{ id: 7 }]);
    expect(store.getState().saving).toBe(false);
  });

  it("updates a record with PUT", async () => {
    fetch_mock.mockImplementation(
      route_by_method(action_response({ ok: true }), json_response({ rows: [], total_pages: 1 })),
    );
    const store = create_store();

    const result = await store.getState().update(
      { url: "/admin/api/rows/1", body: "payload" },
      { success: "Updated.", failure: "Failed to update." },
    );

    expect(fetch_mock.mock.calls[0][1]).toMatchObject({ method: "PUT" });
    expect(result).toEqual({ ok: true, message: "Updated." });
  });

  it("removes a record with DELETE and reloads the rows", async () => {
    fetch_mock.mockImplementation(
      route_by_method(
        action_response({ ok: true, message: "Row deleted." }),
        json_response({ rows: [], total_pages: 1 }),
      ),
    );
    const store = create_store();
    store.setState({ rows: [{ id: 1 }], total_pages: 1 });

    const result = await store.getState().remove(
      { url: "/admin/api/rows/1" },
      { success: "Deleted.", failure: "Failed to delete." },
    );

    expect(fetch_mock.mock.calls[0][1]).toMatchObject({ method: "DELETE" });
    expect(result).toEqual({ ok: true, message: "Row deleted." });
    expect(store.getState().rows).toEqual([]);
    expect(store.getState().removing).toBe("");
  });

  it("hides the server error unless the caller opts in", async () => {
    fetch_mock.mockImplementation(
      route_by_method(action_response({ message: "Server error" }, false), json_response({})),
    );
    const store = create_store();

    const quiet = await store.getState().remove(
      { url: "/admin/api/rows/1" },
      { success: "Deleted.", failure: "Failed to delete." },
    );
    const loud = await store.getState().remove(
      { url: "/admin/api/rows/2" },
      { success: "Deleted.", failure: "Failed to delete.", server_error: true },
    );

    expect(quiet).toEqual({ ok: false, message: "Failed to delete." });
    expect(loud).toEqual({ ok: false, message: "Server error" });
  });

  it("treats an ok false body as a failure", async () => {
    fetch_mock.mockImplementation(
      route_by_method(
        action_response({ ok: false, message: "Record not found." }),
        json_response({ rows: [], total_pages: 1 }),
      ),
    );
    const store = create_store();

    const result = await store.getState().remove(
      { url: "/admin/api/rows/9" },
      { success: "Deleted.", failure: "Failed to delete." },
    );

    expect(result).toEqual({ ok: false, message: "Record not found." });
  });

  it("keeps the list in sync when the mutation request rejects", async () => {
    let calls = 0;
    fetch_mock.mockImplementation(() => {
      calls += 1;
      if (calls === 1) return Promise.reject(new Error("offline"));
      return Promise.resolve(json_response({ rows: [{ id: 1 }], total_pages: 1 }));
    });
    const store = create_store();
    store.setState({ rows: [], total_pages: 1 });

    const result = await store.getState().remove(
      { url: "/admin/api/rows/1" },
      { success: "Deleted.", failure: "Failed to delete." },
    );

    expect(result).toEqual({ ok: false, message: "Failed to delete." });
    expect(store.getState().rows).toEqual([{ id: 1 }]);
    expect(fetch_mock).toHaveBeenCalledTimes(2);
    expect(store.getState().saving).toBe(false);
  });

  it("restores the initial filters", async () => {
    fetch_mock.mockResolvedValue(json_response({ rows: [], total_pages: 1 }));
    const store = create_store();
    store.setState({ filters: { status: "shipped", is_active: "true" }, page: 3 });

    store.getState().reset_filters();
    await Promise.resolve();

    expect(store.getState().filters).toEqual({ status: "", is_active: "" });
    expect(store.getState().page).toBe(1);
    const url = requested_url(fetch_mock, fetch_mock.mock.calls.length - 1);
    expect(url.searchParams.has("status")).toBe(false);
    expect(url.searchParams.has("is_active")).toBe(false);
  });
});
