export default function AdminPanelLoading() {
  return (
    <div className="app-content" data-admin-page-loading>
      <div className="container-fluid">
        <div className="d-flex align-items-center justify-content-center gap-2 py-5 text-muted">
          <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true" />
          <span>Loading...</span>
        </div>
      </div>
    </div>
  );
}
