const form = document.getElementById("analysisForm");
const output = document.getElementById("output");
const loading = document.getElementById("loading");


/* ✅ CLEAN OUTPUT FUNCTION */
function cleanOutput(text) {
  if (!text) return "—";
  return text
    .replace(/\n\s*\n\s*\n/g, "\n\n")   // remove triple blank lines
    .replace(/\n\s*\n/g, "\n\n")        // normalize double spacing
    .trim();
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();

  output.innerHTML = "";
  loading.classList.remove("hidden");

  const formData = new FormData(form);

  try {
    const res = await fetch("/analyze", {
      method: "POST",
      body: formData
    });

    if (!res.ok) throw new Error("Server error");

    const data = await res.json();

    // 🔥 IMPORTANT FIX
    const violations = data.violations || data.analysis || [];

    if (violations.length === 0) {
      output.innerHTML = `<p class="success">✅ No assumption violations found.</p>`;
      return;
    }

    output.innerHTML = violations.map((v, index) => `
      <div class="card">
        <h3>Violation ${index + 1}</h3>

        <p class="assumption"><strong>Assumption:</strong><br>${v.assumption}</p>

        <p class="classification ${v.classification.toLowerCase()}">
          <strong>Classification:</strong> ${v.classification}
        </p>

        <div class="section">
          <strong>Evidence</strong>
          <ul>
            <li><b>PRD:</b> ${v.evidence.prd || "—"}</li>
            <li><b>Code:</b> ${v.evidence.code || "—"}</li>
            <li><b>Meeting:</b> ${v.evidence.meeting || "—"}</li>
          </ul>
        </div>

        <div class="section">
          <strong>Risk</strong>
          <p>${v.risk}</p>
        </div>

        <div class="section">
          <strong>Suggested Fix</strong>
          <p>${v.suggested_fix}</p>
        </div>
      </div>
    `).join("");

  } catch (err) {
    output.innerHTML = `<p class="error">❌ Error connecting to backend.</p>`;
  } finally {
    loading.classList.add("hidden");
  }
});