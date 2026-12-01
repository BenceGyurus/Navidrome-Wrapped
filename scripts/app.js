// Main Application Controller
class NavidromeWrappedApp {
  constructor() {
    this.currentView = "login";
    this.stats = null;
    this.isDemo = false;
    this.wrappedDisplay = null;
    this.demoTimer = null;
    this.setupEventListeners();
  }

  setupEventListeners() {
    const loginForm = document.getElementById("loginForm");
    if (loginForm) {
      loginForm.addEventListener("submit", (e) => {
        e.preventDefault();
        this.generateWrapped();
      });
    } else {
      document
        .getElementById("generateBtn")
        .addEventListener("click", () => this.generateWrapped());
    }

    document
      .getElementById("demoBtn")
      .addEventListener("click", () => this.generateDemoWrapped());

    document
      .getElementById("viewWrappedBtn")
      .addEventListener("click", () => this.showWrapped());

    document
      .getElementById("retryBtn")
      .addEventListener("click", () => this.showLogin());
  }

  generateDemoWrapped() {
    if (this.demoTimer) {
      clearInterval(this.demoTimer);
      this.demoTimer = null;
    }

    this.isDemo = true;
    this.setLoadingState(true);
    this.hideSections();

    let progress = 0;
    this.demoTimer = setInterval(() => {
      progress += 10;
      if (progress <= 100) {
        this.updateProgress(
          progress,
          "Building demo recap...",
          "Using sample music library"
        );
      } else {
        clearInterval(this.demoTimer);
        this.demoTimer = null;
        this.stats = window.createDemoData();
        setTimeout(() => {
          this.setLoadingState(false);
          this.showResults();
        }, 250);
      }
    }, 60);
  }

  validateInputs(serverUrl, username, password) {
    if (!serverUrl || !username || !password) {
      this.showError(
        "Missing Information",
        "Please enter your server URL, username, and password."
      );
      return false;
    }

    try {
      const parsed = new URL(serverUrl);
      if (
        (parsed.protocol !== "http:" && parsed.protocol !== "https:") ||
        !parsed.hostname
      ) {
        throw new Error("Invalid protocol");
      }
    } catch {
      this.showError(
        "Invalid URL",
        "Enter a valid http:// or https:// server address."
      );
      return false;
    }

    return true;
  }

  setLoadingState(loading) {
    const generateBtn = document.getElementById("generateBtn");
    const demoBtn = document.getElementById("demoBtn");
    const btnText = generateBtn.querySelector(".btn-text");
    const btnLoading = generateBtn.querySelector(".btn-loading");

    generateBtn.disabled = loading;
    if (demoBtn) demoBtn.disabled = loading;
    btnText.style.display = loading ? "none" : "inline";
    btnLoading.style.display = loading ? "block" : "none";
  }

  updateProgress(percent, message, details) {
    const clamped = Math.max(0, Math.min(100, Math.round(Number(percent) || 0)));
    document.getElementById("progressFill").style.width = `${clamped}%`;
    document.getElementById("progressPercent").textContent = `${clamped}%`;
    document.getElementById("progressMessage").textContent = message;
    document.getElementById("progressDetails").textContent = details || "";
  }

  hideSections() {
    document.getElementById("resultsSection").style.display = "none";
    document.getElementById("errorSection").style.display = "none";
  }

  async generateWrapped() {
    const serverUrl = document.getElementById("serverUrl").value.trim();
    const username = document.getElementById("username").value.trim();
    const password = document.getElementById("password").value;

    if (!this.validateInputs(serverUrl, username, password)) {
      return;
    }

    this.setLoadingState(true);
    this.hideSections();

    try {
      const api = new ClientSideND(serverUrl, username, password);

      this.updateProgress(5, "Testing connection...", "Pinging Navidrome server");
      const pong = await api._req("ping");
      if (!pong) {
        throw new Error(
          "Cannot reach server or authenticate. Check your URL and credentials."
        );
      }

      this.isDemo = false;
      this.stats = await api.stats((percent, message, _step, details) => {
        this.updateProgress(percent, message, details);
      });

      if (!this.stats || !this.stats.totalSongs) {
        throw new Error("No music data found on your server.");
      }

      document.getElementById("password").value = "";
      this.showResults();
    } catch (error) {
      this.showError("Generation Failed", error.message);
    } finally {
      this.setLoadingState(false);
    }
  }

  showResults() {
    const username = this.stats.username || "Music Lover";
    const quickStats = document.getElementById("quickStats");
    quickStats.textContent = "";

    const userLine = document.createElement("p");
    userLine.appendChild(document.createTextNode("Generated for "));
    const strong = document.createElement("strong");
    strong.textContent = username;
    userLine.appendChild(strong);
    quickStats.appendChild(userLine);

    if (this.isDemo) {
      const demoLine = document.createElement("p");
      demoLine.className = "demo-note";
      demoLine.textContent = "Demo mode using sample library data.";
      quickStats.appendChild(demoLine);
    }

    document.getElementById("resultsSection").style.display = "block";
    if (!this.isDemo) {
      saveWrap(this.stats);
    } else {
      localStorage.removeItem("navidrome_wrapped");
    }
  }

  showWrapped() {
    const data = this.stats || (typeof cached !== "undefined" ? cached : null);
    if (!data) {
      this.showLogin();
      return;
    }

    document.getElementById("loginView").style.display = "none";
    document.getElementById("wrappedView").style.display = "block";
    this.currentView = "wrapped";

    if (this.wrappedDisplay) {
      this.wrappedDisplay.destroy();
      this.wrappedDisplay = null;
    }

    this.wrappedDisplay = new WrappedDisplay(data, () => this.showLogin());
  }

  showLogin() {
    if (this.wrappedDisplay) {
      this.wrappedDisplay.destroy();
      this.wrappedDisplay = null;
    }

    document.getElementById("wrappedView").style.display = "none";
    document.getElementById("loginView").style.display = "block";
    this.currentView = "login";
    this.stats = null;

    document.getElementById("serverUrl").value = "";
    document.getElementById("username").value = "";
    document.getElementById("password").value = "";
    this.hideSections();
  }

  showError(title, message) {
    document.getElementById("errorTitle").textContent = title;
    document.getElementById("errorMessage").textContent = message;
    document.getElementById("errorSection").style.display = "block";
  }
}

document.addEventListener("DOMContentLoaded", () => {
  window.navidromeApp = new NavidromeWrappedApp();
});
