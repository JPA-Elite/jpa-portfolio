import { PROFILE_IMAGE } from "@/core/configurations";
import { DEFAULT_AVATAR_URL, PRESET_AVATARS } from "@/constants/avatars";
import { Clickable } from "@/components/site/Clickable";

type Translate = (msgid: string) => string;

export function LoadingSpinner() {
  return (
    <div id="loading-overlay" className="loading-overlay">
      <div className="loading-spinner" />
    </div>
  );
}

export function TripleLoading() {
  return (
    <div className="dots-loader" suppressHydrationWarning>
      <div className="dot" />
      <div className="dot" />
      <div className="dot" />
    </div>
  );
}

export function ImageModal({ t }: { t: Translate }) {
  return (
    <div id="imageModal" className="modal" style={{ display: "none" }}>
      <Clickable
        type="button"
        id="imageModalPrev"
        className="image-modal-nav image-modal-nav--prev"
        code="moveImageModalSlide(-1)"
        hidden
        aria-label="Previous image"
      >
        <ion-icon name="chevron-back-outline" />
      </Clickable>
      <Clickable
        type="button"
        id="imageModalNext"
        className="image-modal-nav image-modal-nav--next"
        code="moveImageModalSlide(1)"
        hidden
        aria-label="Next image"
      >
        <ion-icon name="chevron-forward-outline" />
      </Clickable>
      <div className="modal-content-container">
        <Clickable as="div" className="close" code="closeModal()">
          <ion-icon name="close-circle" />
        </Clickable>
        <img className="modal-content" id="modalImage" alt="" />
        <video
          className="player"
          style={{ display: "none" }}
          id="modalVideo"
          autoPlay
          muted
          playsInline
        />
        <div id="caption" />
        <div id="imageModalGalleryCounter" className="image-modal-gallery-counter" hidden />
        <aside className="modal-story" id="modalStory" hidden>
          <p className="modal-story__eyebrow">{t("Built_Apps_Eyebrow")}</p>
          <h3 id="modalStoryTitle" />
          <p id="modalStoryDescription" />
          <div className="modal-story__stack" id="modalStoryStack" hidden />
          <div className="modal-story__actions">
            <a
              id="modalStoryDemo"
              className="modal-story__btn"
              target="_blank"
              rel="noopener noreferrer"
              hidden
            >
              <ion-icon name="open-outline" />
              <span>{t("KP_Action_Demo")}</span>
            </a>
            <a
              id="modalStoryRepo"
              className="modal-story__btn modal-story__btn--secondary"
              target="_blank"
              rel="noopener noreferrer"
              hidden
            >
              <ion-icon name="logo-github" />
              <span>{t("KP_Action_Repo")}</span>
            </a>
          </div>
        </aside>
        <div className="box-modal-container" style={{ display: "none" }}>
          <div id="customCarousel" className="carousel">
            <div className="carousel-indicators" id="carouselIndicators" />
            <div className="carousel-inner" id="carouselInner" />
            <Clickable className="carousel-control prev" code="moveSlide(-1)">
              ‹
            </Clickable>
            <Clickable className="carousel-control next" code="moveSlide(1)">
              ›
            </Clickable>
          </div>
          <div id="carouselDescription" className="carousel-description">
            <h3 id="descriptionTitle" />
            <p id="descriptionText" />
          </div>
        </div>
      </div>
      <div className="comment-section">
        <div className="comment-header">
          <span>
            {t("Modal_Comments_Label")} (<span id="commentCount">0</span>)
          </span>
          <div className="comment-header__actions">
            <button
              type="button"
              className="comment-header-edit-btn"
              id="commentHeaderEditBtn"
              aria-label={t("Modal_Edit_Profile_Aria")}
              title={t("Modal_Edit_Profile_Aria")}
            >
              <ion-icon name="pencil-outline" />
            </button>
            <Clickable
              type="button"
              className="comment-panel-toggle"
              id="commentPanelToggle"
              aria-expanded="false"
              hidden
              code="toggleCommentPanel(event)"
            >
              <span className="comment-panel-toggle__label">Expand</span>
              <ion-icon name="chevron-up-outline" />
            </Clickable>
          </div>
        </div>
        <div className="comment-list" />

        <div className="comment-input">
          <div className="comment-input-avatar">
            <img id="commenterAvatar" src={DEFAULT_AVATAR_URL} alt="Your profile picture" />
            <button
              type="button"
              className="commenter-edit-btn"
              id="commenterEditBtn"
              aria-label={t("Modal_Edit_Profile_Aria")}
              title={t("Modal_Edit_Profile_Aria")}
            >
              <ion-icon name="pencil-outline" />
            </button>
          </div>
          <div className="comment-input-field">
            <input
              type="text"
              id="commentBox"
              placeholder={t("Modal_Comment_Placeholder")}
              suppressHydrationWarning
            />
            <button
              type="button"
              className="comment-mic-btn"
              id="commentMicToggle"
              aria-label={t("Modal_Insert_Voice")}
              aria-pressed="false"
            >
              <ion-icon name="mic-outline" />
            </button>
            <button
              type="button"
              className="comment-emoji-btn"
              id="commentEmojiToggle"
              aria-label={t("Modal_Insert_Emoji")}
              aria-expanded="false"
            >
              <ion-icon name="happy-outline" />
            </button>
            <div className="comment-emoji-picker" id="commentEmojiPicker" hidden>
              {["😀", "😂", "😍", "😎", "🥹", "🔥", "✨", "👏", "❤️", "👍", "🙏", "🎉"].map(
                (emoji) => (
                  <Clickable
                    key={emoji}
                    type="button"
                    code={`insertCommentEmoji(${JSON.stringify(emoji)})`}
                  >
                    {emoji}
                  </Clickable>
                ),
              )}
            </div>
          </div>
          <Clickable className="send-btn" code="submitComment()">
            {t("Modal_Send")}
          </Clickable>
        </div>
      </div>
    </div>
  );
}

