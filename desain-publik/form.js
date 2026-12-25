const form = document.querySelector("#feedback");
const fields = document.querySelector("#fields");
const impression = document.querySelector("#impression");
const consent = document.querySelector("#consent");
const counter = document.querySelector("#count");
const impressionError = document.querySelector("#impression-error");
const consentError = document.querySelector("#consent-error");
const open = document.querySelector("#open");
const sent = document.querySelector("#sent");
const closed = document.querySelector("#closed");
const characterLimit = 300;
const segmenter = Intl.Segmenter && new Intl.Segmenter("id", { granularity: "grapheme" });

function characterCount() {
  const text = impression.value;
  return Array.from(segmenter ? segmenter.segment(text) : text).length;
}

function showError(input, message, text) {
  message.textContent = text;
  message.hidden = !text;
  if (text) input.setAttribute("aria-invalid", "true");
  else input.removeAttribute("aria-invalid");
}

function validateImpression() {
  if (!impression.value.trim()) return "Tulis kesanmu terlebih dahulu.";
  if (characterCount() > characterLimit) return "Persingkat kesanmu hingga maksimal 300 karakter.";
  return "";
}

impression.addEventListener("input", () => {
  const count = characterCount();
  counter.textContent = `${count} / ${characterLimit}`;
  counter.dataset.limit = count > characterLimit ? "over" : "within";

  if (count > characterLimit || impression.hasAttribute("aria-invalid")) {
    showError(impression, impressionError, validateImpression());
  }
});

consent.addEventListener("change", () => {
  if (consent.checked) showError(consent, consentError, "");
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const invalidImpression = validateImpression();
  const invalidConsent = consent.checked ? "" : "Centang persetujuan tayang untuk mengirim kesanmu.";

  showError(impression, impressionError, invalidImpression);
  showError(consent, consentError, invalidConsent);

  if (invalidImpression || invalidConsent) {
    (invalidImpression ? impression : consent).focus();
    return;
  }

  form.reset();
  open.hidden = true;
  sent.hidden = false;
  sent.focus();
});

if (new URLSearchParams(location.search).get("status") === "tutup") {
  open.hidden = true;
  closed.hidden = false;
  document.title = "Formulir ditutup — Muslim Berdedikasi 9";
} else {
  fields.disabled = false;
}
