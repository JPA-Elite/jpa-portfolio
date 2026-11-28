import { AdminPage } from "@/components/admin/AdminPage";
import { AdminNavLink } from "@/components/admin/AdminNavLink";
import { get_admin_context } from "@/lib/admin-context";

export const dynamic = "force-dynamic";

export default async function AdminFaceRecognitionPage() {
  const admin = await get_admin_context();

  return (
    <AdminPage
      page_key="admin_face_recognition"
      pathname="/admin/face-recognition"
      title="Admin | Face Recognition"
      username={admin.username}
      avatar={admin.avatar}
      messages={admin.messages}
    >
      <div className="app-content-header">
        <div className="container-fluid">
          <div className="row">
            <div className="col-sm-6">
              <h3 className="mb-0">Face Recognition</h3>
            </div>
            <div className="col-sm-6">
              <ol className="breadcrumb float-sm-end">
                <li className="breadcrumb-item">
                  <AdminNavLink href="/admin/dashboard">Home</AdminNavLink>
                </li>
                <li className="breadcrumb-item active" aria-current="page">
                  Face Recognition
                </li>
              </ol>
            </div>
          </div>
        </div>
      </div>

      <div className="app-content">
        <div className="container-fluid">
          <div className="row justify-content-center">
            <div className="col-lg-8 col-md-10">
              <div className="card shadow-sm mb-4">
                <div className="card-header d-flex flex-wrap justify-content-between align-items-center gap-2">
                  <h3 className="card-title mb-0">Register / Verify Admin Face</h3>
                  <span className="badge text-bg-primary">Required</span>
                </div>

                <div className="card-body">
                  <p className="mb-3">
                    Register your face once, then verify it to unlock the rest of the admin panel.
                  </p>

                  <div id="faceStatus" className="alert alert-info mb-3" role="alert">
                    Loading camera... Please allow camera permission.
                  </div>

                  <div className="row g-3">
                    <div className="col-md-6">
                      <div className="border rounded-3 p-3 h-100">
                        <div className="d-flex align-items-center gap-2 mb-2">
                          <i className="bi bi-camera-video" style={{ fontSize: "1.4rem" }} />
                          <h5 className="mb-0">Camera</h5>
                        </div>

                        <video
                          id="faceVideo"
                          className="w-100 rounded-3 border"
                          playsInline
                          autoPlay
                          muted
                          style={{ aspectRatio: "4/3", objectFit: "cover", background: "#000" }}
                        />

                        <canvas id="faceCanvas" className="d-none" />

                        <div className="text-muted mt-2">Center your face in the frame.</div>
                      </div>
                    </div>

                    <div className="col-md-6">
                      <div className="border rounded-3 p-3 h-100">
                        <div className="d-flex align-items-center gap-2 mb-2">
                          <i className="bi bi-shield-check" style={{ fontSize: "1.4rem" }} />
                          <h5 className="mb-0">Actions</h5>
                        </div>

                        <div className="d-grid gap-2">
                          <button
                            id="registerBtn"
                            type="button"
                            className="btn btn-outline-primary btn-lg"
                            disabled
                          >
                            <i className="bi bi-person-plus me-2" />
                            Register Face
                          </button>

                          <button id="verifyBtn" type="button" className="btn btn-success btn-lg" disabled>
                            <i className="bi bi-shield-lock me-2" />
                            Verify Face
                          </button>
                        </div>

                        <div className="mt-3 text-muted">
                          Server-side OpenCV face detection + a stored face hash.
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </AdminPage>
  );
}
