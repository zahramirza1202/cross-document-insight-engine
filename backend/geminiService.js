require("dotenv").config();
const { GoogleGenerativeAI } = require("@google/generative-ai");

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

async function runGeminiAnalysis({ prdText, repoSummary, notesText }) {
  const model = genAI.getGenerativeModel({
    model: "gemini-3-flash-preview"
  });

  const prompt = `
You are a senior software architect conducting a STRICT design review.

You are given THREE inputs:

1. PRODUCT REQUIREMENTS DOCUMENT (PRD)
- Defines REQUIRED system behavior.
- All assumptions are CONTRACTUAL and MANDATORY.

2. SOURCE CODE (GROUND TRUTH)
- This is the COMPLETE backend source code.
- You MUST infer system behavior ONLY from this code.
- If a behavior is not clearly implemented in the code, it DOES NOT EXIST.
- You are NOT allowed to assume authentication, databases, or middleware
  unless explicitly visible in the source.

3. ENGINEERING MEETING NOTES
- Explain WHY deviations exist.
- They DO NOT override PRD requirements.

--------------------------------------
YOUR TASK
--------------------------------------
Extract assumptions stated or implied in the PRD and compare them against
the behavior inferred STRICTLY from the source code.

You MUST extract AT LEAST 3 assumptions from the PRD.

--------------------------------------
🚨 MANDATORY ASSUMPTION INJECTION (NON-NEGOTIABLE)
--------------------------------------

If the PRD mentions authentication or user-specific data access,
you MUST include the following assumption EXACTLY
as one of the extracted assumptions:

"Users must be authenticated and can only access their own todos."

This assumption MUST be classified using the rules below.
You are NOT allowed to omit, reword, or merge this assumption.

--------------------------------------
CLASSIFICATION RULES (STRICT)
--------------------------------------

For EACH assumption, choose EXACTLY ONE classification:

• MATCHED
→ Code clearly and fully satisfies the PRD requirement.

• INCORRECT
→ The system exposes routes, data access, or functionality
  WITHOUT enforcing constraints required by the PRD
  (including authentication, authorization, or user isolation).

• MISSING
→ The PRD requires the behavior,
  AND the system exposes NO related functionality at all.

--------------------------------------
🚨 SECURITY & AUTHENTICATION OVERRIDE (NON-NEGOTIABLE)
--------------------------------------

If the PRD requires authentication or user isolation
AND the code exposes public routes or shared data
WITHOUT authentication middleware,
THEN the assumption MUST be classified as:

❌ INCORRECT (NOT MISSING)

--------------------------------------
FOR EACH ASSUMPTION, PROVIDE:
--------------------------------------
- assumption
- classification
- evidence:
  • prd
  • code
  • meeting
- reasoning
- risk
- suggested_fix

--------------------------------------
OUTPUT FORMAT (STRICT JSON ONLY)
--------------------------------------
{
  "analysis": [
    {
      "assumption": "",
      "classification": "MATCHED | INCORRECT | MISSING",
      "evidence": {
        "prd": "",
        "code": "",
        "meeting": ""
      },
      "reasoning": "",
      "risk": "",
      "suggested_fix": ""
    }
  ]
}

--------------------------------------
DOCUMENTS
--------------------------------------

PRD:
${prdText}

SOURCE CODE (GROUND TRUTH):
${repoSummary}

You MUST infer system behavior ONLY from the source code above.
If a behavior is not clearly present in the code, it DOES NOT EXIST.

MEETING NOTES:
${notesText}
`;

  const result = await model.generateContent(prompt);

  const rawText = result.response.text();

  const cleanText = rawText
    .replace(/```json/g, "")
    .replace(/```/g, "")
    .trim();

    try {
        return JSON.parse(cleanText);
      } catch (err) {
        console.error("Gemini JSON parse failed");
        console.error(cleanText);
      
        return {
          analysis: [
            {
              assumption: "Gemini output parsing failed",
              classification: "ERROR",
              evidence: {
                prd: "",
                code: "",
                meeting: ""
              },
              reasoning: "Gemini returned non JSON output",
              risk: "Analysis unavailable",
              suggested_fix: "Check Gemini raw output logs"
            }
          ]
        };
      }
}

module.exports = { runGeminiAnalysis };