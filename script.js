"use strict";

const form = document.getElementById("fetch-form");
const input = document.getElementById("breed-input");
const errorEl = document.getElementById("breed-error");
const stage = document.getElementById("stage");
const breedTag = document.getElementById("breed-tag");
const submitBtn = document.getElementById("fetch-btn");

const REQUEST_TIMEOUT_MS = 8000;

// --- Security: sanitize any text before it touches state / the DOM ---
function sanitizeText(raw) {
  return String(raw)
    .replace(/[<>&"'`]/g, (ch) => ({
      "<": "&lt;",
      ">": "&gt;",
      "&": "&amp;",
      '"': "&quot;",
      "'": "&#39;",
      "`": "&#96;"
    }[ch]))
    .trim();
}

function setFieldError(message) {
  errorEl.textContent = message;
  input.setAttribute("aria-invalid", message ? "true" : "false");
}

function renderMessage(title, body, { showRetry = false, lastBreed = "" } = {}) {
  stage.innerHTML = "";
  const wrap = document.createElement("div");
  wrap.className = "state-text";

  const strong = document.createElement("strong");
  strong.textContent = title;
  wrap.appendChild(strong);

  const p = document.createElement("p");
  p.style.margin = "0";
  p.textContent = body;
  wrap.appendChild(p);

  if (showRetry) {
    const retryBtn = document.createElement("button");
    retryBtn.type = "button";
    retryBtn.className = "retry-btn";
    retryBtn.textContent = "Retry";
    retryBtn.addEventListener("click", () => fetchBreedImage(lastBreed));
    wrap.appendChild(retryBtn);
  }

  stage.appendChild(wrap);
}

function renderLoading() {
  stage.innerHTML = "";
  const wrap = document.createElement("div");
  wrap.style.textAlign = "center";

  const spinner = document.createElement("div");
  spinner.className = "spinner";
  spinner.setAttribute("role", "status");
  spinner.setAttribute("aria-label", "Loading dog photo");

  const label = document.createElement("p");
  label.className = "state-text";
  label.style.padding = "12px 0 0 0";
  label.textContent = "Fetching photo…";

  wrap.appendChild(spinner);
  wrap.appendChild(label);
  stage.appendChild(wrap);
}

function renderImage(url, breed) {
  stage.innerHTML = "";
  const img = document.createElement("img");
  img.src = url;
  img.alt = 'A photo of a ${breed}';
  stage.appendChild(img);
  breedTag.textContent = breed ? 'Showing: ${breed}' : "";
}

function logAnalytics() {
  // Non-blocking simulated telemetry ping
  console.log("[Analytics] User interacted with Dog API Fetcher");
}

async function fetchBreedImage(rawBreed) {
  const breed = sanitizeText(rawBreed).toLowerCase();

  // --- Invalid input handling ---
  if (!breed) {
    setFieldError("Please enter a breed name before fetching.");
    input.focus();
    return;
  }
  if (!/^[a-z\s-]+$/i.test(breed)) {
    setFieldError("Breed name can only contain letters, spaces, and hyphens.");
    input.focus();
    return;
  }
  setFieldError("");

  const apiBreed = breed.trim().split(/\s+/).join("/"); // supports sub-breeds like "australian shepherd"
  submitBtn.disabled = true;
  renderLoading();

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(
      `https://dog.ceo/api/breed/${encodeURIComponent(apiBreed)}/images/random`,
      { signal: controller.signal }
    );

    if (!response.ok) {
      if (response.status === 404) {
        renderMessage(
          "No data found",
          `We couldn't find a breed called "${breed}". Try labrador, poodle, or beagle.`
        );
      } else {
        renderMessage(
          "Something went wrong",
          "The dog photo service returned an error. Please try again.",
          { showRetry: true, lastBreed: rawBreed }
        );
      }
      return;
    }

    const data = await response.json();

    if (data.status !== "success" || !data.message) {
      renderMessage(
        "No data found",
        `We couldn't find a breed called "${breed}". Try labrador, poodle, or beagle.`
      );
      return;
    }

    renderImage(data.message, breed);
    logAnalytics();
  } catch (err) {
    if (err.name === "AbortError") {
      renderMessage(
        "Connection is slow",
        "The request timed out. Check your connection and try again.",
        { showRetry: true, lastBreed: rawBreed }
      );
    } else {
      renderMessage(
        "Connection problem",
        "We couldn't reach the dog photo service. Please check your connection and try again.",
        { showRetry: true, lastBreed: rawBreed }
      );
    }
  } finally {
    clearTimeout(timeoutId);
    submitBtn.disabled = false;
  }
}

form.addEventListener("submit", (e) => {
  e.preventDefault();
  fetchBreedImage(input.value);
});

input.addEventListener("input", () => {
  if (errorEl.textContent) setFieldError("");
});