import { describe, expect, it } from 'vitest';
import { normalizeMindMap, remapMindMapIds, validateParentMove } from '../../src/shared/mind-map-graph';

describe('思维导图节点移动', () => {
  const nodes = [
    { id: 'root', parentId: null },
    { id: 'chapter', parentId: 'root' },
    { id: 'point', parentId: 'chapter' },
    { id: 'other', parentId: 'root' },
  ];

  it('允许将内容点移至其他章或根节点', () => {
    expect(() => validateParentMove(nodes, 'point', 'other')).not.toThrow();
    expect(() => validateParentMove(nodes, 'point', null)).not.toThrow();
  });

  it('拒绝把节点移入自身或后代，防止形成环', () => {
    expect(() => validateParentMove(nodes, 'chapter', 'chapter')).toThrow();
    expect(() => validateParentMove(nodes, 'root', 'point')).toThrow();
  });

  it('拒绝不存在的节点或目标', () => {
    expect(() => validateParentMove(nodes, 'missing', null)).toThrow();
    expect(() => validateParentMove(nodes, 'point', 'missing')).toThrow();
  });

  it('拒绝已有循环或重复身份的结构', () => {
    expect(() => validateParentMove([{ id: 'a', parentId: 'b' }, { id: 'b', parentId: 'a' }], 'a', null)).toThrow();
    expect(() => validateParentMove([{ id: 'a', parentId: null }, { id: 'a', parentId: null }], 'a', null)).toThrow();
  });

  it('规范化时保留合法节点和边并移除悬空关系', () => {
    const state = normalizeMindMap([
      { id: 'root', scopeId: 'scope', parentId: null, title: '根', note: '', referenceEntryId: null, readOnly: false, deletedAt: null },
      { id: 'child', scopeId: 'scope', parentId: 'root', title: '子', note: '', referenceEntryId: null, readOnly: false, deletedAt: null },
    ], [
      { id: 'edge', scopeId: 'scope', sourceId: 'root', targetId: 'child', label: '', controlPoints: [], deletedAt: null },
      { id: 'orphan', scopeId: 'scope', sourceId: 'root', targetId: 'missing', label: '', controlPoints: [], deletedAt: null },
    ], []);
    expect(state.nodes).toHaveLength(2);
    expect(state.edges.map(edge => edge.id)).toEqual(['edge']);
  });

  it('重映射导图身份时同步更新父子和边引用', () => {
    const state = remapMindMapIds({
      nodes: [{ id: 'old-root', scopeId: 'scope', parentId: null, title: '根', note: '', referenceEntryId: 'entry', readOnly: false, deletedAt: null }, { id: 'old-child', scopeId: 'scope', parentId: 'old-root', title: '子', note: '', referenceEntryId: null, readOnly: false, deletedAt: null }],
      edges: [{ id: 'old-edge', scopeId: 'scope', sourceId: 'old-root', targetId: 'old-child', label: '', controlPoints: [], deletedAt: null }],
      layouts: [{ nodeId: 'old-root', x: 10, y: 20, collapsed: false }],
      viewport: { x: 0, y: 0, zoom: 1 },
    }, new Map([['old-root', 'new-root'], ['old-child', 'new-child'], ['old-edge', 'new-edge'], ['entry', 'new-entry']]));
    expect(state.nodes[1].parentId).toBe('new-root');
    expect(state.edges[0]).toMatchObject({ id: 'new-edge', sourceId: 'new-root', targetId: 'new-child' });
    expect(state.nodes[0].referenceEntryId).toBe('new-entry');
  });
});
