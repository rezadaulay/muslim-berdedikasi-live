// Sampel fiktif untuk meninjau panjang kutipan dan kondisi tanpa nama.
const examples = [
  {
    text: "Satu kalimat dari kajian tadi masih saya ingat. Saya ingin mempraktikkannya di rumah bersama keluarga.",
    name: "Nisa",
    submittedAt: "2026-12-27T11:18:00+07:00",
  },
  {
    text: "Saya datang sendiri. Waktu antre makan, kami mulai mengobrol dan akhirnya duduk bareng sampai sesi berikutnya.",
    name: "",
    submittedAt: "2026-12-27T10:43:00+07:00",
  },
  {
    text: "Anak saya sibuk bertanya sepanjang jalan pulang. Ia ingin tahu kenapa orang-orang yang baru bertemu bisa saling membantu selama acara. Besoknya, ia mengajak saya kembali dan bilang ingin ikut menyapa orang yang duduk di sebelah kami. Dia juga bilang ingin mengajak sepupunya ke acara tahun depan.",
    name: "Rani",
    submittedAt: "2026-12-27T11:04:00+07:00",
  },
];

const interval = 12_000;
const queue = examples.sort((first, second) => Date.parse(second.submittedAt) - Date.parse(first.submittedAt));
const eventOnly = new URLSearchParams(location.search).get("mode") === "acara";
const testimony = document.querySelector("#testimony");
const card = document.querySelector("#testimony-card");
const idle = document.querySelector("#idle");
const quote = document.querySelector("#quote");
const nickname = document.querySelector("#nickname");
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
let timer;

function showQuote(index, animate = false) {
  const example = queue[index];
  const length = example.text.length;
  quote.dataset.length = length > 185 ? "long" : length > 100 ? "medium" : "short";
  quote.textContent = `“${example.text}”`;
  nickname.textContent = example.name;
  nickname.hidden = !example.name;

  if (animate && !reduceMotion.matches) {
    card.animate(
      [{ transform: "translateY(-.9cqw)" }, { transform: "translateY(0)" }],
      { duration: 230, easing: "cubic-bezier(.2, .7, .25, 1)" },
    );
  }
}

function updateDisplay() {
  clearInterval(timer);
  const showEvent = eventOnly || !navigator.onLine;
  if (!showEvent) {
    let index = 0;
    showQuote(index);
    timer = setInterval(() => {
      index = (index + 1) % queue.length;
      showQuote(index, true);
    }, interval);
  }
  testimony.hidden = showEvent;
  idle.hidden = !showEvent;
}

window.addEventListener("offline", updateDisplay);
window.addEventListener("online", updateDisplay);
updateDisplay();
