// The catalog, manifests and skill files must agree with each other.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

const root = path.join(import.meta.dirname, '..');
const plugin = path.join(root, 'plugins', 'sparti');
const read = (...parts) => fs.readFileSync(path.join(...parts), 'utf8');
const json = (...parts) => JSON.parse(read(...parts));

const catalog = json(plugin, 'catalog.json').skills;
const skills = fs.readdirSync(path.join(plugin, 'skills'));

test('every available catalog entry has a skill the gateway names', () => {
  const gateway = read(plugin, 'skills', 'go', 'SKILL.md');
  for (const entry of catalog.filter((s) => s.available)) {
    // video-edit, captions and so on are folders of the same name.
    assert.ok(skills.includes(entry.id), `no skill folder for ${entry.id}`);
    assert.ok(gateway.includes(`sparti:${entry.id}`), `the gateway does not route to ${entry.id}`);
  }
});

test('local skills are free and Sparti skills are paid', () => {
  for (const entry of catalog) assert.equal(entry.paid, entry.runs === 'sparti', entry.id);
});

test('paid skills follow the shared account rules', () => {
  for (const entry of catalog.filter((s) => s.paid && s.available)) {
    assert.match(read(plugin, 'skills', entry.id, 'SKILL.md'), /\$\{CLAUDE_PLUGIN_ROOT\}\/account\.md/, entry.id);
  }
});

test('skill names match their folders and have descriptions', () => {
  for (const name of skills) {
    const text = read(plugin, 'skills', name, 'SKILL.md');
    assert.match(text, new RegExp(`^---\\r?\\nname: ${name}\\r?\\n`), name);
    assert.match(text, /\ndescription: .{20,}/, name);
  }
});

test('files a skill points to exist', () => {
  for (const name of skills) {
    const text = read(plugin, 'skills', name, 'SKILL.md');
    for (const [, file] of text.matchAll(/\$\{CLAUDE_PLUGIN_ROOT\}\/([\w./-]+\.\w+)/g)) {
      assert.ok(fs.existsSync(path.join(plugin, file)), `${name} points to a missing ${file}`);
    }
  }
});

test('manifests point at the plugin and the Sparti server', () => {
  const [listed] = json(root, '.claude-plugin', 'marketplace.json').plugins;
  assert.equal(path.resolve(root, listed.source), plugin);
  assert.equal(listed.name, json(plugin, '.claude-plugin', 'plugin.json').name);
  assert.equal(json(plugin, '.mcp.json').mcpServers.sparti.url, 'https://api.sparti.ai/mcp/public');
});
