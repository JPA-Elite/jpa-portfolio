export {};

declare global {
  interface Window {
    __copiedShareText?: string;
    __copiedMusicLink?: string;
    __openedMusicUrls?: string[];
  }

  interface HTMLMediaElement {
    __mockPaused?: boolean;
    __mockDuration?: number;
    __mockCurrentTime?: number;
  }
}
