#!/usr/bin/env node
/**
 * pre-skill hook for aiwg-training plugin.
 *
 * Runs before a training-complete skill executes. Reads
 * .aiwg/training/runtime.json (written by post-install.js) and exposes
 * AIWG_TRAINING_BIN + AIWG_TRAINING_AVAILABLE env vars so the skill's
 * prompt can conditionally delegate to the Python CLI.
 *
 * Contract (read by SKILL.md instructions):
 *   - AIWG_TRAINING_AVAILABLE=1 → CLI is installed; use it for batch work
 *   - AIWG_TRAINING_AVAILABLE=0 → fall back to agent-only mode
 *   - AIWG_TRAINING_BIN=<path>  → full path to aiwg-training executable
 */

'use strict';

const fs = require('node:fs');
const path = require('node:path');

function main() {
  const projectRoot = process.cwd();
  const markerPath = path.join(projectRoot, '.aiwg', 'training', 'runtime.json');

  if (!fs.existsSync(markerPath)) {
    process.stdout.write('AIWG_TRAINING_AVAILABLE=0\n');
    return;
  }

  try {
    const marker = JSON.parse(fs.readFileSync(markerPath, 'utf-8'));
    const bin = marker.cli_bin;
    if (fs.existsSync(bin)) {
      process.stdout.write(`AIWG_TRAINING_AVAILABLE=1\n`);
      process.stdout.write(`AIWG_TRAINING_BIN=${bin}\n`);
      process.stdout.write(`AIWG_TRAINING_PYTHON=${marker.python_cmd}\n`);
      process.stdout.write(`AIWG_TRAINING_LIB_DIR=${marker.lib_dir}\n`);
    } else {
      process.stdout.write('AIWG_TRAINING_AVAILABLE=0\n');
    }
  } catch {
    process.stdout.write('AIWG_TRAINING_AVAILABLE=0\n');
  }
}

main();
