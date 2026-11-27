import { ActivityLogRepository } from "@/Repositories/ActivityLogRepository";
import { AuthRepository } from "@/Repositories/AuthRepository";
import { BookingRequestRepository } from "@/Repositories/BookingRequestRepository";
import { BuiltAppLikeRepository } from "@/Repositories/BuiltAppLikeRepository";
import { BuiltAppRepository } from "@/Repositories/BuiltAppRepository";
import { CompanyRoadmapRepository } from "@/Repositories/CompanyRoadmapRepository";
import { GalleryCommentRepository } from "@/Repositories/GalleryCommentRepository";
import { GalleryLikeRepository } from "@/Repositories/GalleryLikeRepository";
import { GalleryRepository } from "@/Repositories/GalleryRepository";
import { KeyProjectRepository } from "@/Repositories/KeyProjectRepository";
import { LoginAttemptRepository } from "@/Repositories/LoginAttemptRepository";
import { MusicLikeRepository } from "@/Repositories/MusicLikeRepository";
import { MusicRepository } from "@/Repositories/MusicRepository";
import { PortfolioRepository } from "@/Repositories/PortfolioRepository";
import { UserDisplayNameRepository } from "@/Repositories/UserDisplayNameRepository";
import { VideoRepository } from "@/Repositories/VideoRepository";
import { VisitRepository } from "@/Repositories/VisitRepository";
import { VlogCommentRepository } from "@/Repositories/VlogCommentRepository";
import { VlogLikeRepository } from "@/Repositories/VlogLikeRepository";

import { ActivityLogService } from "@/Services/ActivityLogService";
import { AuthService } from "@/Services/AuthService";
import { BookingRequestService } from "@/Services/BookingRequestService";
import { BookingService } from "@/Services/BookingService";
import { BuiltAppLikeService } from "@/Services/BuiltAppLikeService";
import { BuiltAppService } from "@/Services/BuiltAppService";
import { ChatService } from "@/Services/ChatService";
import { CompanyRoadmapService } from "@/Services/CompanyRoadmapService";
import { DashboardService } from "@/Services/DashboardService";
import { GalleryCommentService } from "@/Services/GalleryCommentService";
import { GalleryLikeService } from "@/Services/GalleryLikeService";
import { GalleryService } from "@/Services/GalleryService";
import { KeyProjectService } from "@/Services/KeyProjectService";
import { LoginAttemptService } from "@/Services/LoginAttemptService";
import { MusicLikeService } from "@/Services/MusicLikeService";
import { MusicService } from "@/Services/MusicService";
import { PortfolioService } from "@/Services/PortfolioService";
import { UserDisplayNameService } from "@/Services/UserDisplayNameService";
import { VideoService } from "@/Services/VideoService";
import { VisitService } from "@/Services/VisitService";
import { VlogCommentService } from "@/Services/VlogCommentService";
import { VlogLikeService } from "@/Services/VlogLikeService";

let _portfolio_gallery_service: GalleryService | null = null;
let _portfolio_video_service: VideoService | null = null;
let _portfolio_key_project_service: KeyProjectService | null = null;
let _portfolio_company_roadmap_service: CompanyRoadmapService | null = null;
let _portfolio_music_service: MusicService | null = null;

export function portfolio_gallery_service(): GalleryService {
  if (_portfolio_gallery_service === null) {
    _portfolio_gallery_service = new GalleryService(new GalleryRepository());
  }
  return _portfolio_gallery_service;
}

export function portfolio_video_service(): VideoService {
  if (_portfolio_video_service === null) {
    _portfolio_video_service = new VideoService(new VideoRepository());
  }
  return _portfolio_video_service;
}

export function portfolio_key_project_service(): KeyProjectService {
  if (_portfolio_key_project_service === null) {
    _portfolio_key_project_service = new KeyProjectService(new KeyProjectRepository());
  }
  return _portfolio_key_project_service;
}

export function portfolio_company_roadmap_service(): CompanyRoadmapService {
  if (_portfolio_company_roadmap_service === null) {
    _portfolio_company_roadmap_service = new CompanyRoadmapService(new CompanyRoadmapRepository());
  }
  return _portfolio_company_roadmap_service;
}

export function portfolio_music_service(): MusicService {
  if (_portfolio_music_service === null) {
    _portfolio_music_service = new MusicService(new MusicRepository());
  }
  return _portfolio_music_service;
}

export function portfolio_service(): PortfolioService {
  return new PortfolioService(new PortfolioRepository());
}

export function visit_service(): VisitService {
  return new VisitService(new VisitRepository());
}

export function activity_log_service(): ActivityLogService {
  return new ActivityLogService(new ActivityLogRepository());
}

export function dashboard_service(): DashboardService {
  return new DashboardService();
}

export function seed_service(): SeedOnlyService {
  return new SeedOnlyService();
}

export function booking_request_service(): BookingRequestService {
  return new BookingRequestService(new BookingRequestRepository());
}

export function booking_service(): BookingService {
  return new BookingService(new BookingRequestRepository());
}

export function built_app_service(): BuiltAppService {
  return new BuiltAppService(new BuiltAppRepository());
}

export function built_app_like_service(): BuiltAppLikeService {
  return new BuiltAppLikeService(new BuiltAppLikeRepository());
}

export function gallery_service(): GalleryService {
  return new GalleryService(new GalleryRepository());
}

export function gallery_like_service(): GalleryLikeService {
  return new GalleryLikeService(new GalleryLikeRepository());
}

export function gallery_comment_service(): GalleryCommentService {
  return new GalleryCommentService(new GalleryCommentRepository());
}

export function gallery_comment_service_with_display_name(): GalleryCommentService {
  return new GalleryCommentService(
    new GalleryCommentRepository(),
    new UserDisplayNameService(new UserDisplayNameRepository()),
  );
}

export function vlog_like_service(): VlogLikeService {
  return new VlogLikeService(new VlogLikeRepository());
}

export function vlog_comment_service(): VlogCommentService {
  return new VlogCommentService(new VlogCommentRepository());
}

export function vlog_comment_service_with_display_name(): VlogCommentService {
  return new VlogCommentService(
    new VlogCommentRepository(),
    new UserDisplayNameService(new UserDisplayNameRepository()),
  );
}

export function video_service(): VideoService {
  return new VideoService(new VideoRepository());
}

export function music_service(): MusicService {
  return new MusicService(new MusicRepository());
}

export function music_like_service(): MusicLikeService {
  return new MusicLikeService(new MusicLikeRepository());
}

export function user_display_name_service(): UserDisplayNameService {
  return new UserDisplayNameService(new UserDisplayNameRepository());
}

export function key_project_service(): KeyProjectService {
  return new KeyProjectService(new KeyProjectRepository());
}

export function company_roadmap_service(): CompanyRoadmapService {
  return new CompanyRoadmapService(new CompanyRoadmapRepository());
}

export function login_attempt_service(): LoginAttemptService {
  return new LoginAttemptService(new LoginAttemptRepository());
}

export function auth_service(): AuthService {
  return new AuthService(new AuthRepository(), new LoginAttemptRepository());
}

export function chat_service(site: string = "", base_url: string = ""): ChatService {
  return new ChatService({
    key_project_service: portfolio_key_project_service(),
    company_roadmap_service: portfolio_company_roadmap_service(),
    gallery_service: portfolio_gallery_service(),
    video_service: portfolio_video_service(),
    music_service: portfolio_music_service(),
    site,
    base_url,
  });
}

class SeedOnlyService {
  async run(): Promise<void> {
    void 0;
  }
}
