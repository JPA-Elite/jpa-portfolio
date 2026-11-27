export const MongoCollections = {
  PORTFOLIO: "portfolio",
  MUSIC: "music",
  VIDEO: "video",
  CHAT: "chat",
  PROJECT: "project",
  CONCERN: "concern",
  DEVICE_INFO: "device_info",
  DONATION: "donation",
  VISITORS: "visitors",
  USERS: "users",
  GALLERY: "gallery",
  KEY_PROJECTS: "key_projects",
  COMPANY_ROADMAPS: "company_roadmaps",
  BUILT_APPS: "built_apps",
  GALLERY_LIKES: "gallery_likes",
  VIDEO_LIKES: "video_likes",
  GALLERY_COMMENTS: "gallery_comments",
  VIDEO_COMMENTS: "video_comments",
  LOGIN_ATTEMPTS: "login_attempts",
  ACTIVITY_LOGS: "activity_logs",
  MUSIC_LIKES: "music_likes",
  BUILT_APP_LIKES: "built_app_likes",
  BOOKING_REQUESTS: "booking_requests",
  USER_NAMES: "user_names",
} as const;

export type MongoCollectionName =
  (typeof MongoCollections)[keyof typeof MongoCollections];
