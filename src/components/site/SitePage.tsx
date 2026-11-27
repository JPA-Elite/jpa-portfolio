import { PROFILE_IMAGE } from "@/core/configurations";
import { get_domain_config } from "@/site/domains";
import type { PageSeo } from "@/site/seo";
import { PageScripts, PageStyles } from "@/components/site/PageAssets";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SeoHead } from "@/components/site/SeoHead";
import {
  Chatbox,
  ConfirmModal,
  ImageModal,
  LoadingSpinner,
  NameEditModal,
} from "@/components/site/Overlays";

type Translate = (msgid: string) => string;

const SEASONAL_BACKGROUNDS: Array<[number, number, string]> = [
  [12, 25, "christmas.webp"],
  [1, 1, "newyear.webp"],
  [2, 14, "valentines.webp"],
  [6, 12, "independence.webp"],
  [10, 31, "halloween.webp"],
  [11, 30, "nationalheroes.webp"],
];

function seasonal_background(now: Date): { image: string; force_light: boolean } {
  const month = now.getMonth() + 1;
  const day = now.getDate();
  for (const [m, d, image] of SEASONAL_BACKGROUNDS) {
    if (month === m && day === d) {
      return { image, force_light: true };
    }
  }
  return { image: "background1.webp", force_light: false };
}

function chatbox_i18n(t: Translate) {
  return {
    roleYou: t("chat_role_you"),
    roleBot: t("chat_role_bot"),
    typingAria: t("chat_typing_aria"),
    typingMessage: t("chat_typing_message"),
    greetingFallback: t("chat_greeting_fallback"),
    unknownFallback: t("chat_unknown_fallback"),
    unknownFallbackIntro: t("chat_unknown_fallback_intro"),
    questionPrefix: t("chat_question_prefix"),
    muteAria: t("chat_mute_aria"),
    unmuteAria: t("chat_unmute_aria"),
    maximizeAria: t("chat_maximize_aria"),
    minimizeAria: t("chat_minimize_aria"),
    micAria: t("chat_mic_aria"),
    micDenied: t("chat_mic_denied"),
    insertEmoji: t("Modal_Insert_Emoji"),
  };
}

function modal_i18n(t: Translate) {
  return {
    commentsLabel: t("Modal_Comments_Label"),
    commentPlaceholder: t("Modal_Comment_Placeholder"),
    insertEmoji: t("Modal_Insert_Emoji"),
    insertVoice: t("Modal_Insert_Voice"),
    micDenied: t("Modal_Mic_Denied"),
    send: t("Modal_Send"),
    loadPrevious: t("Modal_Load_Previous"),
    loading: t("Modal_Loading"),
    noCommentsYet: t("Modal_No_Comments"),
    failedToLoadComments: t("Modal_Failed_To_Load_Comments"),
    commentLike: t("Action_Like"),
    commentTooLong: t("Modal_Comment_Too_Long"),
    commentAuthorYou: t("Modal_Author_You"),
    modalProjectPreview: t("Modal_Project_Preview"),
    commentPanelExpand: "Expand",
    commentPanelCollapse: "Collapse",
    editNameLimit: t("Modal_Edit_Name_Limit"),
    editNameHintOne: t("Modal_Edit_Name_Hint_One"),
    editNameHintMany: t("Modal_Edit_Name_Hint_Many"),
    editNameRequired: t("Modal_Edit_Name_Required"),
    editNameError: t("Modal_Edit_Name_Error"),
    editNameSaved: t("Modal_Edit_Name_Saved"),
    viewAvatar: t("Modal_View_Avatar_Aria"),
    avatarTooLarge: t("Modal_Avatar_Too_Large"),
    avatarSaved: t("Modal_Avatar_Saved"),
    avatarUploadError: t("Modal_Avatar_Upload_Error"),
    avatarRemoved: t("Modal_Avatar_Removed"),
    avatarLimit: t("Modal_Avatar_Limit"),
    avatarHintOne: t("Modal_Avatar_Hint_One"),
    avatarHintMany: t("Modal_Avatar_Hint_Many"),
    avatarRemoveConfirm: t("Modal_Avatar_Remove_Confirm"),
    avatarRemoveConfirmDesc: t("Modal_Avatar_Remove_Confirm_Desc"),
    confirmAction: t("Action_Confirm"),
    cancelAction: t("Action_Cancel"),
    deleteCommentTitle: t("Modal_Delete_Comment_Title"),
    removeCommentLabel: t("Modal_Remove_Comment_Label"),
    deleteCommentMsg: t("Modal_Delete_Comment_Msg"),
    deleteAllTitle: t("Modal_Delete_All_Title"),
    deleteAllMsg: t("Modal_Delete_All_Msg"),
    commentDeleted: t("Modal_Comment_Deleted"),
    commentsDeleted: t("Modal_Comments_Deleted"),
    deleteError: t("Modal_Delete_Error"),
  };
}

export function SitePage({
  page_key,
  pathname,
  site,
  locale,
  t,
  seo,
  children,
  extra_globals,
  inline,
}: {
  page_key: string;
  pathname: string;
  site: string;
  locale: string;
  t: Translate;
  seo: PageSeo;
  children: React.ReactNode;
  extra_globals?: Record<string, unknown>;
  inline?: string;
}) {
  const domains = get_domain_config();
  const background = seasonal_background(new Date());
  const is_professional = site === "professional";

  const globals: Record<string, unknown> = {
    backgroundImageUrl: `/static/images/${background.image}`,
    isForceLightMode: background.force_light ? "True" : "False",
    isProfessionalMode: is_professional ? "True" : "False",
    pageLocale: locale,
    modalI18n: modal_i18n(t),
    chatboxI18n: chatbox_i18n(t),
    ...extra_globals,
  };

  return (
    <>
      <SeoHead seo={seo} />
      <PageStyles page_key={page_key} />
      <div id="pageLoadingOverlay" aria-label="Loading..." role="status" suppressHydrationWarning>
        <div className="atom-loader" aria-hidden="true">
          <span className="atom-loader__orbit atom-loader__orbit--1">
            <span className="atom-loader__electron" />
          </span>
          <span className="atom-loader__orbit atom-loader__orbit--2">
            <span className="atom-loader__electron" />
          </span>
          <span className="atom-loader__orbit atom-loader__orbit--3">
            <span className="atom-loader__electron" />
          </span>
          <span className="atom-loader__core">
            <span className="atom-loader__code">&lt;/&gt;</span>
          </span>
        </div>
      </div>
      <canvas id="brainCanvas" suppressHydrationWarning />
      <div className="container">
        <SiteHeader pathname={pathname} site={site} locale={locale} t={t} />
        <main>{children}</main>
        <LoadingSpinner />
        <SiteFooter
          site={site}
          t={t}
          professional_domain={domains.professional_domain}
          social_domain={domains.social_domain}
          landing_domain={domains.landing_domain}
        />
      </div>
      {!is_professional ? (
        <div className="admin-float-wrap" id="adminFloat">
          <a href="/admin/login" className="admin-float-btn" title="Admin Panel">
            <ion-icon name="settings-outline" />
            <span>Admin</span>
          </a>
          <button
            type="button"
            className="admin-float-toggle"
            aria-expanded="false"
            aria-label="Maximize Admin Panel"
          >
            <ion-icon name="chevron-forward-outline" />
          </button>
        </div>
      ) : null}
      <ImageModal t={t} />
      <NameEditModal t={t} />
      <ConfirmModal />
      <Chatbox t={t} />
      <PageScripts page_key={page_key} globals={globals} inline={inline} />
    </>
  );
}
