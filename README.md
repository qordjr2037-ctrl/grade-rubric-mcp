# GradeMate Essay Rubric & Comment Bank MCP (`grade-rubric-mcp`)

[![Glama MCP Server](https://glama.ai/mcp/servers/@qordjr2037-ctrl/grade-rubric-mcp/badge.svg)](https://glama.ai/mcp/servers/@qordjr2037-ctrl/grade-rubric-mcp)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

[![Glama MCP Server](https://glama.ai/mcp/servers/@qordjr2037-ctrl/grade-rubric-mcp/badges/score.svg)](https://glama.ai/mcp/servers/@qordjr2037-ctrl/grade-rubric-mcp)

Zero-dependency offline Model Context Protocol (MCP) server for teachers and instructors who grade essays with rubrics (Canvas SpeedGrader, Google Classroom, AP/IB, college composition).

- **Free Web Calculator & Shareable Rubric Builder:** https://qordjr2037-ctrl.github.io/grade-rubric-mcp/
- **Batch Canvas / SpeedGrader AI Drafts (1 Free Run, $15/mo):** https://4eok.185.8.106.224.sslip.io/h/M114?utm_source=github

## Tools Included

1. `score_essay_rubric` — Drafts criterion-level rubric scores with quoted sentence evidence, structural review flags, and a SpeedGrader-ready feedback comment in your chosen tone (`warm`, `direct`, `ap_rigor`).
2. `generate_comment_bank` — Builds a reusable comment library grouped by rubric criterion and mastery tier (Exemplary, Proficient, Developing, Needs Support).
3. `calibrate_class_grades` — Computes class mean, median, standard deviation, letter distribution, inflation/harshness warnings, and outlier student indices to double-check.

## Quick Start (Claude Desktop / Cursor / MCP Clients)

Install via `.mcpb` bundle from [GitHub Releases](https://github.com/qordjr2037-ctrl/grade-rubric-mcp/releases/latest), or run directly with Node 18+:

```json
{
  "mcpServers": {
    "grade-rubric-mcp": {
      "command": "node",
      "args": ["/path/to/grade-rubric-mcp/bin/grade-rubric-mcp.js"]
    }
  }
}
```

## License

MIT
