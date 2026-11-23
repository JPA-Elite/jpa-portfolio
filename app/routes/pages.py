# pages.py
from flask import Blueprint, redirect, request, url_for
from app.core.configurations import HTTPMethod as http, get_locale, HTTPStatus as status
from app.security.middleware import admin_login_required
from app.Controllers.web.PageController import add_portfolio_form_route, booking_route, built_app_details_route, concern_route, donation_route, gallery_route, index_route, music_route, portfolio_redirect, profile_route, vlog_route
from app.Controllers.web.AdminPageController import admin_booking_requests_route, admin_built_apps_route, admin_company_roadmaps_route, admin_dashboard_route, admin_face_recognition_route, admin_gallery_route, admin_key_projects_route, admin_login_attempts_route, admin_login_route, admin_logout_route, admin_music_route, admin_settings_route, admin_video_route
from app.extensions import cache
from app.site.domains import skip_cache_on_professional_host

# Create a Blueprint for pages
pages_bp = Blueprint("pages", __name__)

# ************************** PAGES ********************************
@pages_bp.route("/", methods=[http.GET])
@cache.cached(key_prefix=lambda: f"index_{get_locale()}_{request.query_string.decode()}", unless=skip_cache_on_professional_host)
def index():
    return index_route()

@pages_bp.route("/profile", methods=[http.GET])
def profile():
    return portfolio_redirect()

@pages_bp.route("/portfolio", methods=[http.GET])
@cache.cached(key_prefix=lambda: f"portfolio_{get_locale()}_{request.query_string.decode()}", unless=skip_cache_on_professional_host)
def portfolio():
    return profile_route()

@pages_bp.route("/gallery", methods=[http.GET])
@cache.cached(key_prefix=lambda: f"gallery_{get_locale()}_{request.query_string.decode()}", unless=skip_cache_on_professional_host)
def gallery():
    return gallery_route()

@pages_bp.route("/vlog", methods=[http.GET])
@cache.cached(key_prefix=lambda: f"vlog_{get_locale()}_{request.query_string.decode()}", unless=skip_cache_on_professional_host)
def vlog():
    return vlog_route()

@pages_bp.route("/music", methods=[http.GET])
@cache.cached(key_prefix=lambda: f"music_{get_locale()}_{request.query_string.decode()}", unless=skip_cache_on_professional_host)
def music():
    return music_route()

@pages_bp.route("/concern", methods=[http.GET])
@cache.cached(key_prefix=lambda: f"concern_{get_locale()}_{request.query_string.decode()}", unless=skip_cache_on_professional_host)
def concern():
    return concern_route()

@pages_bp.route("/donation", methods=[http.GET])
@cache.cached(key_prefix=lambda: f"donation_{get_locale()}_{request.query_string.decode()}", unless=skip_cache_on_professional_host)
def donation():
    return donation_route()

@pages_bp.route("/build", methods=[http.GET])
def booking():
    return booking_route()

@pages_bp.route("/resume", methods=[http.GET])
def resume():
    return redirect(url_for("pages.portfolio", _anchor="resume"), code=status.MOVED_PERMANENTLY)

@pages_bp.route("/booking", methods=[http.GET])
def booking_redirect():
    return redirect(url_for("pages.booking"), code=status.MOVED_PERMANENTLY)

@pages_bp.route("/add_portfolio_form", methods=[http.GET])
@cache.cached(key_prefix=lambda: f"add_portfolio_form_{get_locale()}_{request.query_string.decode()}", unless=skip_cache_on_professional_host)
def add_portfolio_form():
    return add_portfolio_form_route()

@pages_bp.route("/apps/<slug>", methods=[http.GET])
@cache.cached(key_prefix=lambda: f"app_details_{get_locale()}_{request.view_args.get('slug', '')}", unless=skip_cache_on_professional_host)
def built_app_details(slug):
    return built_app_details_route(slug)


# ************************** ADMIN PAGES ********************************
@pages_bp.route("/admin/login", methods=[http.GET, http.POST])
def admin_login():
    return admin_login_route()

@pages_bp.route("/admin/logout", methods=[http.GET])
@admin_login_required
def admin_logout():
    return admin_logout_route()

@pages_bp.route("/admin/dashboard", methods=[http.GET])
@admin_login_required
def admin_dashboard():
    return admin_dashboard_route()

@pages_bp.route("/admin/gallery", methods=[http.GET])
@admin_login_required
def admin_gallery():
    return admin_gallery_route()

@pages_bp.route("/admin/video", methods=[http.GET])
@admin_login_required
def admin_video():
    return admin_video_route()

@pages_bp.route("/admin/music", methods=[http.GET])
@admin_login_required
def admin_music():
    return admin_music_route()

@pages_bp.route("/admin/key-projects", methods=[http.GET])
@admin_login_required
def admin_key_projects():
    return admin_key_projects_route()

@pages_bp.route("/admin/company-roadmaps", methods=[http.GET])
@admin_login_required
def admin_company_roadmaps():
    return admin_company_roadmaps_route()

@pages_bp.route("/admin/built-apps", methods=[http.GET])
@admin_login_required
def admin_built_apps():
    return admin_built_apps_route()

@pages_bp.route("/admin/settings", methods=[http.GET])
@admin_login_required
def admin_settings():
    return admin_settings_route()

@pages_bp.route("/admin/login-attempts", methods=[http.GET])
@admin_login_required
def admin_login_attempts():
    return admin_login_attempts_route()


@pages_bp.route("/admin/booking-requests", methods=[http.GET])
@admin_login_required
def admin_booking_requests():
    return admin_booking_requests_route()

@pages_bp.route("/admin/face-recognition", methods=[http.GET, http.POST])
@admin_login_required
def admin_face_recognition():
    return admin_face_recognition_route()
