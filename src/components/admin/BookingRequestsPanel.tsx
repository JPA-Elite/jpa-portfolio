"use client";

import { useCallback, useEffect, useRef, useState } from "react";

interface BookingRequestRow {
  _id: string;
  name: string;
  email: string;
  preferred_date: string;
  preferred_time: string;
  message?: string;
  created_at?: string;
}

interface BookingRequestListResponse {
  booking_requests?: BookingRequestRow[];
  total_pages?: number;
}

interface ActionResponse {
  message?: string;
}

declare global {
  interface Window {
    notify: (message: string, type?: string, options?: Record<string, unknown>) => void;
    confirmDelete: (body: string, onConfirm: () => void | Promise<void>) => void;
  }
}

const PER_PAGE_OPTIONS = [5, 10, 20, 50];
const MAX_MESSAGE_LENGTH = 50;

async function read_action_response(response: Response): Promise<ActionResponse | null> {
  return (await response.json().catch(() => null)) as ActionResponse | null;
}

export function BookingRequestsPanel() {
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [order, setOrder] = useState("desc");
  const [search, setSearch] = useState("");
  const [rows, setRows] = useState<BookingRequestRow[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [reloadToken, setReloadToken] = useState(0);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const perPageRef = useRef<HTMLSelectElement>(null);
  const orderRef = useRef<HTMLSelectElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const requestTokenRef = useRef(0);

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

    fetch(`/admin/api/booking-requests?${params.toString()}`)
      .then((response) => {
        if (!response.ok) throw new Error("Failed to fetch booking requests");
        return response.json() as Promise<BookingRequestListResponse>;
      })
      .then((data) => {
        if (token !== requestTokenRef.current) return;
        setRows(Array.isArray(data.booking_requests) ? data.booking_requests : []);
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

  const toggleMessage = useCallback((recordId: string) => {
    setExpanded((current) => ({ ...current, [recordId]: !current[recordId] }));
  }, []);

  const deleteRequest = useCallback((recordId: string) => {
    window.confirmDelete(
      "Are you sure you want to delete this booking request?",
      async () => {
        const response = await fetch(`/admin/api/delete-booking-request/${recordId}`, {
          method: "DELETE",
        });
        const data = await read_action_response(response);
        if (response.ok) {
          window.notify(data?.message || "Deleted.", "success");
          setReloadToken((value) => value + 1);
        } else {
          window.notify("Failed to delete booking request.", "error");
        }
      }
    );
  }, []);

  const clearAll = useCallback(() => {
    window.confirmDelete(
      "Are you sure you want to delete all booking requests?",
      async () => {
        const response = await fetch("/admin/api/clear-all-booking-requests", {
          method: "DELETE",
        });
        const data = await read_action_response(response);
        if (response.ok) {
          window.notify(data?.message || "All booking requests cleared.", "success");
          setPage(1);
          setReloadToken((value) => value + 1);
        } else {
          window.notify("Failed to clear booking requests.", "error");
        }
      }
    );
  }, []);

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
                      placeholder="Search by name or email"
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
                  <div className="d-flex flex-wrap align-items-center gap-2 ms-auto">
                    <button
                      id="clearBookingRequestsBtn"
                      type="button"
                      className="btn btn-outline-danger btn-sm"
                      disabled={loading || rows.length === 0}
                      onClick={clearAll}
                    >
                      <i className="bi bi-trash" /> Clear All
                    </button>
                  </div>
                </div>
                <div className="table-responsive-wrapper">
                  <table className="table table-bordered table-hover">
                    <thead className="table-light">
                      <tr>
                        <th>#</th>
                        <th>Name</th>
                        <th>Email</th>
                        <th>Date</th>
                        <th>Time</th>
                        <th>Message</th>
                        <th>Submitted</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody id="bookingRequestsTableBody">
                      {loading ? (
                        <tr>
                          <td colSpan={8} className="text-center">
                            Loading...
                          </td>
                        </tr>
                      ) : failed ? (
                        <tr>
                          <td colSpan={8} className="text-center text-danger">
                            Error loading data
                          </td>
                        </tr>
                      ) : rows.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="text-center">
                            No booking requests found
                          </td>
                        </tr>
                      ) : (
                        rows.map((request, index) => {
                          const message = request.message || "";
                          const isLong = message.length > MAX_MESSAGE_LENGTH;
                          const isExpanded = Boolean(expanded[request._id]);
                          return (
                            <tr key={request._id}>
                              <td>{(page - 1) * perPage + (index + 1)}</td>
                              <td>{request.name}</td>
                              <td>{request.email}</td>
                              <td>{request.preferred_date}</td>
                              <td>{request.preferred_time}</td>
                              <td style={{ maxWidth: "200px" }}>
                                <span className="msg-text">
                                  {isLong && !isExpanded
                                    ? `${message.slice(0, MAX_MESSAGE_LENGTH)}...`
                                    : message}
                                </span>
                                {isLong ? (
                                  <a
                                    href="#"
                                    className="msg-toggle text-primary small"
                                    onClick={(event) => {
                                      event.preventDefault();
                                      toggleMessage(request._id);
                                    }}
                                  >
                                    {isExpanded ? "Show less" : "Show more"}
                                  </a>
                                ) : null}
                              </td>
                              <td>{request.created_at || ""}</td>
                              <td>
                                <button
                                  type="button"
                                  className="btn btn-sm btn-danger booking-delete-btn"
                                  data-record-id={request._id}
                                  onClick={() => deleteRequest(request._id)}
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
