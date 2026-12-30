const THEME_KEY = "squarelynick-theme";

function currentTheme() {
  return document.documentElement.getAttribute("data-theme") === "orange" ? "orange" : "default";
}

function applyTheme(theme) {
  const next = theme === "orange" ? "orange" : "default";
  if (next === "orange") document.documentElement.setAttribute("data-theme", "orange");
  else document.documentElement.removeAttribute("data-theme");
  try {
    localStorage.setItem(THEME_KEY, next);
  } catch (err) {
    /* Ignore storage errors in private browsing. */
  }
  document.querySelectorAll("[data-theme-choice]").forEach((btn) => {
    btn.setAttribute("aria-pressed", btn.dataset.themeChoice === next ? "true" : "false");
  });
}

function initThemePicker() {
  applyTheme(currentTheme());
  document.querySelectorAll("[data-theme-choice]").forEach((btn) => {
    btn.addEventListener("click", () => applyTheme(btn.dataset.themeChoice));
  });
}

initThemePicker();
