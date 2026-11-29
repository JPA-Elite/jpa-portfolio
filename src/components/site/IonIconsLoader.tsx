const ESM_SRC = "https://unpkg.com/ionicons@5.5.2/dist/ionicons/ionicons.esm.js";
const NOMODULE_SRC = "https://unpkg.com/ionicons@5.5.2/dist/ionicons/ionicons.js";

export function IonIconsLoader() {
  return (
    <>
      <script type="module" src={ESM_SRC} />
      <script noModule src={NOMODULE_SRC} />
    </>
  );
}
