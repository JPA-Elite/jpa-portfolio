"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { PROFILE_IMAGE } from "@/core/configurations";
import { get_domain_config } from "@/site/domains";
import type { PageSeo } from "@/site/seo";
import { PageScripts, PageStyles } from "@/components/site/PageAssets";
import { createTranslator } from "@/core/getText";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SeoHead } from "@/components/site/SeoHead";
import { SiteMainContext } from "@/components/site/site-main-context";
import { ToastHost } from "@/components/site/ToastHost";
import {
  get_server_theme,
  get_theme,
  init_theme,
  subscribe_theme,
} from "@/components/site/site-theme";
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
  seo,
  children,
  extra_globals,
  inline,
}: {
  page_key: string;
  pathname: string;
  site: string;
  locale: string;
  seo: PageSeo;
  children: React.ReactNode;
  extra_globals?: Record<string, unknown>;
  inline?: string;
}) {
  const domains = get_domain_config();
  const background = seasonal_background(new Date());
  const is_professional = site === "professional";
  const t = createTranslator(locale);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const loadingOverlayRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const [admin_maximized, set_admin_maximized] = useState(false);
  const theme = useSyncExternalStore(subscribe_theme, get_theme, get_server_theme);

  const globals: Record<string, unknown> = {
    backgroundImageUrl: `/static/images/${background.image}`,
    isForceLightMode: background.force_light ? "True" : "False",
    isProfessionalMode: is_professional ? "True" : "False",
    pageLocale: locale,
    modalI18n: modal_i18n(t),
    chatboxI18n: chatbox_i18n(t),
    ...extra_globals,
  };

  useEffect(() => {
    init_theme();
    (window as unknown as { getVoiceLocale?: (locale: string) => string }).getVoiceLocale = (
      locale: string,
    ) =>
      ({ en: "en-US", ceb: "ceb-PH", fr: "fr-FR", fil_PH: "tl-PH" } as Record<string, string>)[
        locale
      ] ?? "en-US";
  }, []);

  useEffect(() => {
    const root = mainRef.current;
    if (!root) return;

    const reveal_targets = Array.from(root.querySelectorAll<HTMLElement>(".lazy-reveal"));
    reveal_targets.forEach((element) => element.classList.add("lazy-pending"));
    const reveal_observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add("is-revealed");
          reveal_observer.unobserve(entry.target);
        }
      },
      { threshold: 0.08, rootMargin: "0px 0px 40px 0px" },
    );
    reveal_targets.forEach((element) => reveal_observer.observe(element));

    const sections = Array.from(root.querySelectorAll<HTMLElement>("section"));
    const section_observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add("visible");
          section_observer.unobserve(entry.target);
        }
      },
      { threshold: 0.01 },
    );
    sections.forEach((section) => section_observer.observe(section));

    return () => {
      reveal_observer.disconnect();
      section_observer.disconnect();
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;

    const prefers_reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const node_count = prefers_reduced
      ? 0
      : window.innerWidth < 480
        ? 40
        : window.innerWidth < 900
          ? 60
          : 90;

    if (theme !== "dark" || node_count === 0) {
      canvas.style.display = "none";
      return;
    }

    type Node = {
      x: number;
      y: number;
      radius: number;
      speedX: number;
      speedY: number;
      flicker: boolean;
    };

    let nodes: Node[] = [];
    let frame = 0;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };

    const init_nodes = () => {
      nodes = Array.from({ length: node_count }, () => ({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        radius: Math.random() * 3 + 1.5,
        speedX: (Math.random() - 0.5) * 2,
        speedY: (Math.random() - 0.5) * 2,
        flicker: Math.random() < 0.15,
      }));
    };

    const draw = () => {
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.fillStyle = "limegreen";
      context.strokeStyle = "limegreen";
      context.lineWidth = 1.2;

      for (let i = 0; i < nodes.length; i += 1) {
        const node_a = nodes[i];
        context.beginPath();
        context.arc(node_a.x, node_a.y, node_a.radius, 0, Math.PI * 2);
        context.fill();

        for (let j = i + 1; j < nodes.length; j += 1) {
          const node_b = nodes[j];
          const dx = node_a.x - node_b.x;
          const dy = node_a.y - node_b.y;
          const distance_sq = dx * dx + dy * dy;
          if (distance_sq >= 10000) continue;
          context.globalAlpha = 1 - Math.sqrt(distance_sq) / 100;
          context.beginPath();
          context.moveTo(node_a.x, node_a.y);
          context.lineTo(node_b.x, node_b.y);
          context.stroke();
        }
      }
      context.globalAlpha = 1;
    };

    const update = () => {
      for (const node of nodes) {
        node.x += node.speedX;
        node.y += node.speedY;
        if (node.x < 0 || node.x > canvas.width) node.speedX *= -1;
        if (node.y < 0 || node.y > canvas.height) node.speedY *= -1;
        if (node.flicker && Math.random() < 0.1) {
          node.x += Math.random() * 6 - 3;
          node.y += Math.random() * 6 - 3;
        }
      }
    };

    const animate = () => {
      if (!document.hidden) {
        draw();
        update();
      }
      frame = requestAnimationFrame(animate);
    };

    resize();
    init_nodes();
    canvas.style.display = "block";
    animate();
    window.addEventListener("resize", resize);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      context.clearRect(0, 0, canvas.width, canvas.height);
      canvas.style.display = "none";
    };
  }, [theme]);

  useEffect(() => {
    if (loadingOverlayRef.current) {
      // Hide loading overlay after hydration
      const timer = setTimeout(() => {
        loadingOverlayRef.current?.classList.add("hidden");
        document.body.classList.add("loading-done");
      }, 100);
      return () => clearTimeout(timer);
    }
  }, []);

  return (
    <>
      <SeoHead seo={seo} />
      <PageStyles page_key={page_key} />
      <div
        ref={loadingOverlayRef}
        id="pageLoadingOverlay"
        aria-label="Loading..."
        role="status"
      >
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
      <canvas ref={canvasRef} id="brainCanvas" />
      <SiteMainContext.Provider value={mainRef}>
        <div className="container">
          <SiteHeader pathname={pathname} site={site} locale={locale} t={t} />
          <main ref={mainRef}>{children}</main>
        <LoadingSpinner />
          <SiteFooter
            site={site}
            t={t}
            professional_domain={domains.professional_domain}
            social_domain={domains.social_domain}
            landing_domain={domains.landing_domain}
          />
        </div>
      </SiteMainContext.Provider>
      {!is_professional ? (
        <div
          className={admin_maximized ? "admin-float-wrap is-maximized" : "admin-float-wrap"}
          id="adminFloat"
        >
          <a href="/admin/login" className="admin-float-btn" title="Admin Panel">
            <ion-icon name="settings-outline" />
            <span>Admin</span>
          </a>
          <button
            type="button"
            className="admin-float-toggle"
            aria-expanded={admin_maximized}
            aria-label={admin_maximized ? "Minimize Admin Panel" : "Maximize Admin Panel"}
            onClick={() => set_admin_maximized((value) => !value)}
          >
            <ion-icon name="chevron-forward-outline" />
          </button>
        </div>
      ) : null}
      <ImageModal t={t} />
      <NameEditModal t={t} />
      <ConfirmModal />
      <Chatbox t={t} />
      <ToastHost />
      <PageScripts page_key={page_key} globals={globals} inline={inline} />
    </>
  );
}
