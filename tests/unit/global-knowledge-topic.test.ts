import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { afterEach, describe, expect, it } from 'vitest';
import { GlobalKnowledgeRepository } from '../../src/workers/global-knowledge/repository';
import Database from 'better-sqlite3';
import { openGlobalDatabase } from '../../src/workers/global-knowledge/migration';

const cleanup: (() => void)[] = [];
afterEach(() => { while (cleanup.length) cleanup.pop()!(); });
async function repository() {
  const directory = mkdtempSync(join(tmpdir(), 'rainsoul-global-topic-'));
  cleanup.push(() => rmSync(directory, { recursive: true, force: true }));
  const repo = await GlobalKnowledgeRepository.open(directory);
  cleanup.push(() => repo.close());
  return repo;
}

describe('全局知识主题导图', () => {
  it('全局知识归档保留主题子树、笔记、关联和布局并重映射身份', async () => {
    const source = await repository(), target = await repository();
    let state = source.manageTopicMap({ operationId: randomUUID(), expectedRevision: 1, action: { type: 'createNode', parentId: null, title: '主题' } });
    const root = state.nodes[0].id;
    state = source.manageTopicMap({ operationId: randomUUID(), expectedRevision: state.revision, action: { type: 'createNode', parentId: root, title: '子节点' } });
    const child = state.nodes.find(node => node.title === '子节点')!.id;
    state = source.manageTopicMap({ operationId: randomUUID(), expectedRevision: state.revision, action: { type: 'updateNodeNote', id: child, note: '学习笔记' } });
    state = source.manageTopicMap({ operationId: randomUUID(), expectedRevision: state.revision, action: { type: 'setNodeLayout', nodeId: child, x: 20, y: 30, collapsed: true } });
    source.manageTopicMap({ operationId: randomUUID(), expectedRevision: state.revision, action: { type: 'createEdge', sourceId: root, targetId: child, label: '关联', controlPoints: [{ x: 1, y: 2 }] } });
    target.importData(randomUUID(), source.exportData());
    const imported = target.readTopicMap(), newRoot = imported.nodes.find(node => node.title === '主题')!, newChild = imported.nodes.find(node => node.title === '子节点')!;
    expect(newRoot.id).not.toBe(root);
    expect(newChild).toMatchObject({ parentId: newRoot.id, note: '学习笔记' });
    expect(imported.edges[0]).toMatchObject({ sourceId: newRoot.id, targetId: newChild.id, label: '关联', controlPoints: [{ x: 1, y: 2 }] });
    expect(imported.layouts).toContainEqual({ nodeId: newChild.id, x: 20, y: 30, collapsed: true });
  });
  it('旧版全局库升级保留原数据，失败时回滚结构和版本', async () => {
    const directory = mkdtempSync(join(tmpdir(), 'rainsoul-global-migration-'));
    cleanup.push(() => rmSync(directory, { recursive: true, force: true }));
    const filename = join(directory, 'knowledge.sqlite');
    const legacy = new Database(filename);
    legacy.exec("CREATE TABLE global_meta(id INTEGER PRIMARY KEY, library_id TEXT NOT NULL, revision INTEGER NOT NULL); INSERT INTO global_meta VALUES(1,'旧库',7); CREATE TABLE global_mind_map_viewport(id INTEGER PRIMARY KEY); PRAGMA user_version=1;");
    legacy.close();
    await expect(openGlobalDatabase(directory)).rejects.toThrow('升级失败');
    const unchanged = new Database(filename);
    expect(unchanged.pragma('user_version', { simple: true })).toBe(1);
    expect(unchanged.prepare('SELECT revision FROM global_meta').get()).toEqual({ revision: 7 });
    expect(unchanged.prepare("SELECT name FROM sqlite_master WHERE name='global_mind_map_node'").get()).toBeUndefined();
    unchanged.exec('DROP TABLE global_mind_map_viewport'); unchanged.close();
    const upgraded = await openGlobalDatabase(directory);
    expect(upgraded.pragma('user_version', { simple: true })).toBe(2);
    expect(upgraded.prepare('SELECT revision FROM global_meta').get()).toEqual({ revision: 7 });
    upgraded.close();
  });

  it('支持多层主题、笔记、布局、视口和关联边', async () => {
    const repo = await repository();
    const created = repo.manageTopicMap({ operationId: randomUUID(), expectedRevision: repo.status().revision, action: { type: 'createNode', parentId: null, title: '学习主题' } });
    const root = created.nodes[0].id;
    const childResult = repo.manageTopicMap({ operationId: randomUUID(), expectedRevision: created.revision, action: { type: 'createNode', parentId: root, title: '第一章' } });
    const child = childResult.nodes.find(node => node.title === '第一章')!.id;
    const noted = repo.manageTopicMap({ operationId: randomUUID(), expectedRevision: childResult.revision, action: { type: 'updateNodeNote', id: child, note: '可复习的内容点' } });
    const laidOut = repo.manageTopicMap({ operationId: randomUUID(), expectedRevision: noted.revision, action: { type: 'setNodeLayout', nodeId: child, x: 180, y: 90, collapsed: false } });
    const moved = repo.manageTopicMap({ operationId: randomUUID(), expectedRevision: laidOut.revision, action: { type: 'setViewport', x: 12, y: 18, zoom: 1.4 } });
    const linked = repo.manageTopicMap({ operationId: randomUUID(), expectedRevision: moved.revision, action: { type: 'createEdge', sourceId: root, targetId: child, label: '关联', controlPoints: [{ x: 2, y: 3 }] } });
    expect(linked.nodes.find(node => node.id === child)).toMatchObject({ parentId: root, note: '可复习的内容点' });
    expect(linked.layouts).toContainEqual({ nodeId: child, x: 180, y: 90, collapsed: false });
    expect(linked.viewport).toEqual({ x: 12, y: 18, zoom: 1.4 });
    expect(linked.edges[0]).toMatchObject({ sourceId: root, targetId: child, label: '关联' });
  });

  it('删除主题父节点会删除子树和关联，并拒绝循环', async () => {
    const repo = await repository();
    const rootState = repo.manageTopicMap({ operationId: randomUUID(), expectedRevision: 1, action: { type: 'createNode', parentId: null, title: '父主题' } });
    const root = rootState.nodes[0].id;
    const childState = repo.manageTopicMap({ operationId: randomUUID(), expectedRevision: rootState.revision, action: { type: 'createNode', parentId: root, title: '子主题' } });
    const child = childState.nodes.find(node => node.title === '子主题')!.id;
    expect(() => repo.manageTopicMap({ operationId: randomUUID(), expectedRevision: childState.revision, action: { type: 'moveNode', id: root, parentId: child } })).toThrow('循环');
    const linked = repo.manageTopicMap({ operationId: randomUUID(), expectedRevision: childState.revision, action: { type: 'createEdge', sourceId: root, targetId: child, label: '', controlPoints: [] } });
    const deleted = repo.manageTopicMap({ operationId: randomUUID(), expectedRevision: linked.revision, action: { type: 'deleteNode', id: root } });
    expect(deleted.nodes.find(node => node.id === root)?.deletedAt).not.toBeNull();
    expect(deleted.nodes.find(node => node.id === child)?.deletedAt).not.toBeNull();
    expect(deleted.edges[0].deletedAt).not.toBeNull();
  });
});
