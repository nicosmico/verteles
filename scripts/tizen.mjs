#!/usr/bin/env node
// Builds, signs and installs Verteles on a Samsung TV in developer mode.
// Uses the Tizen SDK that the "Tizen" VS Code extension installs (`tz` to sign,
// `sdb` to talk to the TV). Configuration comes from .env.local (see .env.example).
// Guide: docs/tizen.md
import { execFileSync } from 'node:child_process';
import { existsSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const APP_ID = 'XoHlW9z1dM.Verteles';
const BUILD_DIR = 'dist-tizen';
const UNSIGNED = 'verteles-unsigned.wgt';
const WGT = 'verteles.wgt';
const SDB_PORT = 26101;
// Where the TV's installer picks up packages pushed by the SDK.
const TV_TMP = '/home/owner/share/tmp/sdk_tools';

const EXTENSION_SDK = join(homedir(), '.tizen-extension-platform/server/sdktools');
const sdkDir = process.env.TIZEN_SDK_DIR ?? join(EXTENSION_SDK, 'data');
const profilesXml = process.env.TIZEN_PROFILES_XML ?? join(EXTENSION_SDK, 'sdk-data/profile/profiles.xml');
const tz = join(sdkDir, 'tools/tizen-core/tz');
const sdb = join(sdkDir, 'tools/sdb');

const commands = { package: packageApp, install, run, deploy };
const command = process.argv[2];
if (!(command in commands)) fail(`Usage: node scripts/tizen.mjs <${Object.keys(commands).join('|')}>`);
commands[command]();

/** Build, sign, install and open: the whole loop in one command. */
function deploy() {
  packageApp();
  install();
  run();
}

/** Builds the Tizen version and signs it with the security profile in .env.local. */
function packageApp() {
  const profile = env('TIZEN_PROFILE', 'the name of your Samsung security profile, e.g. Verteles');
  requireFile(tz, 'the Tizen CLI (tz). Install the "Tizen" VS Code extension or set TIZEN_SDK_DIR');
  requireFile(profilesXml, 'profiles.xml with your signing profile. Set TIZEN_PROFILES_XML');
  sh('npm', ['run', 'build:tizen']);
  rmSync(UNSIGNED, { force: true });
  rmSync(WGT, { force: true });
  sh('zip', ['-qr', join('..', UNSIGNED), '.'], { cwd: BUILD_DIR });
  sh(tz, ['pack', '-t', 'wgt', '-s', profile, '-p', profilesXml, '-b', UNSIGNED, '-o', WGT]);
  rmSync(UNSIGNED, { force: true });
  console.log(`\nSigned package: ${WGT}`);
}

/**
 * Copies the package to the TV and runs Samsung's installer. `tz install` is
 * not used: it first uninstalls an app id guessed from the file name and stops
 * when that app does not exist.
 */
function install() {
  if (!existsSync(WGT)) fail(`${WGT} not found. Run "npm run tizen:package" first.`);
  const target = connect();
  sh(sdb, ['-s', target, 'push', WGT, `${TV_TMP}/${WGT}`]);
  sh(sdb, ['-s', target, 'shell', '0', 'vd_appinstall', APP_ID, `${TV_TMP}/${WGT}`]);
}

function run() {
  sh(sdb, ['-s', connect(), 'shell', '0', 'was_execute', APP_ID]);
}

function connect() {
  const ip = env('TV_IP', "your TV's IP address");
  requireFile(sdb, 'sdb. Install the "Tizen" VS Code extension or set TIZEN_SDK_DIR');
  sh(sdb, ['connect', ip]);
  return `${ip}:${SDB_PORT}`;
}

function env(name, description) {
  const value = process.env[name];
  if (!value) fail(`Missing ${name} (${description}). Set it in .env.local; see .env.example.`);
  return value;
}

function requireFile(path, description) {
  if (!existsSync(path)) fail(`Not found: ${path}\nNeeded: ${description}. See docs/tizen.md.`);
}

function sh(cmd, args, options = {}) {
  console.log(`$ ${[cmd, ...args].join(' ')}`);
  execFileSync(cmd, args, { stdio: 'inherit', ...options });
}

function fail(message) {
  console.error(message);
  process.exit(1);
}
