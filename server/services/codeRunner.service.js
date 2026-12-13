import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';

const MAX_OUTPUT_LENGTH = 12000;
const RUNNER_TIMEOUT_MS = 8000;
const RUNNER_IMAGES = {
  javascript: { image: 'node:24-alpine', command: (file) => ['node', file] },
  python: { image: 'python:3.13-alpine', command: (file) => ['python', file] },
  cpp: {
    image: 'gcc:14',
    command: () => [
      '/bin/sh',
      '-c',
      'g++ -std=c++17 -O2 /workspace/solution.cpp -o /tmp/solution && /tmp/solution',
    ],
  },
};

const execFileAsync = (command, args, options = {}) =>
  new Promise((resolve, reject) => {
    execFile(command, args, options, (error, stdout, stderr) => {
      if (error) return reject({ error, stdout: stdout || '', stderr: stderr || '' });
      return resolve({ stdout: stdout || '', stderr: stderr || '' });
    });
  });

const clipOutput = (value = '') =>
  value.length <= MAX_OUTPUT_LENGTH
    ? value
    : `${value.slice(0, MAX_OUTPUT_LENGTH)}\n\n[output truncated]`;

/** Run candidate code in a short-lived container with no network, read-only root, and resource caps. */
export const runCodeInContainer = async ({ language, code }) => {
  const runner = RUNNER_IMAGES[language];
  if (!runner)
    return {
      ok: false,
      output: `Quick Run is not configured for ${language}.`,
      status: 'unavailable',
    };
  if (typeof code !== 'string' || !code.trim() || code.length > 20000) {
    return { ok: false, output: 'Code must be between 1 and 20000 characters.', status: 'error' };
  }

  const runnerRoot = process.env.CODE_RUNNER_WORKSPACE || os.tmpdir();
  const tempDir = await fs.promises.mkdtemp(path.join(runnerRoot, 'interviewai-run-'));
  const fileName =
    language === 'python' ? 'solution.py' : language === 'cpp' ? 'solution.cpp' : 'solution.js';
  const sourcePath = path.join(tempDir, fileName);
  const containerName = `interviewai-run-${crypto.randomUUID()}`;
  try {
    await fs.promises.chmod(tempDir, 0o755);
    await fs.promises.writeFile(sourcePath, code, { encoding: 'utf8', mode: 0o644 });
    const sharedVolume = process.env.CODE_RUNNER_DOCKER_VOLUME;
    const containerWorkDir = sharedVolume
      ? `/runner-workspace/${path.basename(tempDir)}`
      : '/workspace';
    const workspaceMount = sharedVolume
      ? `${sharedVolume}:/runner-workspace:ro`
      : `${tempDir}:/workspace:ro`;
    const args = [
      'run',
      '--rm',
      '--name',
      containerName,
      '--network',
      'none',
      '--read-only',
      '--cap-drop=ALL',
      '--security-opt=no-new-privileges',
      '--pids-limit=32',
      '--memory=128m',
      '--cpus=0.5',
      '--user=65534:65534',
      '--tmpfs',
      '/tmp:rw,nosuid,nodev,size=16m',
      '--volume',
      workspaceMount,
      runner.image,
      ...runner.command(`${containerWorkDir}/${fileName}`),
    ];
    const result = await execFileAsync('docker', args, {
      timeout: RUNNER_TIMEOUT_MS,
      maxBuffer: 1024 * 1024,
      windowsHide: true,
    });
    const output = [result.stdout, result.stderr].filter(Boolean).join('\n').trim();
    return {
      ok: true,
      output: clipOutput(output || 'Program finished with no output.'),
      status: 'success',
    };
  } catch (failure) {
    const error = failure?.error;
    if (error?.code === 'ENOENT') {
      return {
        ok: false,
        output: 'Quick Run requires a working Docker engine.',
        status: 'unavailable',
      };
    }
    const timedOut = error?.killed || error?.signal === 'SIGTERM';
    const details = failure?.stderr || failure?.stdout || error?.message || 'Execution failed.';
    return {
      ok: false,
      output: clipOutput(timedOut ? 'Execution timed out after 8 seconds.' : details.trim()),
      status: timedOut ? 'timeout' : 'error',
    };
  } finally {
    try {
      await execFileAsync('docker', ['rm', '-f', containerName], {
        timeout: 2000,
        maxBuffer: 4096,
        windowsHide: true,
      });
    } catch {
      // The container may already have exited or Docker may be unavailable.
    }
    await fs.promises.rm(tempDir, { recursive: true, force: true });
  }
};
