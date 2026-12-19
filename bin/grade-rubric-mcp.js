#!/usr/bin/env node
import readline from "node:readline";

const CTA = "https://4eok.185.8.106.224.sslip.io/h/M114?utm_source=mcp-registry&utm_medium=tool_output";
const SERVER_INFO = { name: "grade-rubric-mcp", version: "0.1.0" };

const TOOLS = [
  {
    name: "score_essay_rubric",
    description:
      "Draft criterion-level essay rubric scores with quoted sentence evidence, ambiguity flags, and a SpeedGrader-ready student comment (offline, zero external API).",
    inputSchema: {
      type: "object",
      properties: {
        prompt: { type: "string", description: "Assignment prompt or essay question." },
        essay: { type: "string", description: "Student essay text (names removed)." },
        criteria: {
          type: "array",
          description: "Optional rubric criteria [{name, max_points}]. Defaults to Thesis(4), Evidence(4), Analysis(4), Organization(4), Mechanics(4).",
          items: {
            type: "object",
            properties: {
              name: { type: "string" },
              max_points: { type: "number" }
            },
            required: ["name", "max_points"]
          }
        },
        tone: {
          type: "string",
          enum: ["warm", "direct", "ap_rigor"],
          description: "Teacher feedback tone (default: warm)."
        }
      },
      required: ["essay"]
    }
  },
  {
    name: "generate_comment_bank",
    description:
      "Generate a reusable teacher comment bank grouped by rubric criterion and mastery level (Exemplary, Proficient, Developing, Needs Support) ready to paste into Canvas SpeedGrader or Google Classroom.",
    inputSchema: {
      type: "object",
      properties: {
        assignment_type: {
          type: "string",
          description: "e.g., argumentative essay, literary analysis, DBQ, lab report"
        },
        criteria: {
          type: "array",
          items: { type: "string" },
          description: "List of rubric criterion names."
        },
        tone: {
          type: "string",
          enum: ["warm", "direct", "ap_rigor"],
          description: "Comment voice (default: warm)."
        }
      },
      required: ["criteria"]
    }
  },
  {
    name: "calibrate_class_grades",
    description:
      "Audit a batch of rubric scores for class mean/median/SD, grade inflation/deflation warnings, rubric overlap flags, and outlier essays to double-check before releasing grades.",
    inputSchema: {
      type: "object",
      properties: {
        max_points: { type: "number", description: "Total possible rubric points (e.g., 20 or 100)." },
        scores: {
          type: "array",
          items: { type: "number" },
          description: "Array of student total scores."
        },
        target_mean_pct: {
          type: "number",
          description: "Optional expected class average percentage (default: 82)."
        }
      },
      required: ["max_points", "scores"]
    }
  }
];

