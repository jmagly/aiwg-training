#!/usr/bin/env node
/**
 * post-install hook for aiwg-training plugin.
 *
 * Runs after `aiwg use training` deploys skills/agents to the project.
 * Detects Python 3.10+ and offers to install the optional runtime backend.
 * If Python is missing or user declines, skills fall back to agent-only mode.
 *
 * Non-interactive (CI) behavior: skip the prompt, emit a hint to stderr.
 */

'use strict';

const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const readline = require('node:readline');

const MIN_PYTHON_MINOR = 10;
const PIP_EXTRAS = '[all]'; // parquet + semantic + fuzzy + agentic + hf

function detectPython() {
  for (const cmd of ['python3', 'python']) {
    const r = spawnSync(cmd, ['-c', 'import sys; print(f"{sys.version_info.major}.{sys.version_info.minor}")'], {
      encoding: 'utf-8',
    });
    if (r.status === 0) {
      const [major, minor] = r.stdout.trim().split('.').map(Number);
      if (major >= 3 && minor >= MIN_PYTHON_MINOR) {
        return { command: cmd, version: `${major}.${minor}` };
      }
    }
  }
  return null;
}

function isInteractive() {
  return process.stdout.isTTY && process.stdin.isTTY && !process.env.CI;
}

async function ask(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => rl.question(question, (ans) => { rl.close(); resolve(ans.trim().toLowerCase()); }));
}

function resolveLibDir() {
  // Plugin root contains lib/ with pyproject.toml
  return path.resolve(__dirname, '..', 'lib');
}

function writeRuntimeMarker(pythonCmd, libDir) {
  const projectRoot = process.cwd();
  const markerDir = path.join(projectRoot, '.aiwg', 'training');
  fs.mkdirSync(markerDir, { recursive: true });
  const marker = {
    runtime: 'python',
    python_cmd: pythonCmd,
    lib_dir: libDir,
    installed_at: new Date().toISOString(),
    cli_bin: path.join(libDir, '.venv', 'bin', 'aiwg-training'),
  };
  fs.writeFileSync(
    path.join(markerDir, 'runtime.json'),
    JSON.stringify(marker, null, 2),
    'utf-8',
  );
}

async function main() {
  const py = detectPython();
  if (!py) {
    console.log('[aiwg-training] Python 3.10+ not detected. Skills will run in agent-only mode.');
    console.log('[aiwg-training] To enable the runtime backend later: install Python 3.10+, then run:');
    console.log('[aiwg-training]   aiwg use training --install-runtime');
    return;
  }

  console.log(`[aiwg-training] Detected Python ${py.version} (${py.command}).`);

  let proceed = true;
  if (isInteractive()) {
    const ans = await ask('[aiwg-training] Install optional Python runtime backend? This enables the aiwg-training CLI for batch operations. [Y/n]: ');
    proceed = (ans === '' || ans === 'y' || ans === 'yes');
  } else if (!process.env.AIWG_TRAINING_AUTO_INSTALL) {
    console.log('[aiwg-training] Non-interactive; skipping runtime install. Set AIWG_TRAINING_AUTO_INSTALL=1 to install in CI.');
    return;
  }

  if (!proceed) {
    console.log('[aiwg-training] Skipped runtime install. Skills will run in agent-only mode.');
    return;
  }

  const libDir = resolveLibDir();
  if (!fs.existsSync(path.join(libDir, 'pyproject.toml'))) {
    console.error(`[aiwg-training] lib/pyproject.toml not found at ${libDir} — installation aborted.`);
    process.exit(1);
  }

  console.log('[aiwg-training] Creating virtualenv + installing aiwg-training[all]...');
  const venvPath = path.join(libDir, '.venv');
  if (!fs.existsSync(venvPath)) {
    const r = spawnSync(py.command, ['-m', 'venv', venvPath], { stdio: 'inherit' });
    if (r.status !== 0) {
      console.error('[aiwg-training] virtualenv creation failed.');
      process.exit(r.status ?? 1);
    }
  }

  const pipBin = path.join(venvPath, 'bin', 'pip');
  const r = spawnSync(pipBin, ['install', '-e', `${libDir}${PIP_EXTRAS}`, '--quiet'], { stdio: 'inherit' });
  if (r.status !== 0) {
    console.error('[aiwg-training] pip install failed.');
    process.exit(r.status ?? 1);
  }

  writeRuntimeMarker(py.command, libDir);
  console.log('[aiwg-training] ✓ Runtime backend installed.');
  console.log(`[aiwg-training] CLI: ${path.join(venvPath, 'bin', 'aiwg-training')} --help`);
}

main().catch((err) => {
  console.error('[aiwg-training] post-install error:', err.message);
  process.exit(1);
});