export function NameEditModal({ t }: { t: Translate }) {
  return (
    <div
      id="nameEditModal"
      className="name-edit-modal"
      aria-hidden="true"
      suppressHydrationWarning
    >
      <div className="name-edit-modal__backdrop" data-name-edit-close />
      <div
        className="name-edit-modal__dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="nameEditModalTitle"
      >
        <div className="name-edit-modal__header">
          <h3 id="nameEditModalTitle">{t("Modal_Edit_Profile_Title")}</h3>
          <button
            type="button"
            className="name-edit-modal__close"
            data-name-edit-close
            aria-label="Close"
          >
            <ion-icon name="close-outline" />
          </button>
        </div>
        <div className="name-edit-modal__body">
          <div className="name-edit-modal__section">
            <p className="name-edit-modal__section-title">{t("Modal_Avatar_Label")}</p>
            <div className="avatar-editor">
              <img
                id="avatarPreview"
                className="avatar-editor__preview"
                src={DEFAULT_AVATAR_URL}
                alt={t("Modal_Avatar_Label")}
              />
              <div className="avatar-editor__actions">
                <label
                  className="name-edit-modal__btn name-edit-modal__btn--secondary"
                  data-loading-text="Uploading..."
                >
                  <span className="btn-label">{t("Modal_Avatar_Upload")}</span>
                  <input
                    type="file"
                    id="avatarUploadInput"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    hidden
                  />
                </label>
                <button
                  type="button"
                  className="name-edit-modal__btn name-edit-modal__btn--secondary"
                  id="avatarRemoveBtn"
                  data-loading-text="Removing..."
                >
                  <span className="btn-label">{t("Modal_Avatar_Remove")}</span>
                </button>
              </div>
            </div>
            <p className="name-edit-modal__hint" id="avatarEditHint" />
            <div className="avatar-presets" id="avatarPresets">
              {PRESET_AVATARS.map((avatar_url) => (
                <button
                  key={avatar_url}
                  type="button"
                  className="avatar-presets__item"
                  data-avatar-url={avatar_url}
                  aria-label={t("Modal_Avatar_Label")}
                >
                  <img src={avatar_url} alt={t("Modal_Avatar_Label")} />
                </button>
              ))}
            </div>
            <p className="name-edit-modal__error" id="avatarError" hidden />
          </div>

          <div className="name-edit-modal__section">
            <p className="name-edit-modal__section-title">{t("Modal_Edit_Name_Title")}</p>
            <div className="name-edit-row">
              <input
                type="text"
                id="nameEditInput"
                maxLength={30}
                placeholder={t("Modal_Edit_Name_Placeholder")}
                autoComplete="off"
              />
              <button
                type="button"
                className="name-edit-modal__btn name-edit-modal__btn--save"
                id="nameEditSaveBtn"
                data-loading-text=""
              >
                <span className="btn-label">{t("Modal_Edit_Name_Save")}</span>
              </button>
            </div>
            <p className="name-edit-modal__hint" id="nameEditHint" />
            <p className="name-edit-modal__error" id="nameEditError" hidden />
          </div>

          <div className="name-edit-modal__section name-edit-modal__section--danger">
            <p className="name-edit-modal__section-title">{t("Modal_Danger_Zone")}</p>
            <button
              type="button"
              className="name-edit-modal__btn name-edit-modal__btn--danger"
              id="deleteAllCommentsBtn"
              data-loading-text="Deleting..."
            >
              <span className="btn-label">{t("Modal_Delete_All_Comments")}</span>
            </button>
          </div>
        </div>
        <div className="name-edit-modal__footer">
          <button
            type="button"
            className="name-edit-modal__btn name-edit-modal__btn--cancel"
            data-name-edit-close
          >
            {t("Modal_Cancel")}
          </button>
        </div>
      </div>
    </div>
  );
}

