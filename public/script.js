const form = document.getElementById("summaryForm");
const inputText = document.getElementById("inputText");
const summaryLength = document.getElementById("summaryLength");
const summaryFocus = document.getElementById("summaryFocus");
const maxPoints = document.getElementById("maxPoints");
const submitButton = document.getElementById("submitButton");
const statusMessage = document.getElementById("statusMessage");
const jsonOutput = document.getElementById("jsonOutput");
const resultCard = document.getElementById("resultCard");
const summaryText = document.getElementById("summaryText");
const wordCount = document.getElementById("wordCount");
const keyPointCount = document.getElementById("keyPointCount");
const sentimentValue = document.getElementById("sentimentValue");
const toneValue = document.getElementById("toneValue");
const keyPointsList = document.getElementById("keyPointsList");
const actionItemsList = document.getElementById("actionItemsList");
const risksList = document.getElementById("risksList");
const charCounter = document.getElementById("charCounter");
const downloadButton = document.getElementById("downloadButton");
const themeToggle = document.getElementById("themeToggle");
const fileInput = document.getElementById("fileInput");
const fileName = document.getElementById("fileName");
const clearButton = document.getElementById("clearButton");

let latestResult = null;

function updateCharCounter() {
  charCounter.textContent = `${inputText.value.length} characters`;
}

function renderResult(data) {
  latestResult = data;
  resultCard.classList.remove("hidden");
  summaryText.textContent = data.summary;
  wordCount.textContent = String(data.word_count);
  keyPointCount.textContent = String(data.key_points.length);
  sentimentValue.textContent = data.sentiment || "n/a";
  toneValue.textContent = data.tone || "n/a";
  keyPointsList.innerHTML = "";
  actionItemsList.innerHTML = "";
  risksList.innerHTML = "";

  data.key_points.forEach((point) => {
    const item = document.createElement("li");
    item.textContent = point;
    keyPointsList.appendChild(item);
  });

  (data.action_items || []).forEach((point) => {
    const item = document.createElement("li");
    item.textContent = point;
    actionItemsList.appendChild(item);
  });

  (data.risks || []).forEach((point) => {
    const item = document.createElement("li");
    item.textContent = point;
    risksList.appendChild(item);
  });

  jsonOutput.textContent = JSON.stringify(data, null, 2);
  downloadButton.disabled = false;
}

function setStatus(message, isError = false) {
  statusMessage.textContent = message;
  statusMessage.style.color = isError ? "#b42318" : "";
}

function applyTheme(theme) {
  document.body.classList.toggle("dark", theme === "dark");
  localStorage.setItem("theme", theme);
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  submitButton.disabled = true;
  downloadButton.disabled = true;
  setStatus("Generating summary...");

  try {
    const response = await fetch("/api/summarize", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        text: inputText.value,
        length: summaryLength.value,
        focus: summaryFocus.value,
        max_points: Number(maxPoints.value)
      })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || data.detail || "Unable to summarize the input.");
    }

    renderResult(data);
    setStatus("Summary generated successfully.");
  } catch (error) {
    resultCard.classList.add("hidden");
    jsonOutput.textContent = JSON.stringify(
      {
        error: error.message
      },
      null,
      2
    );
    latestResult = null;
    setStatus(error.message, true);
  } finally {
    submitButton.disabled = false;
  }
});

downloadButton.addEventListener("click", () => {
  if (!latestResult) {
    return;
  }

  const blob = new Blob([JSON.stringify(latestResult, null, 2)], {
    type: "application/json"
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "summary-output.json";
  link.click();
  URL.revokeObjectURL(url);
});

themeToggle.addEventListener("click", () => {
  const nextTheme = document.body.classList.contains("dark") ? "light" : "dark";
  applyTheme(nextTheme);
});

inputText.addEventListener("input", updateCharCounter);
clearButton.addEventListener("click", () => {
  inputText.value = "";
  updateCharCounter();
  fileName.textContent = "No file selected";
  fileInput.value = "";
});

fileInput.addEventListener("change", async (event) => {
  const file = event.target.files?.[0];
  if (!file) {
    fileName.textContent = "No file selected";
    return;
  }
  fileName.textContent = file.name;
  const text = await file.text();
  inputText.value = text;
  updateCharCounter();
});

updateCharCounter();
applyTheme(localStorage.getItem("theme") || "light");
