"use client";

import { useCallback, useEffect, useRef, useState } from "react";

interface LoginAttemptRow {
  _id: string;
  device?: string | null;
  attempts?: number | string | null;
  lockout_until?: string | null;
}

interface LoginAttemptListResponse {
  login_attempt?: LoginAttemptRow[];
  total_pages?: number;
}

interface DeleteResponse {
  message?: string;
}

declare global {
  interface Window {
    notify: (message: string, type?: string, options?: Record<string, unknown>) => void;
    confirmDelete: (body: string, onConfirm: () => void | Promise<void>) => void;
  }
}

const PER_PAGE_OPTIONS = [5, 10, 20, 50];

export function LoginAttemptsPanel() {
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [order, setOrder] = useState("desc");
  const [search, setSearch] = useState("");
  const [rows, setRows] = useState<LoginAttemptRow[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [currentIp, setCurrentIp] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const perPageRef = useRef<HTMLSelectElement>(null);
  const orderRef = useRef<HTMLSelectElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const requestTokenRef = useRef(0);

  useEffect(() => {
    let cancelled = false;
    fetch("/admin/api/get-client-ip")
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { ip?: string } | null) => {
        if (!cancelled) setCurrentIp(data?.ip ?? null);
      })
      .catch(() => {
        if (!cancelled) setCurrentIp(null);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const token = ++requestTokenRef.current;
    setLoading(true);
    setFailed(false);

    const params = new URLSearchParams({
      page: String(page),
      per_page: String(perPage),
      order,
    });
    const normalizedSearch = search.trim();
    if (normalizedSearch) params.set("search", normalizedSearch);

    fetch(`/admin/api/login-attempts?${params.toString()}`)
      .then((response) => {
        if (!response.ok) throw new Error("Failed to fetch login attempts");
        return response.json() as Promise<LoginAttemptListResponse>;
      })
      .then((data) => {
        if (token !== requestTokenRef.current) return;
        setRows(Array.isArray(data.login_attempt) ? data.login_attempt : []);
        setTotalPages(Number(data.total_pages) || 1);
        setLoading(false);
      })
      .catch(() => {
        if (token !== requestTokenRef.current) return;
        setRows([]);
        setFailed(true);
        setLoading(false);
      });
  }, [page, perPage, order, search, reloadToken]);

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const handleSearch = useCallback(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setSearch(searchInputRef.current?.value.trim() ?? "");
      setPage(1);
    }, 300);
  }, []);

  const handlePerPageChange = useCallback(() => {
    setPerPage(Number(perPageRef.current?.value) || 10);
    setPage(1);
  }, []);

  const handleOrderChange = useCallback(() => {
    setOrder(orderRef.current?.value || "desc");
    setPage(1);
  }, []);

  const deleteAttempt = useCallback((recordId: string) => {
    window.confirmDelete(
      `Are you sure you want to delete login attempts from <strong>${recordId}</strong>?`,
      async () => {
        const response = await fetch(`/admin/api/delete-login-attempt/${recordId}`, {
          method: "DELETE",
        });
        const data = (await response.json().catch(() => null)) as DeleteResponse | null;
        if (response.ok) {
          window.notify(data?.message || "Deleted.", "success");
          setReloadToken((value) => value + 1);
        } else {
          window.notify("Failed to delete login attempt.", "error");
        }
      }
    );
  }, []);

  const currentIpList = currentIp
    ? currentIp.split(",").map((ip) => ip.trim())
    : [];

  return (
    <div className="app-content">
      <div className="container-fluid">
        <div className="row">
          <div className="col-12">
            <div className="card">
              <div className="card-body">
                <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 pb-2 admin-table-toolbar">
                  <div className="d-flex flex-wrap align-items-center gap-2 admin-table-filters">
                    <div className="d-flex align-items-center gap-2 admin-table-show">
                      <label htmlFor="perPageSelect" className="form-label mb-0">
                        Show
                      </label>
                      <select
                        ref={perPageRef}
                        id="perPageSelect"
                        className="form-select form-select-sm admin-table-filter-select"
                        style={{ width: "auto" }}
                        defaultValue={perPage}
                        onChange={handlePerPageChange}
                      >
                        {PER_PAGE_OPTIONS.map((value) => (
                          <option key={value} value={value}>
                            {value}
                          </option>
                        ))}
                      </select>
                      <span>entries</span>
                    </div>
                    <input
                      ref={searchInputRef}
                      id="searchInput"
                      type="search"
                      className="form-control form-control-sm admin-table-filter-input"
                      style={{ width: "220px" }}
                      placeholder="Search by IP, device or attempts"
                      onInput={handleSearch}
                    />
                    <select
                      ref={orderRef}
                      id="orderSelect"
                      className="form-select form-select-sm admin-table-filter-select"
                      style={{ width: "150px" }}
                      defaultValue={order}
                      onChange={handleOrderChange}
                    >
                      <option value="desc">Newest First</option>
                      <option value="asc">Oldest First</option>
                    </select>
                  </div>
                </div>
                <div className="table-responsive-wrapper">
                  <table className="table table-bordered table-hover">
                    <thead className="table-light">
                      <tr>
                        <th>#</th>
                        <th>IP Address</th>
                        <th>Device</th>
                        <th>Attempts</th>
                        <th>Lockout Until</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody id="loginAttemptsTableBody">
                      {loading ? (
                        <tr>
                          <td colSpan={6} className="text-center">
                            Loading...
                          </td>
                        </tr>
                      ) : failed ? (
                        <tr>
                          <td colSpan={6} className="text-center text-danger">
                            Error loading data
                          </td>
                        </tr>
                      ) : rows.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="text-center">
                            No login attempt found
                          </td>
                        </tr>
                      ) : (
                        rows.map((loginAttempt, index) => {
                          const isCurrent = currentIpList.includes(loginAttempt._id);
                          return (
                            <tr key={loginAttempt._id} className={isCurrent ? "table-success" : ""}>
                              <td>{(page - 1) * perPage + (index + 1)}</td>
                              <td>
                                {loginAttempt._id}
                                {isCurrent ? (
                                  <span className="badge bg-success ms-2">(Current Device)</span>
                                ) : null}
                              </td>
                              <td>{loginAttempt.device || "-"}</td>
                              <td>{loginAttempt.attempts}</td>
                              <td>{loginAttempt.lockout_until}</td>
                              <td>
                                <button
                                  type="button"
                                  disabled={isCurrent}
                                  className={`btn btn-sm btn-${isCurrent ? "secondary" : "danger"} login-attempt-delete-btn`}
                                  data-record-id={loginAttempt._id}
                                  onClick={() => deleteAttempt(loginAttempt._id)}
                                >
                                  <i className="bi bi-trash" /> Delete
                                </button>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
                <div className="d-flex justify-content-between align-items-center mt-3">
                  <button
                    id="prevPage"
                    type="button"
                    className="btn btn-outline-secondary btn-sm"
                    disabled={page <= 1}
                    onClick={() => setPage((value) => Math.max(1, value - 1))}
                  >
                    Prev
                  </button>
                  <span id="pageInfo">
                    Page {page} | {totalPages}
                  </span>
                  <button
                    id="nextPage"
                    type="button"
                    className="btn btn-outline-secondary btn-sm"
                    disabled={page >= totalPages}
                    onClick={() => setPage((value) => value + 1)}
                  >
                    Next
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