export function ConfirmModal() {
  return (
    <div id="confirmModal" className="confirm-modal" aria-hidden="true">
      <div className="confirm-modal__backdrop" data-confirm-close />
      <div
        className="confirm-modal__dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirmModalTitle"
      >
        <div className="confirm-modal__header">
          <h3 id="confirmModalTitle">Confirm</h3>
          <button
            type="button"
            className="confirm-modal__close"
            data-confirm-close
            aria-label="Close"
          >
            <ion-icon name="close-outline" />
          </button>
        </div>
        <div className="confirm-modal__body" id="confirmModalBody">
          Are you sure?
        </div>
        <div className="confirm-modal__footer">
          <button
            type="button"
            className="confirm-modal__btn confirm-modal__btn--cancel"
            data-confirm-close
          >
            Cancel
          </button>
          <button
            type="button"
            className="confirm-modal__btn confirm-modal__btn--confirm"
            id="confirmModalConfirmBtn"
          >
            Confirm
          </button>
        </div>
      </div>
    </div>
  );
}

export function Chatbox({ t }: { t: Translate }) {
  return (
    <div className="chatbox-container">
      <Clickable as="div" className="chatbox-icon" code="toggleChatbox()">
        <button
          type="button"
          className="chatbox-launch-btn"
          aria-label={t("chat_icon_alt")}
        >
          <ion-icon
            className="chatbox-launch-icon"
            name="chatbubbles-outline"
            aria-hidden="true"
          />
        </button>
      </Clickable>
      <div id="chatboxModal" className="chatbox-modal" suppressHydrationWarning>
        <TripleLoading />
        <div className="chatbox-header" suppressHydrationWarning>
          <div className="chatbox-header-meta">
            <span className="chatbox-avatar" aria-hidden="true">
              <img
                src={PROFILE_IMAGE}
                alt=""
                className="chatbox-avatar__img"
                loading="lazy"
                decoding="async"
              />
            </span>
            <div className="chatbox-header-text">
              <span className="chatbox-title">{t("chat_title")}</span>
              <span className="chatbox-status">
                <span className="chatbox-status-dot" aria-hidden="true" />
                {t("chat_status_online")}
              </span>
            </div>
          </div>
          <div className="chatbox-header-actions">
            <Clickable
              className="chatbox-mute-toggle"
              id="chatMuteToggle"
              type="button"
              code="toggleChatMute()"
              aria-label={t("chat_mute_aria")}
              aria-pressed="false"
            >
              <ion-icon name="volume-high-outline" />
            </Clickable>
            <Clickable
              className="chatbox-maximize-toggle"
              id="chatMaximizeToggle"
              type="button"
              code="toggleChatMaximize()"
              aria-label={t("chat_maximize_aria")}
              aria-pressed="false"
            >
              <ion-icon name="expand-outline" />
            </Clickable>
            <Clickable
              className="chatbox-close"
              type="button"
              code="toggleChatbox()"
              aria-label={t("chat_close_aria")}
            >
              ×
            </Clickable>
          </div>
        </div>
        <div className="chatbox-body" suppressHydrationWarning>
          <div className="chatbox-help-card">
            <p className="chatbox-help">{t("chat_help_message")}</p>
          </div>
          <div id="chatMessages" className="chat-messages" />
          <div id="chatOptionsPanel" className="chat-options-panel">
            <Clickable
              id="chatOptionsToggle"
              className="chat-options-toggle"
              type="button"
              code="toggleChatOptions()"
              aria-controls="chatOptions"
              aria-expanded="true"
            >
              <span className="chat-options-toggle__label">{t("chat_quick_questions")}</span>
              <span id="chatOptionsCount" className="chat-options-toggle__count">
                0
              </span>
              <ion-icon className="chat-options-toggle__icon" name="chevron-down-outline" />
            </Clickable>
            <div className="chat-options grid" id="chatOptions" />
          </div>
        </div>
        <div className="chatbox-footer">
          <div className="chatbox-composer">
            <div className="chatbox-composer-input">
              <Clickable
                as="input"
                id="chatInput"
                className="chatbox-input"
                type="text"
                placeholder={t("chat_input_placeholder")}
                event="keydown"
                code="handleChatInputKeydown(event)"
                autoComplete="off"
              />
              <button
                type="button"
                className="chatbox-mic-btn"
                id="chatMicToggle"
                aria-label={t("chat_mic_aria")}
                aria-pressed="false"
              >
                <ion-icon name="mic-outline" />
              </button>
              <button
                type="button"
                className="chatbox-emoji-btn"
                id="chatEmojiToggle"
                aria-label={t("Modal_Insert_Emoji")}
                aria-expanded="false"
              >
                <ion-icon name="happy-outline" />
              </button>
              <div className="chatbox-emoji-picker" id="chatEmojiPicker" hidden>
                {["😀", "😂", "😍", "😎", "🥹", "🔥", "✨", "👏", "❤️", "👍", "🙏", "🎉"].map(
                  (emoji) => (
                    <Clickable
                      key={emoji}
                      type="button"
                      code={`insertChatEmoji(${JSON.stringify(emoji)})`}
                    >
                      {emoji}
                    </Clickable>
                  ),
                )}
              </div>
            </div>
            <Clickable
              id="sendChat"
              className="chatbox-send"
              type="button"
              code="sendMessage()"
              aria-busy="false"
            >
              <ion-icon name="paper-plane-outline" aria-hidden="true" />
              <span>{t("chat_send_button")}</span>
              <span className="chatbox-send__loader" aria-hidden="true">
                <span className="chatbox-send__dot" />
                <span className="chatbox-send__dot" />
                <span className="chatbox-send__dot" />
              </span>
            </Clickable>
            <Clickable
              id="stopChat"
              className="chatbox-stop"
              type="button"
              code="stopChatResponse()"
              aria-label="Stop response"
              hidden
            >
              <ion-icon name="stop-circle-outline" aria-hidden="true" />
              <span>Stop</span>
            </Clickable>
          </div>
          <Clickable
            id="clearChat"
            code="clearChat()"
            style={{ display: "none" }}
            suppressHydrationWarning
          >
            {t("chat_clear_button")}
          </Clickable>
        </div>
      </div>
    </div>
  );
}