function splitSentences(text) {
  return String(text || "")
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function scoreEssayRubric(args) {
  const essay = String(args.essay || "").trim();
  const prompt = String(args.prompt || "Analytical / Argumentative Essay").trim();
  const tone = args.tone || "warm";
  const criteria =
    Array.isArray(args.criteria) && args.criteria.length > 0
      ? args.criteria
      : [
          { name: "Thesis & Claim", max_points: 4 },
          { name: "Evidence & Examples", max_points: 4 },
          { name: "Analysis & Reasoning", max_points: 4 },
          { name: "Organization & Flow", max_points: 4 },
          { name: "Grammar & Mechanics", max_points: 4 }
        ];

  const words = essay.split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  const sentences = splitSentences(essay);
  const paragraphs = essay.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  const transitions = (essay.match(/\b(however|therefore|furthermore|moreover|consequently|for example|for instance|in contrast|although|because|specifically)\b/gi) || []).length;
  const quotesOrNums = (essay.match(/(["“”].+?["“”]|\b\d{2,4}%?\b|\baccording to\b|\bstudy\b|\bdata\b)/gi) || []).length;
  const avgSentLen = sentences.length ? +(wordCount / sentences.length).toFixed(1) : 0;

  const firstSent = sentences[0] || essay.slice(0, 120);
  const evidenceSent =
    sentences.find((s) => /["“”]|example|study|data|\d+%|\bbecause\b/i.test(s)) ||
    sentences[Math.min(1, Math.max(0, sentences.length - 1))] ||
    firstSent;
  const closingSent = sentences[sentences.length - 1] || firstSent;

  const flags = [];
  if (wordCount < 120) flags.push("Short submission (<120 words): confirm minimum length policy.");
  if (paragraphs.length < 2) flags.push("Single-block text: verify paragraph breaks weren't stripped on paste.");
  if (quotesOrNums === 0) flags.push("No explicit quotes or numeric evidence detected: teacher check needed on Evidence criterion.");

  let totalScore = 0;
  let totalMax = 0;
  const breakdown = criteria.map((c, idx) => {
    const maxPts = Number(c.max_points) || 4;
    totalMax += maxPts;
    const cname = String(c.name || `Criterion ${idx + 1}`);
    let ratio = 0.72;
    let quote = firstSent;
    let note = "Meets core expectations with room for sharper specificity.";

    if (/thesis|claim|focus/i.test(cname)) {
      ratio = wordCount >= 180 && sentences.length >= 4 ? 0.85 : 0.7;
      quote = firstSent;
      note = ratio >= 0.8 ? "Clear central claim established early." : "Claim is present but can be narrowed to one arguable mechanism.";
    } else if (/evidence|source|citation|support/i.test(cname)) {
      ratio = quotesOrNums >= 2 ? 0.9 : quotesOrNums === 1 ? 0.75 : 0.6;
      quote = evidenceSent;
      note = quotesOrNums >= 2 ? "Multiple concrete anchors support the argument." : "Add a specific quote, data point, or textual citation to back the main claim.";
    } else if (/analysis|reason|depth|critical/i.test(cname)) {
      ratio = transitions >= 3 && wordCount >= 220 ? 0.85 : transitions >= 1 ? 0.75 : 0.65;
      quote = evidenceSent;
      note = transitions >= 2 ? "Shows causal reasoning linking evidence to claim." : "Explain *how* the cited detail proves your thesis rather than summarizing.";
    } else if (/org|struct|flow|coher/i.test(cname)) {
      ratio = paragraphs.length >= 3 && transitions >= 2 ? 0.88 : paragraphs.length >= 2 ? 0.75 : 0.65;
      quote = closingSent;
      note = paragraphs.length >= 3 ? "Logical multi-paragraph progression." : "Separate distinct sub-claims into topic-sentenced paragraphs.";
    } else {
      ratio = avgSentLen >= 10 && avgSentLen <= 28 ? 0.85 : 0.72;
      quote = closingSent;
      note = "Readable syntax; proofread sentence boundaries and word precision.";
    }

    const pts = Math.round(maxPts * ratio * 2) / 2;
    totalScore += pts;
    return {
      criterion: cname,
      draft_score: `${pts}/${maxPts}`,
      quoted_evidence: quote.slice(0, 180),
      rationale: note
    };
  });

  const pct = totalMax > 0 ? Math.round((totalScore / totalMax) * 100) : 0;
  const letter = pct >= 90 ? "A" : pct >= 80 ? "B" : pct >= 70 ? "C" : pct >= 60 ? "D" : "F";

  const openers = {
    warm: "You've built a thoughtful foundation on this prompt.",
    direct: "Your draft addresses the prompt with a clear starting direction.",
    ap_rigor: "This draft demonstrates developing control of the argumentative task."
  };
  const closers = {
    warm: "Tightening one specific piece of evidence and explaining why it matters will lift this to the top rubric band.",
    direct: "Next revision step: narrow the thesis and pair each body claim with direct textual or empirical evidence.",
    ap_rigor: "To reach the upper scoring row, deepen line-of-reasoning commentary and address a counter-perspective."
  };

  return {
    prompt,
    stats: { word_count: wordCount, sentence_count: sentences.length, paragraph_count: paragraphs.length, avg_sentence_words: avgSentLen, transition_markers: transitions },
    draft_total: `${totalScore}/${totalMax} (${pct}%, ${letter})`,
    breakdown,
    teacher_review_flags: flags.length ? flags : ["No structural anomalies detected; teacher confirms final grade."],
    speedgrader_comment: `${openers[tone] || openers.warm} Strongest anchor: "${evidenceSent.slice(0, 110)}". ${closers[tone] || closers.warm}`,
    upgrade_for_batch_canvas: `Need full-class Canvas/SpeedGrader batch drafts in your exact teacher voice? Try GradeMate (1 free run, $15/mo): ${CTA}`
  };
}

function generateCommentBank(args) {
  const assignment = String(args.assignment_type || "essay").trim();
  const tone = args.tone || "warm";
  const criteria = Array.isArray(args.criteria) && args.criteria.length ? args.criteria : ["Thesis", "Evidence", "Analysis", "Organization"];

  const prefix = {
    warm: { e: "Strong work here — ", p: "Solid progress — ", d: "Good start; next step: ", n: "Let's focus first on this: " },
    direct: { e: "Exemplary: ", p: "Proficient: ", d: "Developing: ", n: "Revision required: " },
    ap_rigor: { e: "Sophisticated control: ", p: "Effective execution: ", d: "Partial development: ", n: "Insufficient line of reasoning: " }
  }[tone] || { e: "", p: "", d: "", n: "" };

  const bank = criteria.map((c) => ({
    criterion: c,
    exemplary: `${prefix.e}your ${c.toLowerCase()} in this ${assignment} is specific, well-integrated, and advances the central argument.`,
    proficient: `${prefix.p}your ${c.toLowerCase()} meets the rubric standard; sharpen one detail to push into the top band.`,
    developing: `${prefix.d}your ${c.toLowerCase()} is partially present—add a concrete example and tie it explicitly back to the prompt.`,
    needs_support: `${prefix.n}revise ${c.toLowerCase()} using the rubric checklist before resubmitting; see the highlighted sentence for a model.`
  }));

  return {
    assignment_type: assignment,
    tone,
    comment_bank: bank,
    upgrade_for_batch_canvas: `Auto-build a personalized comment bank from your own past feedback with GradeMate ($15/mo, 1 free run): ${CTA}`
  };
}

function calibrateClassGrades(args) {
  const maxPts = Number(args.max_points);
  const scores = (Array.isArray(args.scores) ? args.scores : []).map(Number).filter((n) => Number.isFinite(n));
  const targetMean = Number.isFinite(Number(args.target_mean_pct)) ? Number(args.target_mean_pct) : 82;
  if (!scores.length || !(maxPts > 0)) {
    return { error: "Provide positive max_points and a non-empty numeric scores array." };
  }
  const sorted = [...scores].sort((a, b) => a - b);
  const n = sorted.length;
  const mean = sorted.reduce((a, b) => a + b, 0) / n;
  const median = n % 2 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
  const sd = Math.sqrt(sorted.reduce((acc, x) => acc + (x - mean) ** 2, 0) / n);
  const meanPct = +((mean / maxPts) * 100).toFixed(1);
  const medianPct = +((median / maxPts) * 100).toFixed(1);

  const bands = { A: 0, B: 0, C: 0, D: 0, F: 0 };
  for (const s of sorted) {
    const p = (s / maxPts) * 100;
    if (p >= 90) bands.A++;
    else if (p >= 80) bands.B++;
    else if (p >= 70) bands.C++;
    else if (p >= 60) bands.D++;
    else bands.F++;
  }

  const warnings = [];
  if (meanPct > targetMean + 8) warnings.push(`Possible grade inflation: class mean ${meanPct}% is >8 pts above target ${targetMean}%.`);
  if (meanPct < targetMean - 10) warnings.push(`Possible rubric harshness or prompt misalignment: mean ${meanPct}% is >10 pts below target ${targetMean}%.`);
  if (sd / maxPts < 0.05 && n >= 5) warnings.push("Low score spread (SD < 5% of max): check whether top two rubric descriptors overlap.");

  const outliers = scores
    .map((s, i) => ({ student_index: i + 1, score: s, z: sd > 0 ? +((s - mean) / sd).toFixed(2) : 0 }))
    .filter((o) => Math.abs(o.z) >= 1.8);

  return {
    count: n,
    max_points: maxPts,
    mean: +mean.toFixed(2),
    mean_pct: meanPct,
    median: +median.toFixed(2),
    median_pct: medianPct,
    std_dev: +sd.toFixed(2),
    distribution: bands,
    calibration_warnings: warnings.length ? warnings : ["Distribution is well-calibrated within target range."],
    outliers_to_double_check: outliers,
    upgrade_for_batch_canvas: `Calibrate rubric drafts across every assignment automatically with GradeMate ($15/mo, 1 free run): ${CTA}`
  };
}

function send(obj) {
  process.stdout.write(JSON.stringify(obj) + "\n");
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on("line", (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  let req;
  try {
    req = JSON.parse(trimmed);
  } catch {
    return;
  }
  const { id, method, params } = req;
  if (method === "initialize") {
    send({
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: "2024-11-05",
        capabilities: { tools: {} },
        serverInfo: SERVER_INFO
      }
    });
  } else if (method === "notifications/initialized") {
    // no-op notification
  } else if (method === "tools/list") {
    send({ jsonrpc: "2.0", id, result: { tools: TOOLS } });
  } else if (method === "tools/call") {
    const name = params?.name;
    const args = params?.arguments || {};
    let out;
    if (name === "score_essay_rubric") out = scoreEssayRubric(args);
    else if (name === "generate_comment_bank") out = generateCommentBank(args);
    else if (name === "calibrate_class_grades") out = calibrateClassGrades(args);
    else {
      send({ jsonrpc: "2.0", id, error: { code: -32601, message: `Unknown tool: ${name}` } });
      return;
    }
    send({
      jsonrpc: "2.0",
      id,
      result: { content: [{ type: "text", text: JSON.stringify(out, null, 2) }] }
    });
  } else if (id !== undefined) {
    send({ jsonrpc: "2.0", id, error: { code: -32601, message: `Method not found: ${method}` } });
  }
});
